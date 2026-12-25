// Construire une pièce par code : des faces posées une à une (grilles, révolutions, tubes, extrusions), puis un maillage propre.
// Une image se désigne par son nom dans l'atlas (« plaque », « cuir »…) et deux nombres de 0 à 1. « bois:2 » : la même image, toute en zone 2 ; « bois:2~ » : pièce fine, son contour sera mince.
export const V = {
  plus: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], fois: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], point: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long: (a) => Math.hypot(...a),
  uni: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mele: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const doux = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mele = (a, b, t) => a + (b - a) * t;
/** Interpole une liste [[x, valeur], …]. */
export const courbe = (L, x) => { if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return mele(L[i - 1][1], L[i][1], (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };
/** Mélange de deux listes de poids { os: poids }. */
export const melePoids = (a, b, t) => { const r = {}; for (const k in a) r[k] = a[k] * (1 - t); for (const k in b) r[k] = (r[k] || 0) + b[k] * t; return r; };

export class Forme {
  constructor() { this.p = []; this.w = []; this.faces = []; }   // points, poids { os: poids }, faces [a, b, c, uva, uvb, uvc, image, groupe]
  point(p, poids) { if (!(Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) < 9)) throw new Error('point impossible'); this.p.push(p); this.w.push(poids); return this.p.length - 1; }
  tri(a, b, c, image, ua, ub, uc, groupe = 0) { this.faces.push([a, b, c, ua, ub, uc, image, groupe]); }
  quad(a, b, c, d, image, ua, ub, uc, ud, groupe = 0) { this.tri(a, b, c, image, ua, ub, uc, groupe); this.tri(a, c, d, image, ua, uc, ud, groupe); }

  /**
   * Grille nu × nv : f(u, v) → [point, poids]. uv(u, v) → [s, t]. boucle : les deux bords en u se rejoignent.
   * f.dehors(u, v), si elle existe : la direction de la belle face (sinon : retourne). envers : 0 rien, 'bord' : le tour rentre vers l'intérieur de ep, 'double' : une deuxième face à ep derrière (étoffes).
   */
  grille(nu, nv, f, { image, uv = (u, v) => [u, v], boucle = false, envers = 0, ep = 0.006, groupe = 0, retourne = false } = {}) {
    const N = boucle ? nu : nu + 1, G = [], P = []; const id = (i, j) => G[j * N + (boucle ? i % nu : i)];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < N; i++) { const q = f(i / nu, j / nv); P.push(q); G.push(this.point(...q)); }
    if (f.dehors) { let s = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = this.p[id(i, j)]; s += V.point(V.croix(V.moins(this.p[id(i + 1, j)], a), V.moins(this.p[id(i, j + 1)], a)), f.dehors((i + 0.5) / nu, (j + 0.5) / nv)); } retourne = s < 0; }   // la belle face regarde vers dehors
    const face = (L, inv) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; if (inv) q.reverse(); this.quad(...q.map(([a, b]) => L(a, b)), image, ...q.map(([a, b]) => uv(a / nu, b / nv)), groupe); } };
    face(id, retourne);
    if (!envers) return { id, N };
    const n = (i, j) => { const a = this.p[id(Math.max(0, boucle ? (i + nu - 1) : i - 1), j)], b = this.p[id(boucle ? i + 1 : Math.min(nu, i + 1), j)], c = this.p[id(i, Math.max(0, j - 1))], d = this.p[id(i, Math.min(nv, j + 1))]; return V.fois(V.uni(V.croix(V.moins(b, a), V.moins(d, c))), retourne ? 1 : -1); };
    const D = new Map(), dos = (i, j) => { const k = id(i, j); if (!D.has(k)) D.set(k, this.point(V.plus(this.p[k], n(boucle ? i % nu : i, j), ep), this.w[k])); return D.get(k); };
    if (envers === 'double') face(dos, !retourne);
    const cote = (a, b) => { const q = [id(...a), id(...b), dos(...b), dos(...a)], t = [uv(a[0] / nu, a[1] / nv), uv(b[0] / nu, b[1] / nv)]; const T = [t[0], t[1], t[1], t[0]]; if (!retourne) { q.reverse(); T.reverse(); } this.quad(...q, image, ...T, groupe + 0.5); };
    for (let i = 0; i < nu; i++) { cote([i, 0], [i + 1, 0]); cote([i + 1, nv], [i, nv]); }
    if (!boucle) for (let j = 0; j < nv; j++) { cote([nu, j], [nu, j + 1]); cote([0, j + 1], [0, j]); }
    return { id, N };
  }
  /** Solide de révolution autour de y. profil : [[rayon, hauteur], …] de haut en bas. place(p) déplace le point fini. */
  tour(profil, seg, { image, uv = (u, v) => [u, v], poids, place = (p) => p, groupe = 0, sx = 1, sz = 1 } = {}) {
    if (Math.max(...profil.map((q) => q[0])) < 0.0095 && !image.endsWith('~')) image += '~';
    let L = 0; const D = profil.map((q, i) => (L += i ? Math.hypot(q[0] - profil[i - 1][0], q[1] - profil[i - 1][1]) : 0));
    const A = profil.map(([r, y]) => (r < 1e-6 ? [this.point(place([0, y, 0]), poids)] : Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2; return this.point(place([Math.sin(a) * r * sx, y, Math.cos(a) * r * sz]), poids); })));
    for (let j = 1; j < profil.length; j++) for (let i = 0; i < seg; i++) {
      const g = (k, q) => A[k][A[k].length === 1 ? 0 : q % seg], T = (k, q) => uv(q / seg, D[k] / (L || 1)), a = g(j - 1, i), b = g(j - 1, i + 1), c = g(j, i + 1), d = g(j, i);
      if (a !== b) this.tri(a, d, c, image, T(j - 1, i), T(j, i), T(j, i + 1), groupe); if (c !== d || a !== b) { if (c === d) { if (a !== b) { this.faces.pop(); this.tri(a, c, b, image, T(j - 1, i), T(j, i), T(j - 1, i + 1), groupe); } } else if (a !== b) this.tri(a, c, b, image, T(j - 1, i), T(j, i + 1), T(j - 1, i + 1), groupe); else this.tri(a, d, c, image, T(j - 1, i), T(j, i), T(j, i + 1), groupe); }
    }
  }
  /**
   * Tube le long d'un chemin : points [x, y, z], rayon(t) → r ou [ra, rb], cotes côtés. haut : direction qui guide la section.
   * section(a) → rayon relatif (pour des bâtons à pans, des arcs aplatis…).
   */
  tube(chemin, cotes, { rayon, image, uv = (u, v) => [u, v], poids, haut = [0, 0, 1], bouts = true, groupe = 0, section = null, boucle = false } = {}) {
    const gros = Math.max(...[0, 0.3, 0.6, 1].map((t) => { const R = rayon(t); return Math.min(R[0] ?? R, R[1] ?? R); })); if (gros < 0.0095 && !image.endsWith('~')) image += '~';
    const n = chemin.length, A = [], w = (t, i) => (typeof poids === 'function' ? poids(t, i) : poids);
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1), d = V.uni(V.moins(chemin[boucle ? (j + 1) % (n - 1) : Math.min(n - 1, j + 1)], chemin[boucle ? (j - 1 + n - 1) % (n - 1) : Math.max(0, j - 1)])), h = typeof haut === 'function' ? haut(t) : haut, x = V.uni(V.croix(d, h)), y = V.croix(x, d), R = rayon(t), ra = R[0] ?? R, rb = R[1] ?? R;
      A.push(Array.from({ length: cotes }, (_, i) => { const a = i / cotes * Math.PI * 2, s = section ? section(a) : 1; return this.point(V.plus(V.plus(chemin[j], x, Math.cos(a) * ra * s), y, Math.sin(a) * rb * s), w(t, j)); }));
    }
    for (let j = 1; j < n; j++) for (let i = 0; i < cotes; i++) { const k = (i + 1) % cotes; this.quad(A[j][i], A[j][k], A[j - 1][k], A[j - 1][i], image, uv(i / cotes, j / (n - 1)), uv((i + 1) / cotes, j / (n - 1)), uv((i + 1) / cotes, (j - 1) / (n - 1)), uv(i / cotes, (j - 1) / (n - 1)), groupe); }
    if (bouts && !boucle) for (const [j, inv] of [[0, 1], [n - 1, 0]]) { const c = this.point(chemin[j], w(j / (n - 1), j)); for (let i = 0; i < cotes; i++) { const a = A[j][i], b = A[j][(i + 1) % cotes], m = uv(0.5, j / (n - 1)); if (inv) this.tri(c, a, b, image, m, m, m, groupe + 0.5); else this.tri(c, b, a, image, m, m, m, groupe + 0.5); } }
  }
  /** Contour plat (dans le plan x, y ; sens direct) épaissi le long de z, chanfreiné : profil(k) → [retrait, z]. centre : point d'où partent les faces. */
  plat(contour, ep, { image, uv = (p) => [p[0], p[1]], poids, place = (p) => p, biseau = 0, centre = null, groupe = 0, bombe = 0 } = {}) {
    const n = contour.length, c = centre || V.fois(contour.reduce((s, p) => V.plus(s, [p[0], p[1], 0]), [0, 0, 0]), 1 / n);
    const rang = (k, z) => contour.map((p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1, q = [p[0] - (p[0] - c[0]) / l * k, p[1] - (p[1] - c[1]) / l * k, z]; return [this.point(place(q), poids), uv(q)]; });
    const L = biseau ? [rang(biseau, ep / 2), rang(0, ep / 2 - biseau * 0.6), rang(0, -ep / 2 + biseau * 0.6), rang(biseau, -ep / 2)] : [rang(0, ep / 2), rang(0, -ep / 2)];
    for (let j = 1; j < L.length; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.quad(L[j][i][0], L[j][k][0], L[j - 1][k][0], L[j - 1][i][0], image, L[j][i][1], L[j][k][1], L[j - 1][k][1], L[j - 1][i][1], groupe + 0.3); }
    for (const [R, z, inv] of [[L[0], ep / 2 + bombe, 0], [L[L.length - 1], -ep / 2 - bombe, 1]]) { const q = [c[0], c[1], z], m = this.point(place(q), poids); for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; if (inv) this.tri(m, b[0], a[0], image, uv(q), b[1], a[1], groupe); else this.tri(m, a[0], b[0], image, uv(q), a[1], b[1], groupe); } }
  }
  boite(l, h, p, o) { this.plat([[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]], p, { uv: (q) => [q[0] / l + 0.5, 0.5 - q[1] / h], ...o }); }
  /** Pierre taillée : double pointe à six pans. */
  gemme(r, h, o) { this.tour([[0, h], [r * 0.62, h * 0.55], [r, 0], [r * 0.62, -h * 0.6], [0, -h]], 6, { ...o, plat: true }); }

  /** Retourne les faces ajoutées depuis la place m si, dans l'ensemble, elles tournent le dos à la direction d. */
  versDehors(m, d) { let s = 0; for (let i = m; i < this.faces.length; i++) { const [a, b, c] = this.faces[i]; s += V.point(V.croix(V.moins(this.p[b], this.p[a]), V.moins(this.p[c], this.p[a])), d); } if (s < 0) for (let i = m; i < this.faces.length; i++) { const f = this.faces[i];[f[1], f[2], f[4], f[5]] = [f[2], f[1], f[5], f[4]]; } }
  /** Un morceau fermé dont le volume est négatif a été bâti à l'envers : on retourne ses faces. */
  redresse() {
    const cle = this.p.map((p) => p.map((v) => Math.round(v * 5e4)).join()), pere = new Map(cle.map((c) => [c, c])), chef = (a) => { while (pere.get(a) !== a) a = pere.get(a); return a; };
    for (const f of this.faces) for (const k of [1, 2]) pere.set(chef(cle[f[0]]), chef(cle[f[k]]));
    const L = new Map(); for (const f of this.faces) { const c = chef(cle[f[0]]); if (!L.has(c)) L.set(c, []); L.get(c).push(f); }
    for (const F of L.values()) {
      const o = this.p[F[0][0]], bords = new Map(); let v = 0;
      for (const f of F) { const [a, b, c] = [0, 1, 2].map((k) => V.moins(this.p[f[k]], o)); v += V.point(a, V.croix(b, c)); for (let k = 0; k < 3; k++) { const q = [cle[f[k]], cle[f[(k + 1) % 3]]].sort().join('|'); bords.set(q, (bords.get(q) || 0) + 1); } }
      if (v < 0 && [...bords.values()].every((n) => n === 2)) for (const f of F) [f[1], f[2], f[4], f[5]] = [f[2], f[1], f[5], f[4]];
    }
    return this;
  }
  /** Double la pièce de l'autre côté (x → −x), os échangés. */
  miroir() {
    const n = this.p.length, m = this.faces.length, autre = (w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k.replace(/_([lr])$/, (_, s) => (s === 'l' ? '_r' : '_l')).replace(/^cape(\d)/, (_, i) => `cape${2 - i}`), v]));
    for (let i = 0; i < n; i++) this.point([-this.p[i][0], this.p[i][1], this.p[i][2]], autre(this.w[i]));
    for (let i = 0; i < m; i++) { const [a, b, c, ua, ub, uc, im, g] = this.faces[i]; this.faces.push([a + n, c + n, b + n, ua, uc, ub, im, g]); }
    return this;
  }
  /** La même pièce, comme surface où en tendre d'autres (voir Surface). */
  surface() { return { pos: Float32Array.from(this.p.flat()), tri: this.faces.flatMap((f) => f.slice(0, 3)), w: this.w }; }
  ajoute(f, place = (p) => p) { const n = this.p.length; f.p.forEach((p, i) => this.point(place(p), f.w[i])); for (const [a, b, c, ...r] of f.faces) this.faces.push([a + n, b + n, c + n, ...r]); return this; }

  /**
   * Maillage fini. angle : au-delà, l'arête reste vive. numero(os) → place dans le squelette. rects : { image: [x, y, l, h] } en parts de l'atlas.
   */
  maillage(numero, rects, angle = 42) {
    this.redresse(); const nf = this.faces.length, FN = [], cle = this.p.map((p) => p.map((v) => Math.round(v * 5e4)).join()), autour = new Map(), cos = Math.cos(angle * Math.PI / 180);
    this.faces.forEach(([a, b, c], f) => { const n = V.croix(V.moins(this.p[b], this.p[a]), V.moins(this.p[c], this.p[a])); FN.push([V.uni(n), V.long(n)]); for (const i of [a, b, c]) { let l = autour.get(cle[i]); if (!l) autour.set(cle[i], l = []); l.push(f); } });
    const S = { pos: [], nor: [], uv: [], si: [], sw: [], zone: [] }, vus = new Map(), tri = [];
    for (let f = 0; f < nf; f++) {
      const F = this.faces[f]; if (FN[f][1] < 1e-10) continue; const fin = F[6].endsWith('~'), [nom, zone] = F[6].replace('~', '').split(':'), r = rects[nom]; if (!r) throw new Error(`image « ${nom} » absente de l'atlas`);
      const T = [0, 1, 2].map((k) => {
        const i = F[k]; let n = [0, 0, 0]; for (const g of autour.get(cle[i])) if (V.point(FN[g][0], FN[f][0]) > cos) n = V.plus(n, FN[g][0], FN[g][1]); n = V.uni(n);
        let [s, t] = F[3 + k]; s = Math.min(1, Math.max(0, s)); t = Math.min(1, Math.max(0, t));
        const u = r[0] + r[2] * (0.01 + 0.98 * s), v = r[1] + r[3] * (0.01 + 0.98 * t), q = `${zone}${fin}${cle[i]}|${u.toFixed(5)},${v.toFixed(5)}|${n.map((c) => Math.round(c * 60)).join()}`; let j = vus.get(q);
        if (j === undefined) { vus.set(q, j = S.pos.length / 3); S.pos.push(...this.p[i]); S.nor.push(...n); S.uv.push(u, v); S.zone.push((zone === undefined ? 0 : Number(zone) + 1) + (fin ? 8 : 0)); const w = Object.entries(this.w[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((x, y) => x + y[1], 0); for (let k = 0; k < 4; k++) { S.si.push(w[k] ? numero(w[k][0]) : 0); S.sw.push(w[k] ? w[k][1] / t : 0); } }
        return j;
      });
      if (T[0] !== T[1] && T[1] !== T[2] && T[0] !== T[2]) tri.push(...T);
    }
    return { pos: Float32Array.from(S.pos), nor: Float32Array.from(S.nor), uv: Float32Array.from(S.uv), si: Uint8Array.from(S.si), sw: Float32Array.from(S.sw), zone: Uint8Array.from(S.zone), tri: Uint32Array.from(tri) };
  }
}

/** Une surface sur laquelle on tend des pièces : on lui lance des rayons. */
export class Surface {
  constructor(L, nomOs, garde = null) {
    this.T = []; for (const m of L) for (let t = 0; t < m.tri.length; t += 3) { const q = [0, 1, 2].map((k) => { const i = m.tri[t + k]; return [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]; }); this.T.push({ q, m, i: [m.tri[t], m.tri[t + 1], m.tri[t + 2]], min: [0, 1, 2].map((k) => Math.min(q[0][k], q[1][k], q[2][k])), max: [0, 1, 2].map((k) => Math.max(q[0][k], q[1][k], q[2][k])) }); }
    if (garde) this.T = this.T.filter((t) => garde(t.q));
    this.nomOs = nomOs;
  }
  /** Le point touché le plus loin (dernier = true) ou le plus près : { l, p, poids }, ou null. */
  lance(o, d, dernier = true, loin = 3) {
    let best = null, bl = dernier ? -1 : loin; const fin = V.plus(o, d, loin), a = [0, 1, 2].map((k) => Math.min(o[k], fin[k]) - 1e-4), b = [0, 1, 2].map((k) => Math.max(o[k], fin[k]) + 1e-4);
    for (const t of this.T) {
      if (t.max[0] < a[0] || t.min[0] > b[0] || t.max[1] < a[1] || t.min[1] > b[1] || t.max[2] < a[2] || t.min[2] > b[2]) continue;
      const e1 = V.moins(t.q[1], t.q[0]), e2 = V.moins(t.q[2], t.q[0]), p = V.croix(d, e2), det = V.point(e1, p); if (Math.abs(det) < 1e-14) continue;
      const s = V.moins(o, t.q[0]), u = V.point(s, p) / det; if (u < -1e-4 || u > 1.0001) continue; const q = V.croix(s, e1), v = V.point(d, q) / det; if (v < -1e-4 || u + v > 1.0002) continue;
      const l = V.point(e2, q) / det; if (l <= 0 || l > loin) continue; if (dernier ? l > bl : l < bl) { bl = l; best = [t, u, v]; }
    }
    if (!best) return null;
    const [t, u, v] = best, poids = {}; [1 - u - v, u, v].forEach((c, k) => { if (t.m.w) { const w = t.m.w[t.i[k]]; for (const n in w) poids[n] = (poids[n] || 0) + w[n] * c; return; } for (let q = 0; q < 4; q++) { const w = t.m.sw[t.i[k] * 4 + q]; if (w > 0) { const n = this.nomOs(t.m.si[t.i[k] * 4 + q]); poids[n] = (poids[n] || 0) + w * c; } } });
    return { l: bl, p: V.plus(o, d, bl), poids };
  }
}
/** Lisse un champ (nombres ou poids) sur une grille (nu + 1) × (nv + 1), quelques tours. */
export function lisse(A, nu, nv, tours, boucle = false, plancher = null) {
  const id = (i, j) => j * (nu + 1) + i, poids = typeof A[0] !== 'number';
  for (let k = 0; k < tours; k++) {
    const B = A.slice();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g = i > 0 ? id(i - 1, j) : boucle ? id(nu - 1, j) : id(i, j), d = i < nu ? id(i + 1, j) : boucle ? id(1, j) : id(i, j), h = id(i, Math.max(0, j - 1)), b = id(i, Math.min(nv, j + 1)), c = id(i, j);
      if (poids) A[c] = melePoids(B[c], melePoids(melePoids(B[g], B[d], 0.5), melePoids(B[h], B[b], 0.5), 0.5), 0.6);
      else { A[c] = B[c] * 0.4 + (B[g] + B[d] + B[h] + B[b]) * 0.15; if (plancher) A[c] = Math.max(A[c], plancher[c]); }
    }
  }
  return A;
}
