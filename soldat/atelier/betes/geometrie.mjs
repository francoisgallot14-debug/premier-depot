// Outils de calcul de l'atelier : lancer de rayon, allègement, normales avec arêtes franches, occlusion (creux assombris).
import * as THREE from 'three';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;

/** Arbre de boîtes sur des triangles, pour lancer des rayons vite. pos : [Vector3], tri : [[a, b, c]]. */
export function rayons(pos, tri) {
  const n = tri.length, B = new Float32Array(n * 6), C = new Float32Array(n * 3), ordre = Uint32Array.from({ length: n }, (_, i) => i);
  tri.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = t.map((q) => pos[q].getComponent(k)), a = Math.min(...v), b = Math.max(...v); B[i * 6 + k] = a; B[i * 6 + 3 + k] = b; C[i * 3 + k] = (a + b) / 2; } });
  const noeuds = [];
  (function coupe(d, f) {
    const id = noeuds.length, bo = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; noeuds.push(null);
    for (let i = d; i < f; i++) for (let k = 0; k < 3; k++) { bo[k] = Math.min(bo[k], B[ordre[i] * 6 + k]); bo[k + 3] = Math.max(bo[k + 3], B[ordre[i] * 6 + 3 + k]); }
    if (f - d <= 6) { noeuds[id] = { bo, d, f }; return id; }
    const e = [0, 1, 2].map((k) => bo[k + 3] - bo[k]), axe = e.indexOf(Math.max(...e)), m = (d + f) >> 1;
    ordre.subarray(d, f).sort((a, b) => C[a * 3 + axe] - C[b * 3 + axe]);
    const g = coupe(d, m), r = coupe(m, f); noeuds[id] = { bo, g, r };
    return id;
  })(0, n);
  const pile = new Uint32Array(64), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), pv = new THREE.Vector3(), tv = new THREE.Vector3(), qv = new THREE.Vector3();
  /** Premier triangle touché : { t, tri, u, v } ou null. ombre : dire seulement s'il y en a un (plus vite). */
  return function lance(o, d, max = 1e9, ombre = false) {
    let h = 0, best = null; pile[h++] = 0;
    while (h) {
      const q = noeuds[pile[--h]]; let a = 0, b = best ? best.t : max;
      for (let k = 0; k < 3; k++) { const dk = d.getComponent(k), ok = o.getComponent(k); if (Math.abs(dk) < 1e-9) { if (ok < q.bo[k] || ok > q.bo[k + 3]) b = -1; continue; } let x = (q.bo[k] - ok) / dk, y = (q.bo[k + 3] - ok) / dk; if (x > y) [x, y] = [y, x]; a = Math.max(a, x); b = Math.min(b, y); }
      if (a > b) continue;
      if (q.g !== undefined) { pile[h++] = q.g; pile[h++] = q.r; continue; }
      for (let i = q.d; i < q.f; i++) {
        const [A, Bb, Cc] = tri[ordre[i]]; e1.subVectors(pos[Bb], pos[A]); e2.subVectors(pos[Cc], pos[A]); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-12) continue;
        tv.subVectors(o, pos[A]); const u = tv.dot(pv) / det; if (u < -1e-5 || u > 1.00001) continue; qv.crossVectors(tv, e1); const v = d.dot(qv) / det; if (v < -1e-5 || u + v > 1.00001) continue;
        const t = e2.dot(qv) / det; if (t > 1e-5 && t < (best ? best.t : max)) { best = { t, tri: ordre[i], u, v }; if (ombre) return best; }
      }
    }
    return best;
  };
}

/** Allège un maillage soudé. sorte[t] : ce qui ne doit pas se mélanger (matière). Rend les triangles gardés avec leur sorte. */
export function allege(pos, tri, sorte, cible, erreur = 0.05) {
  if (tri.length <= cible) return { tri, sorte };
  // un sommet par (place, sorte) : la frontière entre deux matières reste nette
  const num = new Map(), de = [], idx = new Uint32Array(tri.length * 3); let k = 0;
  tri.forEach((t, i) => t.forEach((v) => { const c = `${v}|${sorte[i]}`; if (!num.has(c)) { num.set(c, de.length); de.push([v, sorte[i]]); } idx[k++] = num.get(c); }));
  const P = new Float32Array(de.length * 3), A = new Float32Array(de.length * 3), N = pos.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [x, y, z] of tri) { a.subVectors(pos[y], pos[x]); b.subVectors(pos[z], pos[x]); a.cross(b); N[x].add(a); N[y].add(a); N[z].add(a); }
  de.forEach(([v], i) => { pos[v].toArray(P, i * 3); a.copy(N[v]).normalize().toArray(A, i * 3); });
  const [r] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 3, [0.25, 0.25, 0.25], null, cible * 3, erreur, []);
  const T = [], S = []; for (let i = 0; i < r.length; i += 3) { const t = [de[r[i]][0], de[r[i + 1]][0], de[r[i + 2]][0]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) { T.push(t); S.push(de[r[i]][1]); } }
  return { tri: T, sorte: S };
}

/** Normale de chaque coin : moyenne des faces voisines dont l'angle est sous `pli[t]` (degrés). Et la normale toute lissée (le contour). */
export function normales(pos, tri, pli) {
  const F = tri.map(([a, b, c]) => { const n = new THREE.Vector3().subVectors(pos[b], pos[a]).cross(new THREE.Vector3().subVectors(pos[c], pos[a])); const l = n.length(); return { n: l ? n.divideScalar(l) : n.set(0, 1, 0), aire: l }; });
  const autour = pos.map(() => []); tri.forEach((t, i) => t.forEach((v) => autour[v].push(i)));
  const angle = (i, v) => { const t = tri[i], k = t.indexOf(v), o = pos[v], x = new THREE.Vector3().subVectors(pos[t[(k + 1) % 3]], o), y = new THREE.Vector3().subVectors(pos[t[(k + 2) % 3]], o); return x.angleTo(y) || 0; };
  const lisse = pos.map((_, v) => { const n = new THREE.Vector3(); for (const i of autour[v]) n.addScaledVector(F[i].n, angle(i, v)); return n.lengthSq() > 1e-9 ? n.normalize() : n.set(0, 1, 0); });
  const coins = tri.map((t, i) => { const c = Math.cos(pli[i] * Math.PI / 180); return t.map((v) => { const n = new THREE.Vector3(); for (const j of autour[v]) if (j === i || F[j].n.dot(F[i].n) >= c) n.addScaledVector(F[j].n, angle(j, v) + 1e-4); return n.normalize(); }); });
  return { coins, lisse, faces: F };
}

/** Part de ciel vue par un point (1 : dégagé, 0 : au fond d'un creux). */
export function occlusion(lance, p, n, portee, essais = 40) {
  const u = new THREE.Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(), v = new THREE.Vector3().crossVectors(n, u), d = new THREE.Vector3(), o = p.clone().addScaledVector(n, portee * 0.012);
  let s = 0;
  for (let i = 0; i < essais; i++) { const r = Math.sqrt((i + 0.5) / essais), a = i * 2.39996, z = Math.sqrt(1 - r * r); d.copy(n).multiplyScalar(z).addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)); const h = lance(o, d, portee); s += h ? Math.min(1, (h.t / portee) ** 0.8) : 1; }
  return s / essais;
}

/** Range les triangles et les sommets dans l'ordre que préfère la carte graphique. */
export function range(idx, nv) {
  const i = Uint32Array.from(idx), [table, n] = MeshoptEncoder.reorderMesh(i, true, true);
  return { idx: i, table, n: n ?? nv };
}
