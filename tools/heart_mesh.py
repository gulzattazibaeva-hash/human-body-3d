"""
Готовит форму сердца js/heartmesh.js из открытых моделей BodyParts3D (сайту этот скрипт не нужен).
  python tools/heart_mesh.py <папка BodyParts3D>/assets/BodyParts3D_data/stl
Что установить и откуда взять модели — в tools/mesh_tools.py.
"""
import numpy as np, trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from mesh_tools import cut, largest, load, outside, pack, save, simplify

# исходник: мм, z вверх, y назад. Модель сайта: метры, y вверх, z вперёд
CENTER = np.array([18.0, 1235.0, 125.0])   # точка исходника, которая встаёт в центр группы сердца
SCALE = 0.94   # чуть меньше исходника: иначе сердце упирается в рёбра и левое лёгкое модели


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
# ---------------- упаковка ----------------
low = simplify(wall, 15000)
low_kind = kind[cKDTree(wall.triangles_center).query(low.triangles_center)[1]]
fat_near = [(cKDTree(load(*n).vertices), r) for n, r in ((('3802', '3895', '4706', '4685'), 7.0), (('3862nsn',), 3.6), (('3840nsn',), 4.0))]
blocks = trimesh.util.concatenate([wall, aorta, trunk, svc, ivc])


parts = [pack(n, low.submesh([np.flatnonzero(low_kind == i)], append=True), src=wall, scene=blocks, fat_near=fat_near)
         for i, n in enumerate(('ventricles', 'atriumR', 'atriumL', 'auricleR', 'auricleL'))]
for n, m, q in (('aorta', aorta, 500), ('trunk', trunk, 500), ('svc', svc, 260), ('ivc', ivc, 260),
                ('rca', load('3802', '3818', '3840nsn', '76994'), 3200), ('lad', load('3862nsn'), 2200),
                ('cx', load('4685', '3895'), 1100), ('veins', vein, 4600)):
    parts.append(pack(n, simplify(m, q), src=m, scene=blocks))

parts = [(n, (v - CENTER) * SCALE / 1000, *q) for n, v, *q in parts]
save('heartmesh.js', 'HEART', """// Форма сердца: готовый файл, собран скриптом tools/heart_mesh.py — вручную не править.
// BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP. Изменения: снаружи оставлена
// только видимая поверхность, сетка упрощена, сосуды обрезаны у сердца, размер 94 %. Подробно — THIRD_PARTY.md.
""", parts)
