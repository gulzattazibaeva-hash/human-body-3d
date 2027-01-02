"""
Готовит форму сердца js/heartmesh.js из открытых моделей BodyParts3D.

Сайту этот скрипт не нужен: он запускается, только если надо пересобрать сердце.
  git clone --depth 1 https://github.com/Kevin-Mattheus-Moerman/BodyParts3D
  pip install numpy scipy trimesh embreex fast-simplification networkx shapely mapbox_earcut rtree
  python tools/heart_mesh.py <папка BodyParts3D>/assets/BodyParts3D_data/stl

Источник: BodyParts3D, © The Database Center for Life Science (лицензия — в THIRD_PARTY.md).
"""
import base64, json, pathlib, sys
import numpy as np, trimesh, fast_simplification
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).parent.parent / 'js/heartmesh.js'
# исходник: мм, z вверх, y назад. Модель сайта: метры, y вверх, z вперёд
CENTER = np.array([18.0, 1235.0, 125.0])   # точка исходника, которая встаёт в центр группы сердца
SCALE = 0.94   # чуть меньше исходника: иначе сердце упирается в рёбра и левое лёгкое модели


def load(*names):
    parts = []
    for n in names:
        m = trimesh.load(SRC / f'FMA{n}.stl')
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


# ---------------- исходные части ----------------
wall = simplify(largest(load('7274')), 90000)
aorta = cut(load('3736'), [0, 1299, 0], [0, -1, 0])
trunk = load('66326')
for p, n in (([0, 1293, 0], [0, -1, 0]), ([0, 0, 138], [0, 0, 1]), ([52, 0, 0], [-1, 0, 0]), ([8, 0, 0], [1, 0, 0])): trunk = cut(trunk, p, n)
trunk = largest(trunk)
svc = cut(load('4720'), [0, 1299, 0], [0, -1, 0])
ivc = cut(load('10951'), [0, 1175, 0], [0, 1, 0])
art = load('3802', '3818', '3840nsn', '76994', '4685', '3862nsn', '3895')
vein = load('4706', '4707', '76751', '4713', '71567')

# устья лёгочных вен остаются открытыми: в них видно начало левого предсердия
wall = outside(wall, trimesh.util.concatenate([wall, aorta, trunk, svc, ivc]))
scene = trimesh.util.concatenate([wall, aorta, trunk, svc, ivc, art, vein])
everything = trimesh.util.concatenate([aorta, trunk, svc, ivc])

# ---------------- отделы сердца ----------------
# От точек-«зёрен» отделы растут по поверхности; сосуды венечной борозды и складки стенки — преграда
SEEDS = [
    (0, [(20, 1225, 176), (78, 1215, 130), (55, 1195, 105), (60, 1190, 165), (30, 1262, 165), (20, 1195, 150), (70, 1225, 105), (40, 1200, 95), (62, 1240, 160), (38, 1255, 167), (47, 1244, 168), (62, 1249, 146), (43, 1252, 158), (41, 1256, 160), (50, 1222, 86)]),
    (1, [(-33, 1235, 120), (-15, 1205, 130), (-15, 1280, 128), (-15, 1205, 105), (-20, 1240, 150), (-15, 1240, 95)]),
    (2, [(25, 1245, 68), (5, 1250, 68), (50, 1250, 90), (35, 1230, 75), (-10, 1245, 80), (-14, 1259, 90)]),
    (3, [(3, 1270, 160), (-8, 1262, 160)]),
    (4, [(44, 1279, 140), (53, 1256, 158), (50, 1270, 145)]),
]


def regions(m):
    c = m.triangles_center
    ring = cKDTree(load('3802', '3895', '4706').vertices).query(c)[0]
    a = m.face_adjacency
    fold = np.where(m.face_adjacency_convex, 0, m.face_adjacency_angles)
    cost = np.linalg.norm(c[a[:, 0]] - c[a[:, 1]], axis=1) * (1 + 25 * (ring[a].min(1) < 2.2) + 12 * np.clip(fold - 0.15, 0, 1))
    g = coo_matrix((cost, (a[:, 0], a[:, 1])), shape=(len(c),) * 2).tocsr()
    tree = cKDTree(c)
    d = [dijkstra(g, directed=False, indices=tree.query(np.array(p, float))[1], min_only=True) for _, p in SEEDS]
    k = np.argmin(d, 0)
    for _ in range(6):   # ровные границы: грань берёт отдел большинства соседей
        votes = np.zeros((len(c), 5)); votes[np.arange(len(c)), k] = 1.1
        np.add.at(votes, (a[:, 0], k[a[:, 1]]), 1); np.add.at(votes, (a[:, 1], k[a[:, 0]]), 1)
        k = votes.argmax(1)
    return k


kind = regions(wall)
if '--debug' in sys.argv:
    sys.path.insert(0, '/tmp/work'); from rend import render
    k = kind; C = [(200, 90, 80), (90, 180, 90), (220, 200, 70), (90, 200, 220), (210, 90, 210)]
    ps = [(wall.submesh([np.flatnonzero(k == i)], append=True), C[i]) for i in range(5) if (k == i).any()]
    render(ps + [(everything, (120, 120, 120)), (art, (220, 60, 50)), (vein, (70, 100, 220))], '/tmp/work/c.png', views=(0, 60, 120, 180, 240, 300), size=330)

# ---------------- упаковка ----------------
low = simplify(wall, 15000)
low_kind = kind[cKDTree(wall.triangles_center).query(low.triangles_center)[1]]
fat_near = [(cKDTree(load(*n).vertices), r) for n, r in ((('3802', '3895', '4706', '4685'), 7.0), (('3862nsn',), 3.6), (('3840nsn',), 4.0))]
blocks = trimesh.util.concatenate([wall, aorta, trunk, svc, ivc])


def pack(name, m, fine=None, src=None):
    src = m if src is None else src
    n = src.vertex_normals[cKDTree(src.vertices).query(m.vertices)[1]]   # нормали — с подробной формы
    flip = np.einsum('ij,ij->i', n, m.vertex_normals) < 0                 # тонкий край: своя нормаль вернее
    n = np.where(flip[:, None], m.vertex_normals, n)
    fat = np.zeros(len(m.vertices))
    for tree, r in fat_near: fat = np.maximum(fat, np.clip(1.25 - tree.query(m.vertices)[0] / r, 0, 1))
    ao = np.clip(openness(m.vertices, n, blocks) * 1.05, 0, 1)
    return name, m.vertices, n, fat, ao, m.faces


parts = [pack(n, low.submesh([np.flatnonzero(low_kind == i)], append=True), src=wall)
         for i, n in enumerate(('ventricles', 'atriumR', 'atriumL', 'auricleR', 'auricleL'))]
for n, m, q in (('aorta', aorta, 500), ('trunk', trunk, 500), ('svc', svc, 260), ('ivc', ivc, 260),
                ('rca', load('3802', '3818', '3840nsn', '76994'), 3200), ('lad', load('3862nsn'), 2200),
                ('cx', load('4685', '3895'), 1100), ('veins', vein, 4600)):
    parts.append(pack(n, simplify(m, q), src=m))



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


allv = np.vstack([q[1] for q in parts])
lo, size = allv.min(0), np.ptp(allv, 0).max()
data, index, tris = b'', [], 0
for name, v, n, fat, ao, f in parts:
    f, old = strip_order(f, len(v))
    v, n, fat, ao = v[old], n[old], fat[old], ao[old]
    top, ix = 0, []
    for q in f.ravel().tolist(): ix.append(top - q); top += q == top
    grid = np.round((v - lo) / size * 8191).astype(int)
    o = n[:, :2] / np.abs(n).sum(1)[:, None]                  # нормаль в двух байтах (октаэдр)
    o = np.where(n[:, 2:] < 0, (1 - np.abs(o[:, ::-1])) * np.where(o < 0, -1, 1), o)
    data += varint(ix) + varint(np.diff(grid, axis=0, prepend=0)) + np.round(o * 127).astype('i1').tobytes()
    data += (np.round(fat * 15).astype('u1') * 16 + np.round(ao * 15).astype('u1')).tobytes()
    index.append([name, len(v), len(f)]); tris += len(f)
OUT.write_text(f"""// Форма сердца: готовый файл, собран скриптом tools/heart_mesh.py — вручную не править.
// BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP. Изменения: снаружи оставлена
// только видимая поверхность, сетка упрощена, сосуды обрезаны у сердца, размер 94 %. Подробно — THIRD_PARTY.md.
export const HEART = {{
  lo: {((lo - CENTER) * SCALE / 1000).round(6).tolist()}, size: {size * SCALE / 1000:.6f},
  parts: {json.dumps(index)},
  data: '{base64.b64encode(data).decode()}',
}};
""", encoding='utf-8', newline='\n')
print('треугольников:', tris, '· файл:', OUT.stat().st_size // 1024, 'КБ')
