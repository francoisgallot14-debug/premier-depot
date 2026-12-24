// Complément à l'atelier de sculpture : des pièces maillées directement (doigts, drap de la cape, courroies, bois, lames),
// là où passer par un volume coûterait trop de triangles, et de quoi refléter une pièce finie d'un côté à l'autre.
import { versRgb, courbe, champ, filtrer } from '../../src/render/sculpt.js';

const unite = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Accumule sommets et triangles, puis rend une pièce comme fabriquer(). */
export class Bati {
  constructor() { this.v = []; this.tri = []; this.zones = []; this.os = []; }
  zone(n) { let i = this.zones.indexOf(n); if (i < 0) i = this.zones.push(n) - 1; return i; }
  numOs(n) { let i = this.os.indexOf(n); if (i < 0) i = this.os.push(n) - 1; return i; }
  /** p position, n normale, c couleur, z zone, w [[os, poids]…], l épaisseur du trait (0 à 1) */
  sommet(p, n, c, z, w, l = 1, uv = null) { return this.v.push([p, unite(n), versRgb(c), this.zone(z), w && w.filter((e) => e[1] > 0.001).slice(0, 4).map(([o, q]) => [this.numOs(o), q]), l, uv]) - 1; }
  face(a, b, c, d) {   // sens vérifié sur les normales
    const f = (i, j, k) => { const [A, B, C] = [this.v[i][0], this.v[j][0], this.v[k][0]], n = croix(B.map((q, m) => q - A[m]), C.map((q, m) => q - A[m])), s = [0, 1, 2].map((m) => this.v[i][1][m] + this.v[j][1][m] + this.v[k][1][m]); if (Math.hypot(...n) < 1e-12) return; if (scal(n, s) >= 0) this.tri.push(i, j, k); else this.tri.push(i, k, j); };
    f(a, b, c); if (d !== undefined) f(a, c, d);
  }
  /** Donne aux sommets sans os (os: () => null) les poids du sommet le plus proche d'une pièce de référence. */
  suivre(ref, lisse = 1) {
    const n = ref.pos.length / 3;
    for (const s of this.v) if (s[4] === null) {
      const p = s[0], best = []; for (let i = 0; i < n; i++) { const d = (ref.pos[i * 3] - p[0]) ** 2 + (ref.pos[i * 3 + 1] - p[1]) ** 2 + (ref.pos[i * 3 + 2] - p[2]) ** 2; if (best.length < 6 || d < best[best.length - 1][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > 6) best.pop(); } }
      const w = {}; for (const [d, i] of best) for (let k = 0; k < 4; k++) { const q = ref.sw[i * 4 + k]; if (q > 0) w[ref.os[ref.si[i * 4 + k]]] = (w[ref.os[ref.si[i * 4 + k]]] || 0) + q / (d ** lisse + 1e-6); }
      s[4] = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([o, q]) => [this.numOs(o), q]);
    }
    return this;
  }
  piece(nom) {
    const n = this.v.length, P = { nom, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), lis: new Float32Array(n * 3), col: new Float32Array(n * 3), zone: new Uint8Array(n), zones: this.zones, si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), os: this.os, tri: Uint32Array.from(this.tri) };
    this.v.forEach(([p, m, c, z, w, l], i) => { P.pos.set(p, i * 3); P.nor.set(m, i * 3); P.lis.set(m.map((q) => q * l), i * 3); P.col.set(c, i * 3); P.zone[i] = z; const s = w.reduce((a, e) => a + e[1], 0) || 1; w.forEach(([o, q], k) => { P.si[i * 4 + k] = o; P.sw[i * 4 + k] = q / s; }); });
    if (this.v.some((s) => s[6])) { P.uv = new Float32Array(n * 2); P.uvOn = new Float32Array(n); this.v.forEach((s, i) => { if (s[6]) { P.uv.set(s[6], i * 2); P.uvOn[i] = 1; } }); }
    P.stats = { triangles: P.tri.length / 3 };
    return P;
  }
  /**
   * Tube direct. pts : points du centre ; ray : rayon ou [large, épais] par point ; haut : direction de l'épaisseur ;
   * coul(i, a) et os(i) donnent couleur et poids à chaque anneau ; plats : angles de la section (degrés) si on ne la veut pas ronde.
   */
  tube(pts, ray, { cotes = 6, haut = [0, 0, 1], coul = () => 0xffffff, zone = 'peau', os = () => [['root', 1]], bouts = [true, true], trait = 1, ferme = false, depart = 0 } = {}) {
    const N = pts.length, B = [];
    for (let i = 0; i < N; i++) {
      const a = pts[ferme ? (i + N - 1) % N : Math.max(0, i - 1)], b = pts[ferme ? (i + 1) % N : Math.min(N - 1, i + 1)], t = unite(b.map((q, k) => q - a[k]));
      const hh = typeof haut === 'function' ? haut(i, pts[i]) : haut; let h = hh.map((q, k) => q - scal(hh, t) * t[k]); h = unite(h); const l = croix(h, t), [w, e] = Array.isArray(ray[i]) ? ray[i] : [ray[i], ray[i]], an = [];
      for (let c = 0; c < cotes; c++) { const g = ((c + depart) / cotes) * 2 * Math.PI, x = Math.cos(g), y = Math.sin(g); an.push(this.sommet(pts[i].map((q, k) => q + l[k] * x * w + h[k] * y * e), l.map((q, k) => q * x * e + h[k] * y * w), coul(i, g), typeof zone === 'function' ? zone(i, g) : zone, os(i), trait)); }
      B.push(an);
    }
    for (let i = 0; i < (ferme ? N : N - 1); i++) for (let c = 0; c < cotes; c++) this.face(B[i][c], B[i][(c + 1) % cotes], B[(i + 1) % N][(c + 1) % cotes], B[(i + 1) % N][c]);
    if (!ferme) for (const [i, s, oui] of [[0, -1, bouts[0]], [N - 1, 1, bouts[1]]]) if (oui) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], t = unite(b.map((q, k) => (q - a[k]) * s)), r = Array.isArray(ray[i]) ? ray[i][1] : ray[i];
      const c0 = this.sommet(pts[i].map((q, k) => q + t[k] * r * 0.62), t, coul(i, 0), typeof zone === 'function' ? zone(i, 0) : zone, os(i), trait);
      for (let c = 0; c < cotes; c++) this.face(B[i][c], B[i][(c + 1) % cotes], c0);
    }
    return this;
  }
  /**
   * Drap à deux faces : fn(u, v) → point ; nu × nv cases ; epais ; coul(u, v, endroit), os(u, v). La tranche ferme les bords.
   * bosse(u, v) : facultatif, déplacement le long de la normale.
   */
  drap(fn, nu, nv, { epais = 0.006, coul, zone = 'laine', os, trait = 1, u0 = 0, u1 = 1, v0 = 0, v1 = 1 } = {}) {
    const U = (i) => u0 + ((u1 - u0) * i) / nu, V = (j) => v0 + ((v1 - v0) * j) / nv, id = [[], []], e = 1e-3;
    for (const s of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = U(i), v = V(j), p = fn(u, v), a = fn(Math.min(u + e, u1), v), b = fn(Math.max(u - e, u0), v), c = fn(u, Math.min(v + e, v1)), d = fn(u, Math.max(v - e, v0));
      const n = unite(croix(c.map((q, k) => q - d[k]), a.map((q, k) => q - b[k]))), k = s ? -1 : 1, z = typeof zone === 'function' ? zone(u, v, !s) : zone;
      id[s].push(this.sommet(p.map((q, m) => q + n[m] * k * epais * 0.5), n.map((q) => q * k), coul(u, v, !s, n), z, os(u, v), trait));
    }
    const L = nu + 1;
    for (const s of [0, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * L + i; this.face(id[s][a], id[s][a + 1], id[s][a + L + 1], id[s][a + L]); }
    // la tranche : deux triangles par côté, tournés vers le dehors
    const bord = (a, b, dedans) => { const f = [id[0][a], id[0][b], id[1][b], id[1][a]], P = f.map((i) => this.v[i][0]), n = croix(P[1].map((q, k) => q - P[0][k]), P[2].map((q, k) => q - P[0][k])), D = this.v[id[0][dedans]][0]; if (scal(n, P[0].map((q, k) => q - D[k])) >= 0) this.tri.push(f[0], f[1], f[2], f[0], f[2], f[3]); else this.tri.push(f[0], f[2], f[1], f[0], f[3], f[2]); };
    for (let i = 0; i < nu; i++) { bord(i, i + 1, i + L); bord(nv * L + i, nv * L + i + 1, (nv - 1) * L + i); }
    for (let j = 0; j < nv; j++) { bord(j * L, (j + 1) * L, j * L + 1); bord(j * L + nu, (j + 1) * L + nu, j * L + nu - 1); }
    return this;
  }
  /** Bloc à faces plates : contour fermé 2D (dans l'ordre), extrudé entre deux profondeurs ; place(x, y, z) → point du modèle. */
  bloc(contour, z0, z1, place, { coul = () => 0xffffff, zone = 'acier', os, biseau = 0, trait = 1 } = {}) {
    const n = contour.length, cx = contour.reduce((s, p) => s + p[0], 0) / n, cy = contour.reduce((s, p) => s + p[1], 0) / n;
    const pt = (i, z, k) => place(cx + (contour[i][0] - cx) * k, cy + (contour[i][1] - cy) * k, z), couches = biseau ? [[z0, 1 - biseau], [z0 + (z1 - z0) * 0.3, 1], [z1 - (z1 - z0) * 0.3, 1], [z1, 1 - biseau]] : [[z0, 1], [z1, 1]];
    const centre = place(cx, cy, (z0 + z1) / 2), quad = (P) => { const u = P[1].map((q, k) => q - P[0][k]), v = P[P.length - 1].map((q, k) => q - P[0][k]); let m = unite(croix(u, v)); const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length); if (scal(m, c.map((q, k) => q - centre[k])) < 0) m = m.map((q) => -q); return P.map((p) => this.sommet(p, m, coul(p), typeof zone === 'function' ? zone(p, m) : zone, os(p), trait)); };
    for (let c = 0; c < couches.length - 1; c++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, k] = couches[c], [b, l] = couches[c + 1]; this.face(...quad([pt(i, a, k), pt(j, a, k), pt(j, b, l), pt(i, b, l)])); }
    for (const [z, k] of [couches[0], couches[couches.length - 1]]) { const f = quad(contour.map((_, i) => pt(i, z, k))); for (let i = 1; i < n - 1; i++) this.face(f[0], f[i], f[i + 1]); }
    return this;
  }
}

/**
 * Fige un volume sur une grille (pas en mètres) : les couches posées dessus se calculent dix fois plus vite.
 * Loin de la surface on ne garde que les nœuds d'une grille quatre fois plus grosse.
 */
export function fige(v, [x0, y0, z0, x1, y1, z1], pas = 0.005) {
  const G = 4, nx = Math.ceil((x1 - x0) / pas / G) * G + 1, ny = Math.ceil((y1 - y0) / pas / G) * G + 1, nz = Math.ceil((z1 - z0) / pas / G) * G + 1, D = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k), d = (i, j, k) => v.d(x0 + i * pas, y0 + j * pas, z0 + k * pas);
  for (let k = 0; k < nz; k += G) for (let j = 0; j < ny; j += G) for (let i = 0; i < nx; i += G) D[I(i, j, k)] = d(i, j, k);
  const seuil = pas * G * 1.9;
  for (let k = 0; k < nz - 1; k += G) for (let j = 0; j < ny - 1; j += G) for (let i = 0; i < nx - 1; i += G) {
    const c = [D[I(i, j, k)], D[I(i + G, j, k)], D[I(i, j + G, k)], D[I(i + G, j + G, k)], D[I(i, j, k + G)], D[I(i + G, j, k + G)], D[I(i, j + G, k + G)], D[I(i + G, j + G, k + G)]], loin = Math.min(...c.map(Math.abs)) > seuil;
    for (let c2 = 0; c2 <= G; c2++) for (let b = 0; b <= G; b++) for (let a = 0; a <= G; a++) {
      if (a % G === 0 && b % G === 0 && c2 % G === 0) continue; const n = I(i + a, j + b, k + c2); if (!loin) { if (!D[n] || Math.abs(D[n]) > seuil * 0.5) D[n] = d(i + a, j + b, k + c2); continue; }
      if (D[n]) continue; const f = a / G, g = b / G, h = c2 / G; D[n] = ((c[0] * (1 - f) + c[1] * f) * (1 - g) + (c[2] * (1 - f) + c[3] * f) * g) * (1 - h) + ((c[4] * (1 - f) + c[5] * f) * (1 - g) + (c[6] * (1 - f) + c[7] * f) * g) * h;
    }
  }
  return champ((x, y, z) => {
    const X = (x - x0) / pas, Y = (y - y0) / pas, Z = (z - z0) / pas, cx = Math.max(0, Math.min(nx - 1.001, X)), cy = Math.max(0, Math.min(ny - 1.001, Y)), cz = Math.max(0, Math.min(nz - 1.001, Z)), i = Math.floor(cx), j = Math.floor(cy), k = Math.floor(cz), f = cx - i, g = cy - j, h = cz - k, n = I(i, j, k), a = nx, b = nx * ny;
    const r = ((D[n] * (1 - f) + D[n + 1] * f) * (1 - g) + (D[n + a] * (1 - f) + D[n + a + 1] * f) * g) * (1 - h) + ((D[n + b] * (1 - f) + D[n + b + 1] * f) * (1 - g) + (D[n + a + b] * (1 - f) + D[n + a + b + 1] * f) * g) * h;
    return X === cx && Y === cy && Z === cz ? r : Math.max(r, 0) + Math.hypot(X - cx, Y - cy, Z - cz) * pas;
  }, { boite: [x0, y0, z0, x1, y1, z1] });
}

/** L'autre côté d'une pièce finie : x changé de signe, os gauche ↔ droite. */
export function refletPiece(p) {
  const inv = (a) => { const r = Float32Array.from(a); for (let i = 0; i < r.length; i += 3) r[i] = -r[i]; return r; }, tri = Uint32Array.from(p.tri);
  for (let t = 0; t < tri.length; t += 3) { const q = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = q; }
  const autre = (n) => (/[a-z]L$/.test(n) ? n.replace(/L$/, 'R') : /[a-z]R$/.test(n) ? n.replace(/R$/, 'L') : n);
  return { ...p, pos: inv(p.pos), nor: inv(p.nor), lis: inv(p.lis), tri, os: p.os.map(autre) };
}
/** La même pièce accrochée à d'autres os : { ancien: nouveau } ; bouge (facultatif) : fn(p) → position. */
export function changeOs(p, table, bouge = null) {
  const r = { ...p, os: p.os.map((n) => table[n] || n) };
  if (bouge) { r.pos = Float32Array.from(p.pos); for (let i = 0; i < r.pos.length; i += 3) r.pos.set(bouge([p.pos[i], p.pos[i + 1], p.pos[i + 2]]), i); }
  return r;
}
export { unite, croix, scal, courbe };

/** Rend raides certaines zones d'une pièce (une plaque ne se plie pas) : vers dit où va le poids de chaque os. */
export function rigide(p, zones, vers) {
  const num = (n) => { let i = p.os.indexOf(n); if (i < 0) i = p.os.push(n) - 1; return i; }, ids = zones.map((z) => p.zones.indexOf(z)).filter((i) => i >= 0);
  for (let i = 0; i < p.zone.length; i++) if (ids.includes(p.zone[i])) {
    const w = {}; for (let k = 0; k < 4; k++) if (p.sw[i * 4 + k] > 0) { const n = vers(p.os[p.si[i * 4 + k]]); w[n] = (w[n] || 0) + p.sw[i * 4 + k]; }
    Object.entries(w).concat(Array(4).fill([null, 0])).slice(0, 4).forEach(([n, q], k) => { p.si[i * 4 + k] = n ? num(n) : 0; p.sw[i * 4 + k] = q; });
  }
  return p;
}

const SENS = Array.from({ length: 90 }, (_, i) => { const y = 1 - (2 * i + 1) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/**
 * Retire d'une pièce finie les triangles qu'on ne verra jamais : ceux d'où aucun regard ne sort (dessous d'un pan de cuir plaqué, intérieur d'un ourlet).
 * volume : tout ce qui bouche la vue (l'habit et le corps). portee : distance libre à partir de laquelle on considère que ça se voit.
 */
export function sansCache(p, volume, portee = 0.14) {
  const garde = new Uint8Array(p.tri.length / 3), q = [0, 0, 0], n = [0, 0, 0];
  const sort = (x, y, z) => { for (const s of SENS) { if (s[0] * n[0] + s[1] * n[1] + s[2] * n[2] < 0.12) continue; let t = 0.004; while (t < portee) { const d = volume.d(x + s[0] * t, y + s[1] * t, z + s[2] * t); if (d < 0.0002) break; t += Math.max(d, 0.0015); } if (t >= portee) return true; } return false; };
  // d'abord les sommets, qui sont posés sur la vraie surface ; puis quelques points au milieu des triangles
  const vu = Uint8Array.from({ length: p.pos.length / 3 }, (_, i) => { for (let k = 0; k < 3; k++) { n[k] = p.nor[i * 3 + k]; q[k] = p.pos[i * 3 + k] + n[k] * 0.003; } return sort(...q) ? 1 : 0; });
  for (let t = 0; t < garde.length; t++) {
    if (vu[p.tri[t * 3]] || vu[p.tri[t * 3 + 1]] || vu[p.tri[t * 3 + 2]]) { garde[t] = 1; continue; }
    const [a, b, c] = [0, 1, 2].map((k) => p.tri[t * 3 + k] * 3), u = [0, 1, 2].map((k) => p.pos[b + k] - p.pos[a + k]), v = [0, 1, 2].map((k) => p.pos[c + k] - p.pos[a + k]);
    n[0] = u[1] * v[2] - u[2] * v[1]; n[1] = u[2] * v[0] - u[0] * v[2]; n[2] = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) n[k] /= l;
    for (const [i, j, m] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) { for (let k = 0; k < 3; k++) q[k] = (p.pos[a + k] * i + p.pos[b + k] * j + p.pos[c + k] * m) / (i + j + m) + n[k] * 0.0022;
      for (let e = 0; e < 8 && volume.d(...q) < 0.0015; e++) for (let k = 0; k < 3; k++) q[k] += n[k] * 0.002;   // un grand triangle coupe un peu dans l'arrondi : on repart de la vraie surface
      if (sort(...q)) { garde[t] = 1; break; } }
  }
  return filtrer(p, garde);
}
