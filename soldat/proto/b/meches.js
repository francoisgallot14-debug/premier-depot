// Mèches dessinées directement en triangles, bien rangées le long de la courbe : bords nets, pointes fines, reflets propres.
// (Un volume maillé en cases puis simplifié donne des mèches cabossées et des racines en dents de scie.)
import { meche, poser, mailler, simplifier, normales, masqueCaches, occlusion, filtrer } from '../../src/render/sculpt.js';
import { borne, lerp, v3 } from './outils.js';
import { doux } from '../../src/render/sculpt.js';

// Section d'une mèche : bombée dessus, plate dessous. [largeur, épaisseur]
const COUPE = [[1, -0.12], [0.72, 0.68], [0, 1], [-0.72, 0.68], [-1, -0.12], [0, -0.55]];
const NORM = [[1, 0.12], [0.62, 0.78], [0, 1], [-0.62, 0.78], [-1, 0.12], [0, -1]];

/** Section sans dessous, pour une mèche posée sur le crâne : on ne voit jamais son envers. */
const PLATE = COUPE.slice(0, 5);
/** Section bombée des deux côtés, pour une natte qui pend : on en fait le tour. */
const RONDE = [...PLATE, [0, -0.9]];

/** Un tas de mèches et de morceaux, avec leur peinture codée (rouge = lumière, vert = clair, bleu = creux). */
export class Meches {
  constructor(crane) { this.crane = crane; this.pos = []; this.nor = []; this.lis = []; this.col = []; this.tri = []; this.zone = []; this.zones = ['cheveux']; }
  sommet(p, n, trait, c, z = 0) { const l = v3.long(n) || 1; this.pos.push(...p); this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.lis.push((n[0] / l) * trait, (n[1] / l) * trait, (n[2] / l) * trait); this.col.push(...c); this.zone.push(z); return this.pos.length / 3 - 1; }
  /**
   * Une mèche. points : de la racine à la pointe. l : demi-largeur ; e : demi-épaisseur ; colle : hauteur au-dessus du crâne (null : libre).
   * t : clarté de la mèche (0 à 1). trait : force du trait. fin : 0 pointe, 1 bout carré.
   */
  meche(points, { l = 0.024, e = null, colle = null, t = 0.5, n = 7, trait = 0.6, racine = 0.55, pointe = 0.03, ventre = 0.32, haut = null, vrille = 0, coupe = colle && !colle.includes(null) ? PLATE : COUPE, bout = true, zone = 0 } = {}) {
    if (colle && bout) colle = [Math.min(colle[0] ?? 0, -0.004), ...colle.slice(1)];   // la racine est toujours enfouie : on n'en voit pas l'intérieur
    const { o } = meche(points, { large: l, epais: e ?? l * 0.5, colle, crane: colle ? this.crane : null, haut: haut || (colle ? null : [0, 0.3, 1]), racine, pointe, vrille });
    const K = coupe.length, N = o.n, id = [];
    const profil = (u) => (racine + (1 - racine) * doux(u, 0, ventre)) * (pointe + (1 - pointe) * (1 - Math.max(0, (u - ventre) / (1 - ventre)) ** 1.65));   // feuille : large au tiers, puis effilée
    const lire = (A, f, k) => { const i = Math.min(Math.floor(f), N - 2), q = f - i; return A[i * 3 + k] * (1 - q) + A[(i + 1) * 3 + k] * q; };
    for (let r = 0; r < n; r++) {   // le dernier anneau est remplacé par la pointe
      const u = (r / n) ** 0.92, f = u * (N - 1), w = l * profil(u), h = (e ?? l * 0.5) * profil(u) ** 0.8, c = [0, 1, 2].map((k) => lire(o.P, f, k)), B = [0, 1, 2].map((k) => lire(o.B, f, k)), H = [0, 1, 2].map((k) => lire(o.N, f, k)), ligne = [];
      for (let k = 0; k < K; k++) {
        const [a, b] = coupe[k], [na, nb] = NORM[k] || [a, b], p = c.map((v, q) => v + B[q] * a * w + H[q] * b * h), nn = [0, 1, 2].map((q) => B[q] * na + H[q] * nb), dessous = b < -0.4, cache = dessous && coupe !== RONDE;
        ligne.push(this.sommet(p, nn, trait * doux(u, 0.02, 0.18) * (cache ? 0.5 : 1), this.teinte(u, Math.abs(a), cache, t), zone));
      }
      id.push(ligne);
    }
    for (let r = 0; r + 1 < n; r++) for (let k = 0; k < K; k++) { const a = id[r][k], b = id[r][(k + 1) % K], c = id[r + 1][k], d = id[r + 1][(k + 1) % K]; this.face(a, c, b); this.face(b, c, d); }
    if (bout) { const T = [0, 1, 2].map((k) => o.T[(N - 1) * 3 + k]), p = [0, 1, 2].map((k) => o.P[(N - 1) * 3 + k]), H = [0, 1, 2].map((k) => o.N[(N - 1) * 3 + k]), m = this.sommet(p, [0, 1, 2].map((k) => T[k] + H[k] * 0.8), trait * 0.8, this.teinte(1, 0, false, t), zone); for (let k = 0; k < K; k++) this.face(id[n - 1][k], m, id[n - 1][(k + 1) % K]); }
    return this;
  }
  teinte(u, bord, dessous, t) {
    if (dessous) return [0.3, 0, 0.75];
    const rac = 1 - doux(u, 0, 0.3), clair = 0.12 + 0.3 * t + 0.42 * doux(u, 0.3, 0.95) + (bord < 0.1 ? 0.14 : 0);
    return [borne(0.5 * (0.84 + 0.3 * t) * (1 - 0.22 * rac)), borne(clair * (1 - 0.7 * rac)), borne(0.6 * rac + (bord > 0.9 ? 0.42 : 0) + 0.16 * (1 - t))];
  }
  face(a, b, c) {   // sens donné par les normales
    const P = this.pos, N = this.nor, p = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = v3.croix(v3.moins(p(b), p(a)), v3.moins(p(c), p(a)));
    const m = [0, 1, 2].map((k) => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]);
    if (v3.scal(n, m) < 0) this.tri.push(a, c, b); else this.tri.push(a, b, c);
  }
  /**
   * Nappe posée sur le crâne (ou un visage) : f(u, v) → [x, y, z, hauteur, trait, teinte]. v = 0 : bord. ferme : fait le tour.
   * C'est elle qui donne une ligne de cheveux ou de barbe bien nette.
   */
  nappe(f, nu, nv, { ferme = true, sur = this.crane, couleur = null, dehors = (p) => v3.moins(p, [0, 0, -0.01]) } = {}) {
    const id = [], C = ferme ? nu : nu + 1, pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < C; i++) { const [x, y, z, h, tr = 0.4, t = 0.4] = f(i / nu, j / nv); pts.push({ p: h === null ? [x, y, z] : poser(sur, [x, y, z], h), tr, t }); }
    const en = (i, j) => pts[Math.min(Math.max(j, 0), nv) * C + (ferme ? (i + C) % C : borne(i, 0, C - 1))].p;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < C; i++) {
      const { p, tr, t } = pts[j * C + i], a = v3.moins(en(i + 1, j), en(i - 1, j)), b = v3.moins(en(i, j + 1), en(i, j - 1)); let n = v3.croix(a, b);
      if (v3.long(n) < 1e-12) n = v3.moins(p, [0, 0.03, -0.01]);
      if (v3.scal(n, dehors(p, j / nv)) < 0) n = n.map((v) => -v);
      id.push(this.sommet(p, n, tr, couleur ? couleur(i / nu, j / nv, t) : [borne(0.5 * (0.72 + 0.3 * t)), 0.16 * t, borne(0.3 + 0.3 * (1 - t))]));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * C + (i % C)], b = id[j * C + ((i + 1) % C)], c = id[(j + 1) * C + (i % C)], d = id[(j + 1) * C + ((i + 1) % C)]; if (a === b) continue; this.face(a, b, c); this.face(b, d, c); }
    return this;
  }
  /** Ajoute un volume maillé (boucles serrées, lien) avec sa couleur codée. */
  volume(v, { maille = 0.004, triangles = 600, couleur, trait = 0.6, zone = null, caches = null, importance = null }) {
    let m = mailler(v, { maille }); if (caches) m = filtrer(m, masqueCaches(m, caches, 0).map((x) => 1 - x));
    m = simplifier(m, { triangles, importance }); normales(m, v, maille * 0.3);
    const ao = occlusion(m, v, { portee: 0.03 }), z = zone ? this.zoneDe(zone) : 0, d = this.pos.length / 3;
    for (let i = 0; i < m.pos.length / 3; i++) { const p = [0, 1, 2].map((k) => m.pos[i * 3 + k]), n = [0, 1, 2].map((k) => m.nor[i * 3 + k]); this.sommet(p, n, trait * doux(ao[i], 0.35, 0.75), typeof couleur === 'function' ? couleur({ x: p[0], y: p[1], z: p[2], nx: n[0], ny: n[1], nz: n[2], ao: ao[i], teinte: v.couleurEn(...p, null) }) : couleur, z); }
    for (const t of m.tri) this.tri.push(t + d);
    return this;
  }
  zoneDe(n) { let i = this.zones.indexOf(n); if (i < 0) { i = this.zones.length; this.zones.push(n); } return i; }
  /** Tresse : des lobes qui se croisent le long d'une ligne. */
  tresse(ligne, r, nb, { fin = 0.55, trait = 0.6, anneaux = 3, zone = 0, face = [0, 0, -1], ronde = false } = {}) {
    const m = ligne.length - 1;
    for (let i = 0; i < nb; i++) for (const k of [-1, 1]) {
      const t = (i + (k > 0 ? 0.5 : 0)) / nb, at = (q) => { const f = borne(q) * m, j = Math.min(Math.floor(f), m - 1); return v3.mele(ligne[j], ligne[j + 1], f - j); }, a = at(t - 0.16 / nb), b = at(t + 0.55 / nb), c = at(t + 1.28 / nb), q = r * lerp(1, fin, t);
      const T = v3.unite(v3.moins(c, a)), F = typeof face === 'function' ? face(t) : face, X = v3.unite(v3.croix(T, F));
      const d = (p, x, z) => p.map((v, h) => v + X[h] * x * q * k + F[h] * z * q);
      this.meche([d(a, 0.95, -0.1), d(b, 0.62, 0.42), d(c, -0.2, 0.1)], { l: q * 0.64, e: q * 0.54, haut: F, t: k > 0 ? 0.75 : 0.35, n: anneaux, coupe: ronde ? RONDE : PLATE, trait, racine: 0.6, pointe: 0.35, zone });
    }
    return this;
  }
  /** Pièce finie, mise à l'échelle de la tête. os(x, y, z) → poids [head, hair0, hair1, hair2] si une partie pend. */
  piece(nom, Mo, { os = null, casque = null } = {}) {
    const n = this.pos.length / 3, k = Mo.tete, pos = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]];
      pos[i * 3] = x * k; pos[i * 3 + 1] = Mo.yeux + y * k; pos[i * 3 + 2] = Mo.zTete + z * k;
      const W = os ? os(x, y, z) : [1, 0, 0, 0]; for (let q = 0; q < 4; q++) { si[i * 4 + q] = os ? q : 0; sw[i * 4 + q] = W[q]; }
    }
    const p = { nom, pos, nor: Float32Array.from(this.nor), lis: Float32Array.from(this.lis), col: Float32Array.from(this.col), zone: Uint8Array.from(this.zone), zones: this.zones, tri: Uint32Array.from(this.tri), si, sw, os: os ? ['head', 'hair0', 'hair1', 'hair2'] : ['head'] };
    if (casque) p.masques = { casque: masqueCaches(p, [casque], 0) };
    p.stats = { brut: 0, triangles: p.tri.length / 3 };
    return p;
  }
}
