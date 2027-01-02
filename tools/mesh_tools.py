"""
Общие инструменты для tools/heart_mesh.py и tools/organs_mesh.py: чтение моделей BodyParts3D,
упрощение сетки и упаковка в JS-файл, который распаковывает js/meshpack.js.
  git clone --depth 1 https://github.com/Kevin-Mattheus-Moerman/BodyParts3D
  pip install numpy scipy trimesh embreex fast-simplification networkx shapely mapbox_earcut rtree
Источник: BodyParts3D, © The Database Center for Life Science (лицензия — в THIRD_PARTY.md).
"""
import base64, json, pathlib, sys
import numpy as np, trimesh, fast_simplification
from scipy.spatial import cKDTree

SRC = pathlib.Path(sys.argv[1])
JS = pathlib.Path(__file__).parent.parent / 'js'


def load(*names):
    parts = []
    for n in names:
        m = trimesh.load(SRC / ((n if n.startswith('BP') else 'FMA' + n) + '.stl'))
        m.vertices = m.vertices[:, [0, 2, 1]] * [1, 1, -1]
        parts.append(m)
    return trimesh.util.concatenate(parts)


def simplify(m, n):
    if len(m.faces) <= n: return m
    v, f = fast_simplification.simplify(m.vertices, m.faces, target_count=n)
    return trimesh.Trimesh(v, f)


def largest(m):
    c = max(trimesh.graph.connected_components(m.face_adjacency), key=len)
    return m.submesh([c], append=True)


def directions(n):   # равномерно по сфере
    i = np.arange(n) + 0.5
    y, a = 1 - 2 * i / n, i * np.pi * (1 + 5 ** 0.5)
    r = np.sqrt(1 - y * y)
    return np.c_[np.cos(a) * r, y, np.sin(a) * r]


def openness(points, normals, scene, n=96):   # доля неба, видимая из точки: 0 — внутри
    got, cap = np.zeros(len(points)), 0
    for d in directions(n):
        c = normals @ d
        k = np.flatnonzero(c > 0.02)
        hit = scene.ray.intersects_any(points[k] + normals[k] * 0.08, np.repeat(d[None], len(k), 0))
        got[k] += ~hit * c[k]
    return got / (n / 4)


def outside(m, scene):   # выбрасывает внутренние стенки камер: снаружи их не видно
    keep = openness(m.triangles_center, m.face_normals, scene) > 0.004
    for _ in range(2):   # дырочки в одну-две грани закрываем
        near = np.zeros(len(keep)); a = m.face_adjacency
        np.add.at(near, a[:, 0], keep[a[:, 1]]); np.add.at(near, a[:, 1], keep[a[:, 0]])
        keep |= near >= 2
    m = m.submesh([np.flatnonzero(keep)], append=True)
    m = m.submesh([c for c in trimesh.graph.connected_components(m.face_adjacency, min_len=40)], append=True)
    return m


def cut(m, point, normal):   # обрезка плоскостью; срез закрыт крышкой
    return m.slice_plane(point, normal, cap=True)


def pack(name, m, src=None, scene=None, fat_near=()):   # точки, нормали с подробной формы, жир и тени в складках
    src = m if src is None else src
    n = src.vertex_normals[cKDTree(src.vertices).query(m.vertices)[1]]
    flip = np.einsum('ij,ij->i', n, m.vertex_normals) < 0                 # тонкий край: своя нормаль вернее
    n = np.where(flip[:, None], m.vertex_normals, n)
    fat = np.zeros(len(m.vertices))
    for tree, r in fat_near: fat = np.maximum(fat, np.clip(1.25 - tree.query(m.vertices)[0] / r, 0, 1))
    ao = np.clip(openness(m.vertices, n, src if scene is None else scene) * 1.05, 0, 1)
    return name, m.vertices, n, fat, ao, m.faces


def varint(a):   # числа со знаком: маленькие занимают один байт
    out = bytearray()
    for x in np.asarray(a).ravel().tolist():
        x = x * 2 if x >= 0 else -x * 2 - 1
        while x > 127: out.append(x & 127 | 128); x >>= 7
        out.append(x)
    return bytes(out)


def strip_order(f, count):   # соседние грани подряд, точки нумеруются по мере появления
    at = [[] for _ in range(count)]
    for i, t in enumerate(f.tolist()):
        for q in t: at[q].append(i)
    done, order, queue = np.zeros(len(f), bool), [], []
    for start in range(len(f)):
        if done[start]: continue
        queue.append(start)
        while queue:
            i = queue.pop()
            if done[i]: continue
            done[i] = True; order.append(i)
            queue += [j for q in f[i] for j in at[q] if not done[j]]
    f = f[order]
    used, first = np.unique(f, return_index=True)
    old = used[np.argsort(first)]
    new = np.zeros(count, int); new[old] = np.arange(len(old))
    return new[f], old


def save(file, const, head, parts, bits=13):
    """parts — то, что вернул pack(), но точки уже в метрах и в осях сайта"""
    data, index, tris, top_value = b'', [], 0, 2 ** bits - 1
    for name, v, n, fat, ao, f in parts:
        f, old = strip_order(f, len(v))
        v, n, fat, ao = v[old], n[old], fat[old], ao[old]
        lo, size = v.min(0), np.ptp(v, 0).max()
        top, ix = 0, []
        for q in f.ravel().tolist(): ix.append(top - q); top += q == top
        grid = np.round((v - lo) / size * top_value).astype(int)
        o = n[:, :2] / np.abs(n).sum(1)[:, None]                  # нормаль в двух байтах (октаэдр)
        o = np.where(n[:, 2:] < 0, (1 - np.abs(o[:, ::-1])) * np.where(o < 0, -1, 1), o)
        data += varint(ix) + varint(np.diff(grid, axis=0, prepend=0)) + np.round(o * 127).astype('i1').tobytes()
        data += (np.round(fat * 15).astype('u1') * 16 + np.round(ao * 15).astype('u1')).tobytes()
        index.append([name, len(v), len(f), *lo.round(5).tolist(), round(float(size), 5)]); tris += len(f)
    (JS / file).write_text(f"{head}export const {const} = {{\n  top: {top_value},\n  parts: {json.dumps(index)},\n"
                           f"  data: '{base64.b64encode(data).decode()}',\n}};\n", encoding='utf-8', newline='\n')
    print(file, '· треугольников:', tris, '· размер:', (JS / file).stat().st_size // 1024, 'КБ')
