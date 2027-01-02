"""
Готовит формы внутренних органов js/organmesh.js из открытых моделей BodyParts3D (сайту этот скрипт не нужен).
  python tools/organs_mesh.py <папка BodyParts3D>/assets/BodyParts3D_data/stl
Что установить и откуда взять модели — в tools/mesh_tools.py.
"""
import numpy as np, trimesh
from mesh_tools import SRC, largest, load, outside, pack, save, simplify


# ---------------- из тела исходника в тело сайта (мм → м) ----------------
# Грудь и живот переносятся одним плавным преобразованием: органы остаются прижатыми друг к другу, как в исходнике
Y = ([740, 756, 841, 1000, 1118, 1204, 1372, 1450], [790, 804, 883, 1006, 1121, 1203, 1370, 1448])


def trunk(v):
    x, y, z = v.T
    low = np.clip((900 - y) / 70, 0, 1)   # малый таз сайта лежит чуть ближе к животу
    return np.c_[0.96 * x - 2, np.interp(y, *Y), 0.86 * z - 92 + 24 * low * low * (3 - 2 * low)] / 1000


def head(v):   # мозг — в череп модели
    x, y, z = v.T
    low = np.clip((1530 - y) / 54, 0, 1)   # продолговатый мозг отклоняется назад, к спинному мозгу модели
    return np.c_[0.97 * x, 90 + y, 0.85 * z - 83 - 18 * low * low] / 1000


# ---------------- список органов ----------------
GYRI = [l.split('\t')[0] for l in open(SRC.parent / 'parts_list_e.txt', encoding='utf-8')
        if any(k in l for k in ('gyrus', 'occipital lobe'))]
GYRI = [n[3:] for n in GYRI if n.startswith('FMA') and (SRC / f'{n}.stl').exists()] + ['BP49', 'BP50', 'BP51']


def hemisphere(s):
    m = load(*GYRI)
    return m.submesh([np.flatnonzero(m.triangles_center[:, 0] * s > 0)], append=True)


hemi = {s: hemisphere(s) for s in (-1, 1)}
lungs = {-1: load('7333', '7383', '7337'), 1: load('7370', '7371')}
# имя: (исходник, сколько треугольников оставить, куда переносить, с чем вместе проверять видимость)
LIST = {
    'brainR': (hemi[-1], 8000, head, None), 'brainL': (hemi[1], 8000, head, None),
    'cerebellum': (load('67944'), 3600, head, None), 'stem': (load('67943', '62004', '61993nsn', '62394'), 900, head, None),
    'lungRU': (load('7333'), 1300, trunk, lungs[-1]), 'lungRM': (load('7383'), 800, trunk, lungs[-1]), 'lungRL': (load('7337'), 1400, trunk, lungs[-1]),
    'lungLU': (load('7370'), 1700, trunk, lungs[1]), 'lungLL': (load('7371'), 1500, trunk, lungs[1]),
    'diaphragm': (load('13295'), 2600, trunk, None),
    'liver': (load('7197'), 2200, trunk, None), 'gallbladder': (load('7202'), 400, trunk, None),
    'stomach': (load('7148'), 1300, trunk, None), 'duodenum': (load('7206'), 900, trunk, None),
    'jejunum': (load('7207'), 5000, trunk, None), 'ileum': (load('7208'), 5000, trunk, None),
    'colon': (load('14543nsn'), 5500, trunk, None), 'appendix': (load('14542'), 200, trunk, None), 'rectum': (load('14544'), 600, trunk, None),
    'pancreas': (load('7198nsn'), 1500, trunk, None), 'spleen': (load('7196'), 700, trunk, None),
    'kidneyR': (load('7204'), 800, trunk, None), 'kidneyL': (load('7205'), 800, trunk, None),
    'adrenalR': (load('15629'), 450, trunk, None), 'adrenalL': (load('15630'), 450, trunk, None),
    'ureterR': (load('15571'), 350, trunk, None), 'ureterL': (load('15572'), 350, trunk, None),
    'bladder': (load('15900'), 500, trunk, None),
}

# лёгкие уступают место сердцу: у сердца сайта чуть другой масштаб, чем у остальных органов
heart = simplify(largest(load('7274')), 20000)
heart.vertices = (heart.vertices - [18, 1235, 125]) * 0.94 / 1000 + [0.013, 1.235, 0.031]   # как в heart_mesh.py и body.js


def give_way(w, gap=0.004):
    for _ in range(3):
        k = np.flatnonzero((w > heart.bounds[0] - 0.01).all(1) & (w < heart.bounds[1] + 0.01).all(1))
        near, dist, tri = trimesh.proximity.closest_point(heart, w[k])
        out = np.einsum('ij,ij->i', w[k] - near, heart.face_normals[tri]) < 0
        dist = np.where(out, -dist, dist)
        m = dist < gap
        w[k[m]] = near[m] + heart.face_normals[tri[m]] * gap
    return w


parts = []
for name, (m, n, move, scene) in LIST.items():
    scene = m if scene is None else scene
    if len(m.faces) > 60000: m = simplify(m, 60000)
    skin = outside(m, scene)
    low = simplify(skin, n)
    _, v, nn, fat, ao, f = pack(name, low, src=skin, scene=scene)
    w = move(v)
    # нормали после сжатия: наклон поверхности меняется
    e = 0.5
    J = np.stack([(move(v + d * e) - move(v - d * e)) for d in np.eye(3)], 2) * 1000 / (2 * e)
    nn = np.einsum('nji,nj->ni', np.linalg.inv(J), nn)
    nn /= np.linalg.norm(nn, axis=1)[:, None]
    if name.startswith('lung'): w = give_way(w)
    parts.append((name, w, nn, fat, ao, f))

save('organmesh.js', 'ORGANS', """// Формы внутренних органов: готовый файл, собран скриптом tools/organs_mesh.py — вручную не править.
// BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP. Изменения: оставлена только
// наружная поверхность, сетка упрощена, размеры и место подогнаны под модель сайта. Подробно — THIRD_PARTY.md.
""", parts, bits=11)
