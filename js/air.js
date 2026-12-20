// =============================================================
//  air.js — чем дышит человек: частицы воздуха, дыма или пыли идут
//  через рот и трахею в лёгкие, а вокруг стоит дым или пыль.
//  Схема: скорость зависит от частоты дыхания.
// =============================================================
import * as THREE from 'three';

const KIND = {
  clean: { color: '#7dd3fc', size: 0.011, alpha: 0.85 },
  smoke: { color: '#c2a88c', size: 0.02, alpha: 0.7 },
  dust: { color: '#d6b98a', size: 0.012, alpha: 0.8 },
};
const N = 170, M = 70;

function puff() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// точки с собственной прозрачностью
function cloud(n, map, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map, size, vertexColors: true, transparent: true, depthWrite: false, depthTest: false }));
  m.frustumCulled = false; m.renderOrder = 25; m.visible = false;
  return m;
}

export function initAir({ scene, structures }) {
  let inner = null, outer, paths, rnd, kind = null, around = null;
  const col = new THREE.Color(), p = new THREE.Vector3();

  function build() {
    const tex = puff();
    inner = cloud(N, tex, 0.012); outer = cloud(M, tex, 0.16); outer.material.depthTest = true;
    scene.add(inner, outer);
    const tr = structures.get('trachea').box, c = tr.getCenter(new THREE.Vector3());
    rnd = Array.from({ length: N }, () => Array.from({ length: 5 }, Math.random));
    paths = rnd.map((r, i) => {
      const b = structures.get(i % 2 ? 'lungR' : 'lungL').box, q = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3());
      const end = new THREE.Vector3(q.x + (r[0] - 0.5) * z.x * 0.6, q.y + (r[1] - 0.55) * z.y * 0.72, q.z + (r[2] - 0.5) * z.z * 0.55);
      const j = () => (r[3] - 0.5) * 0.008;
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3((r[0] - 0.5) * 0.09, 1.585 + (r[1] - 0.5) * 0.07, 0.2),
        new THREE.Vector3(j(), 1.587, 0.1), new THREE.Vector3(j(), 1.572, 0.045),
        new THREE.Vector3(j(), tr.max.y, c.z + 0.002), new THREE.Vector3(j(), (tr.max.y + tr.min.y) / 2, c.z),
        new THREE.Vector3(j(), tr.min.y + 0.005, c.z), new THREE.Vector3(q.x * 0.5, tr.min.y - 0.03, (c.z + q.z) / 2), end,
      ]);
    });
  }

  return {
    set(k, env) {
      if (k === kind && env === around) return;
      if ((k || env) && !inner) build();
      kind = k; around = env;
      if (inner) { inner.visible = !!k; outer.visible = !!env; }
      if (k) inner.material.size = KIND[k].size;
    },
    update(dt, t, rr, inside) {
      if (!inner) return;
      if (kind) {
        const K = KIND[kind], pa = inner.geometry.attributes.position, ca = inner.geometry.attributes.color;
        const speed = 0.12 + rr * 0.006;
        col.set(K.color);
        for (let i = 0; i < N; i++) {
          const u = (t * speed * (0.8 + 0.4 * rnd[i][4]) + rnd[i][3] * 7) % 1;
          paths[i].getPoint(Math.min(1, u * 1.18), p); // в лёгких частица задерживается
          pa.setXYZ(i, p.x, p.y, p.z);
          const a = Math.min(1, u * 9) * Math.min(1, (1 - u) * 6) * K.alpha;
          // снаружи видно только то, что ещё не вошло в рот
          ca.setXYZW(i, col.r, col.g, col.b, inside || u < 0.12 ? a : 0);
        }
        pa.needsUpdate = ca.needsUpdate = true;
      }
      if (around) {
        const smoke = around === 'smoke', pa = outer.geometry.attributes.position, ca = outer.geometry.attributes.color;
        for (let i = 0; i < M; i++) {
          const r = rnd[i], u = (t * (0.05 + 0.05 * r[4]) + r[3]) % 1, an = r[0] * 6.283 + t * 0.12, d = 0.42 + r[1] * 0.45;
          const ember = smoke && i % 6 === 0;
          pa.setXYZ(i, Math.cos(an) * d + 0.04 * Math.sin(t + i), u * 1.95, Math.sin(an) * d - 0.12);
          if (ember) col.set('#ff8a3c'); else col.set(smoke ? '#8b8580' : '#b39b76');
          ca.setXYZW(i, col.r, col.g, col.b, Math.sin(Math.PI * u) * (ember ? 0.4 : smoke ? 0.3 : 0.16) * (inside ? 0.5 : 1));
        }
        pa.needsUpdate = ca.needsUpdate = true;
      }
    },
  };
}
