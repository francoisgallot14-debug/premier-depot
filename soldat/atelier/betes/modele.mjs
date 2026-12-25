// Une bête en cours de fabrication : on part d'un modèle libre (lire.mjs), on le met à l'échelle et debout sur le sol,
// on retire (yeux ronds…), on déforme, on allège, on ajoute des formes, on peint. rend() donne ce que la banque écrit.
// Repère final : mètres, pieds à y = 0, regarde vers +z, gauche = +x.
import * as THREE from 'three';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lire } from './lire.mjs';
import { rayons, allege, normales, occlusion, range } from './geometrie.mjs';

const SOURCES = join(dirname(fileURLToPath(import.meta.url)), 'sources');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lus = new Map();
/** Doigts et os d'extrémité : ils suivent leur parent, dans la forme qu'ils ont au repos. */
const DOIGTS = /(Pinky|Middle|Index|Thumb)\d|_end$|PoleTarget/;

export class Modele {
  /**
   * @param {object} R recette (recettes.mjs) : source, hauteur, repos [animation, instant], oublie, fige (os à fondre dans leur parent), centre…
   */
  static async ouvre(R) {
    if (!lus.has(R.source)) lus.set(R.source, await lire(join(SOURCES, `${R.source}.glb`)));
    return new Modele(R, lus.get(R.source));
  }

  constructor(R, src) {
    this.R = R; this.src = src;
    const rep = src.instantane(R.repos[0], R.repos[1]); this.repPos = rep.pos; const oublie = new Set(R.oublie || []);
    // échelle : hauteur demandée, pieds au sol, centre sur l'axe
    const garde = src.tri.map((_, t) => !oublie.has(src.mat[t])), vus = new Set(src.tri.flatMap((t, i) => (garde[i] ? t : [])));
    const b = new THREE.Box3(); for (const v of vus) b.expandByPoint(rep.pos[v]);
    const e = R.hauteur / (b.max.y - b.min.y);
    const c = b.getCenter(V()); if (R.ancre) { c.set(0, 0, 0); for (const nom of R.ancre) c.addScaledVector(V().setFromMatrixPosition(rep.mondes[src.os.indexOf(nom)]), 1 / R.ancre.length); }
    this.G = new THREE.Matrix4().makeScale(e, e, e).setPosition(-c.x * e, -b.min.y * e + (R.vol || 0), (R.avance || 0) - c.z * e);
    this.Gi = this.G.clone().invert(); this.echelle = e;

    // os gardés : ceux qui portent des sommets, moins les doigts ; les autres se fondent dans leur parent
    const n = src.os.length, porte = new Uint8Array(n), fige = R.fige || /^$/;
    for (const v of vus) for (const [q] of src.poids[v]) porte[q] = 1;
    const reste = src.os.map((nom, i) => porte[i] && !DOIGTS.test(nom) && !fige.test(nom));
    for (const nom of R.garde || []) reste[src.os.indexOf(nom)] = true;
    const haut = (i) => { while (i >= 0 && !reste[i]) i = src.parents[i]; return i; };
    this.rangSrc = src.os.map((_, i) => i).filter((i) => reste[i]);
    const nouveau = new Map(this.rangSrc.map((i, k) => [i, k]));
    this.rep = rep.mondes;
    this.os = this.rangSrc.map((i) => ({ nom: src.os[i], src: i, parent: nouveau.get(haut(src.parents[i])) ?? -1, p: V().setFromMatrixPosition(rep.mondes[i]).applyMatrix4(this.G), k: 1 }));
    for (const o of this.os) o.p0 = o.p.clone();   // place d'origine : les animations s'y rapportent
    this.num = Object.fromEntries(this.os.map((o, i) => [o.nom, i]));

    // sommets soudés par place
    this.pos = []; this.poids = []; this.tri = []; this.sorte = [];
    const par = new Map(), de = new Map();
    for (const v of vus) {
      const p = rep.pos[v].clone().applyMatrix4(this.G), c = `${Math.round(p.x * 2e3)},${Math.round(p.y * 2e3)},${Math.round(p.z * 2e3)}`;
      if (!par.has(c)) {
        par.set(c, this.pos.length); this.pos.push(p);
        const w = new Map(); for (const [q, k] of src.poids[v]) { const j = nouveau.get(haut(q)); if (j === undefined) throw new Error(`${R.source} : ${src.os[q]} n'a pas de parent gardé`); w.set(j, (w.get(j) || 0) + k); }
        this.poids.push([...w]);
      }
      de.set(v, par.get(c));
    }
    src.tri.forEach((t, i) => { if (!garde[i]) return; const q = t.map((v) => de.get(v)); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) { this.tri.push(q); this.sorte.push(src.mat[i]); } });
    this.teintes = new Map(src.tri.map((_, i) => [src.mat[i], src.teinte[i]]));
    if (R.triTeinte) { this.sorte = []; src.tri.forEach((t, i) => { if (!garde[i]) return; const q = t.map((v) => de.get(v)); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) this.sorte.push(R.triTeinte(src.teinte[i], src.mat[i])); }); }
    this.formes = [];
  }

  /** Boîte de ce que les matières oubliées occupaient (les yeux ronds…), du côté gauche (1) ou droit (−1). */
  vestige(motif, cote = 0) { const b = new THREE.Box3(), q = V(); this.src.tri.forEach((t, i) => { if (!motif.test(this.src.mat[i])) return; for (const v of t) { q.copy(this.repPos[v]).applyMatrix4(this.G); if (!cote || q.x * cote > 0) b.expandByPoint(q); } }); return { c: b.getCenter(V()), t: b.getSize(V()) }; }

  /** Os le plus lourd d'un sommet. */
  dominant(v) { return this.os[this.poids[v].reduce((a, b) => (b[1] > a[1] ? b : a))[0]].nom; }
  P(nom) { const o = this.os[this.num[nom]]; if (!o) throw new Error(`${this.R.source} : os « ${nom} » inconnu (${this.os.map((q) => q.nom).join(' ')})`); return o.p.clone(); }

  /** Déforme le corps : f(p, part(os…) → 0 à 1, sommet) change p sur place. */
  deforme(f) { this.pos.forEach((p, v) => f(p, (motif) => this.poids[v].reduce((s, [q, w]) => s + (motif.test(this.os[q].nom) ? w : 0), 0), v)); this._lance = null; return this; }
  /** Grossit ou amincit un membre autour de son axe, de l'os a vers l'os b. */
  grossit(motif, a, b, k) {
    const A = a.isVector3 ? a : this.P(a), D = (b.isVector3 ? b.clone() : this.P(b)).sub(A).normalize(), q = V();
    return this.deforme((p, part) => { const w = part(motif); if (w > 0.01) { q.copy(p).sub(A); const l = q.dot(D); q.addScaledVector(D, -l); p.addScaledVector(q, (typeof k === 'function' ? k(l) - 1 : k - 1) * w); } });
  }
  /** Agrandit un membre entier (l'os et tous ceux qui en dépendent, sommets compris) autour de son attache. k : nombre ou [x, y, z]. */
  agrandit(nom, k) {
    const r = this.numero(nom), dans = this.os.map((_, i) => { while (i >= 0 && i !== r) i = this.os[i].parent; return i === r; }), c = this.os[r].p.clone(), K = Array.isArray(k) ? V(...k) : V(k, k, k), q = V();
    this.pos.forEach((p, v) => { const w = this.poids[v].reduce((s, [o, x]) => s + (dans[o] ? x : 0), 0); if (w > 0) p.addScaledVector(q.copy(p).sub(c).multiply(K).add(c).sub(p), w); });
    this.os.forEach((o, i) => { if (dans[i] && i !== r) { o.p.sub(c).multiply(K).add(c); o.k *= (K.x + K.y + K.z) / 3; } });
    this._lance = null; return this;
  }
  /** Monte (ou descend) tout le corps : après avoir allongé des jambes. */
  monte(dy) { for (const p of this.pos) p.y += dy; for (const o of this.os) o.p.y += dy; this._lance = null; return this; }
  /** Point le plus bas du corps. */
  bas() { return this.tri.reduce((b, t) => Math.min(b, this.pos[t[0]].y, this.pos[t[1]].y, this.pos[t[2]].y), 1e9); }
  /** Range chaque triangle dans son morceau (pièces qui ne se touchent pas). → numéros, du plus gros au plus petit */
  morceaux() {
    const par = this.pos.map((_, i) => i), r = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (const [a, b, c] of this.tri) { par[r(a)] = r(b); par[r(b)] = r(c); }
    const n = new Map(); for (const t of this.tri) n.set(r(t[0]), (n.get(r(t[0])) || 0) + 1);
    const ordre = [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0]); return this.tri.map((t) => ordre.indexOf(r(t[0])));
  }
  /** Ne garde que certains morceaux : f(numéro, boîte, matière) vrai = gardé. */
  trieMorceaux(f) {
    const m = this.morceaux(), B = new Map(); this.tri.forEach((t, i) => { if (!B.has(m[i])) B.set(m[i], { b: new THREE.Box3(), s: this.sorte[i], n: 0 }); const q = B.get(m[i]); q.n++; for (const v of t) q.b.expandByPoint(this.pos[v]); });
    const g = new Map([...B].map(([k, q]) => [k, f(k, q.b, q.s, q.n)])), T = [], S = []; this.tri.forEach((t, i) => { if (g.get(m[i])) { T.push(t); S.push(this.sorte[i]); } }); this.tri = T; this.sorte = S; this._lance = null; return this;
  }
  /** Fait entrer une forme dans le corps lui-même (peinte par la recette sous le nom `sorte`, et on peut y poser des yeux). o : { os | poidsDe } */
  greffe(g, sorte, o) { const b = this.pos.length; this.pos.push(...g.pos.map((p) => p.clone())); this.poids.push(...g.pos.map((p, i) => (o.poidsDe ? trie(o.poidsDe(p, i)) : [[this.numero(o.os), 1]]))); for (const t of g.tri) { this.tri.push(t.map((v) => v + b)); this.sorte.push(sorte); } this._lance = null; return b; }
  /** Déplace une articulation (corps refait autour du squelette d'origine). */
  place(nom, x, y, z) { this.os[this.numero(nom)].p.set(x, y, z); return this; }
  /** Déplace un membre entier, sommets et os. */
  decale(nom, x, y, z) {
    const r = this.numero(nom), dans = this.os.map((_, i) => { while (i >= 0 && i !== r) i = this.os[i].parent; return i === r; }), d = V(x, y, z);
    this.pos.forEach((p, v) => p.addScaledVector(d, this.poids[v].reduce((s, [q, w]) => s + (dans[q] ? w : 0), 0))); this.os.forEach((q, i) => { if (dans[i]) q.p.add(d); }); this._lance = null; return this;
  }
  /** Retire des triangles : f(centre, sorte) vrai = retiré. */
  retire(f) { const c = V(), T = [], S = []; this.tri.forEach((t, i) => { c.copy(this.pos[t[0]]).add(this.pos[t[1]]).add(this.pos[t[2]]).divideScalar(3); if (!f(c, this.sorte[i])) { T.push(t); S.push(this.sorte[i]); } }); this.tri = T; this.sorte = S; this._lance = null; return this; }
  /** Allège certaines matières (motif) jusqu'à `cible` triangles. */
  allege(cible, motif = /./, erreur = 0.05) {
    const A = [], B = [], sa = [], sb = []; this.tri.forEach((t, i) => { if (motif.test(this.sorte[i])) { A.push(t); sa.push(this.sorte[i]); } else { B.push(t); sb.push(this.sorte[i]); } });
    const r = allege(this.pos, A, sa, cible, erreur); this.tri = [...B, ...r.tri]; this.sorte = [...sb, ...r.sorte]; this._lance = null; return this;
  }
  /** Couleur peinte du corps en un point touché. */
  teinteDe(h) { return new THREE.Color().set(this.R.peins(this, h.sorte, h.p, h.n, -1)); }
  lisses() { if (this._lance !== this._deLance || !this._lisses) { this._deLance = this._lance; this._lisses = normales(this.pos, this.tri, this.tri.map(() => 180)).lisse; } return this._lisses; }
  get lance() { return (this._lance ??= rayons(this.pos, this.tri)); }
  /** Point du corps touché par un rayon : { p, n, poids, sorte } (n vers l'extérieur) ou null. */
  touche(o, d) {
    const h = this.lance(o, d.clone().normalize()); if (!h) return null;
    const [a, b, c] = this.tri[h.tri], w = new Map(), n = V().subVectors(this.pos[b], this.pos[a]).cross(V().subVectors(this.pos[c], this.pos[a])).normalize(); if (n.dot(d) > 0) n.negate();
    for (const [v, k] of [[a, 1 - h.u - h.v], [b, h.u], [c, h.v]]) for (const [q, x] of this.poids[v]) w.set(q, (w.get(q) || 0) + x * k);
    const N = this.lisses(), q = V(); for (const [v, k] of [[a, 1 - h.u - h.v], [b, h.u], [c, h.v]]) q.addScaledVector(N[v], k); if (q.dot(n) > 0.3) n.copy(q.normalize());
    return { p: o.clone().addScaledVector(d.clone().normalize(), h.t), n, poids: trie([...w]), sorte: this.sorte[h.tri], t: h.t };
  }

  /**
   * Ajoute une forme. g : { pos, tri } ou BufferGeometry ; o : { os | poids | poidsDe(p, i), couleur (Color ou f(p, i)), pli, trait, lueur (nombre ou f(p, i)), creux }
   * doux, normale : la forme emprunte la lumière de la surface dessous (fourrure : des mèches, pas des écailles).
   * lueur : 0 à 1 = éclaire toute seule ; de 0 à −1 = part effacée en pointillés (fumée). creux : false = pas assombri par les voisins.
   */
  ajoute(g, o = {}) {
    if (g.isBufferGeometry) { const P = g.attributes.position, pos = [], tri = []; for (let i = 0; i < P.count; i++) pos.push(V().fromBufferAttribute(P, i)); const n = g.index ? g.index.count : P.count, at = (i) => (g.index ? g.index.getX(i) : i); for (let i = 0; i < n; i += 3) tri.push([at(i), at(i + 1), at(i + 2)]); g = soude(pos, tri); }
    if (!g.pos.length || !g.tri.length) return this;
    this.formes.push({ ...g, ...o, poids: g.pos.map((p, i) => (o.poidsDe ? trie(o.poidsDe(p, i)) : o.poids || [[this.numero(o.os), 1]])) });
    return this;
  }
  numero(nom) { const i = this.num[nom]; if (i === undefined) throw new Error(`${this.R.source} : os « ${nom} » inconnu`); return i; }
  /** Os en plus (flammes qui tournent, lanterne…), animé par le jeu. */
  nouvelOs(nom, parent, p) { this.num[nom] = this.os.length; this.os.push({ nom, src: -1, parent: parent ? this.numero(parent) : -1, p: p.clone(), p0: p.clone(), k: 1 }); return this; }

  /** Assemble, peint, assombrit les creux. → { nv, nt, pos, nor, lis, col, lueur, si, sw, idx } */
  rend() {
    const pos = this.pos.map((p) => p.clone()), poids = this.poids.map(trie), tri = [...this.tri], pli = this.sorte.map((s) => (typeof this.R.pli === 'object' ? this.R.pli[s] ?? this.R.pli.autre ?? 60 : this.R.pli ?? 60)), forme = tri.map(() => null);
    for (const f of this.formes) { const b = pos.length; f.base = b; pos.push(...f.pos); poids.push(...f.poids.map(trie)); for (const t of f.tri) { tri.push(t.map((v) => v + b)); pli.push(f.pli ?? 60); forme.push(f); } }
    const { coins, lisse } = normales(pos, tri, pli), lance = rayons(pos, tri), portee = this.R.hauteur * (this.R.porteeCreux ?? 0.16);
    const cle = new Map(), S = [], idx = [], ao = new Map(), blanc = new THREE.Color(1, 1, 1), nuit = new THREE.Color(this.R.creux ?? 0x3a3350);
    tri.forEach((t, i) => t.forEach((v, k) => {
      const f = forme[i], s = f ? 'forme' : this.sorte[i]; let n = coins[i][k]; if (f?.doux) n = n.clone().lerp(f.normale, f.doux).normalize(); const c = `${v}|${Math.round(n.x * 50)},${Math.round(n.y * 50)},${Math.round(n.z * 50)}|${s}`;
      let q = cle.get(c);
      if (q === undefined) {
        q = S.length; cle.set(c, q);
        const p = pos[v], ci = f ? v - f.base : v, lu = f ? (typeof f.lueur === 'function' ? f.lueur(p, ci) : f.lueur || 0) : this.R.lueur?.[s]?.(p, this, v) || 0;
        const col = new THREE.Color().set(f ? (typeof f.couleur === 'function' ? f.couleur(p, ci, n) : f.couleur ?? 0xffffff) : this.R.peins(this, s, p, n, v));
        if (!(f && f.creux === false) && lu <= 0.5) { let o = ao.get(c); if (o === undefined) { o = occlusion(lance, p, n, portee); ao.set(c, o); } const m = Math.min(1, 0.25 + 0.95 * o); col.multiply(nuit.clone().lerp(blanc, m)); }
        S.push({ p, n, l: lisse[v], t: f ? f.trait ?? 1 : this.R.trait?.[s] ?? 1, col, lu, w: poids[v] });
      }
      idx.push(q);
    }));
    const r = range(idx, S.length), nv = r.n, o = { nv, nt: tri.length, pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), lis: new Float32Array(nv * 3), col: new Uint8Array(nv * 3), lueur: new Float32Array(nv), si: new Uint8Array(nv * 4), sw: new Uint8Array(nv * 4), idx: r.idx, haut: pos.reduce((h, p) => Math.max(h, p.y), 0) };
    S.forEach((s, i) => {
      const j = r.table[i]; if (j === 0xffffffff) return;
      s.p.toArray(o.pos, j * 3); s.n.toArray(o.nor, j * 3); s.l.clone().multiplyScalar(s.t).toArray(o.lis, j * 3);
      s.col.clone().convertLinearToSRGB().toArray().forEach((v, k) => { o.col[j * 3 + k] = Math.round(Math.min(1, Math.max(0, v)) * 255); }); o.lueur[j] = s.lu;
      let reste = 255; s.w.forEach(([q, w], k) => { const x = k === s.w.length - 1 ? reste : Math.min(reste, Math.round(w * 255)); reste -= x; o.si[j * 4 + k] = q; o.sw[j * 4 + k] = x; });
    });
    return o;
  }

  /**
   * Une animation, en rotations par rapport au repos. d : { src, de, a (s), boucle, pieds } → { nom, duree, n, q[os][n×4], p[os][n×3], vitesse }
   * Le nombre d'images est le plus petit qui reste fidèle (moins de `ecart` degrés).
   */
  anime(nom, d) {
    const src = this.src, t0 = d.de ?? 0, t1 = d.a ?? src.clips[d.src].duree, duree = t1 - t0, Gi = this.Gi, G = this.G, repI = this.rep.map((m) => m.clone().invert()), R = new THREE.Matrix4(), s = V(), noms = this.os.length;
    const images = (n) => Array.from({ length: n }, (_, k) => {
      const t = t0 + duree * (d.boucle ? k / n : n > 1 ? k / (n - 1) : 0); src.pose(d.src, t); const M = src.mondes(), D = [];
      for (let i = 0; i < noms; i++) {
        const o = this.os[i]; if (o.src < 0) { D.push(null); continue; }
        R.multiplyMatrices(M[o.src], repI[o.src]).premultiply(G).multiply(Gi); const q = new THREE.Quaternion(), p = V(); R.decompose(p, q, s); D.push({ q, p: o.p0.clone().applyMatrix4(R), s: s.x });
      }
      return this.os.map((o, i) => {
        if (!D[i]) return { q: new THREE.Quaternion(), p: V() };
        const P = o.parent >= 0 ? D[o.parent] : null; if (!P) return { q: D[i].q, p: D[i].p.clone().sub(o.p0), s: D[i].s };
        const inv = P.q.clone().invert(), rel = D[i].p.clone().sub(P.p).applyQuaternion(inv).divideScalar(P.s); return { q: inv.multiply(D[i].q), p: rel.sub(o.p0.clone().sub(this.os[o.parent].p0)).multiplyScalar(o.k), s: D[i].s / P.s };
      });
    });
    const fin = images(d.boucle ? Math.max(8, Math.round(duree * 60)) : Math.max(9, Math.round(duree * 60) + 1)), N = fin.length, ecart = (d.ecart ?? 1.2) * Math.PI / 180;
    const va = (I, u, i) => { const n = I.length, x = d.boucle ? u * n : u * (n - 1), a = Math.floor(x) % n, b = d.boucle ? (a + 1) % n : Math.min(a + 1, n - 1); return I[a][i].q.clone().slerp(I[b][i].q, x - Math.floor(x)); };
    let I = fin; for (let n = Math.max(d.boucle ? 5 : 4, Math.round(duree * 7)); n < N; n++) { const J = images(n); let pire = 0; for (let k = 0; k < N && pire < ecart; k++) { const u = d.boucle ? k / N : k / (N - 1); for (let i = 0; i < noms; i++) pire = Math.max(pire, va(J, u, i).angleTo(fin[k][i].q)); } if (pire < ecart) { I = J; break; } }
    // vitesse naturelle : celle à laquelle un pied posé recule sous le corps
    let vitesse = 0; if (d.pieds) {
      const mondes = (k) => { const O = []; this.os.forEach((o, i) => { const q = fin[k][i], P = o.parent >= 0 ? O[o.parent] : { q: new THREE.Quaternion(), p: V(), o: V() }; O.push({ q: P.q.clone().multiply(q.q), p: o.p.clone().sub(o.parent >= 0 ? this.os[o.parent].p : V()).add(q.p).applyQuaternion(P.q).add(P.p) }); }); return O; };
      const F = fin.map((_, k) => mondes(k)); let num = 0, den = 0;
      for (const nomP of d.pieds) { const i = this.numero(nomP), y = F.map((o) => o[i].p.y), lo = Math.min(...y), hi = Math.max(...y); for (let k = 0; k < N; k++) { const a = F[k][i].p, b = F[(k + 1) % N][i].p; if (a.y < lo + (hi - lo) * 0.18 && b.y < lo + (hi - lo) * 0.18) { const v = (a.z - b.z) / (duree / N); if (v > 0) { num += v; den++; } } } }
      vitesse = den ? num / den : 0;
    }
    return { nom, duree, boucle: !!d.boucle, images: I, vitesse };
  }
}

/** Au plus quatre os par sommet, du plus lourd au plus léger, somme 1. */
export function trie(l) { const q = l.filter((x) => x[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 4), s = q.reduce((a, x) => a + x[1], 0) || 1; return q.map(([i, w]) => [i, w / s]); }
/** Réunit les sommets confondus. */
export function soude(pos, tri, pas = 1e-5) { const m = new Map(), P = [], de = pos.map((p) => { const c = `${Math.round(p.x / pas)},${Math.round(p.y / pas)},${Math.round(p.z / pas)}`; if (!m.has(c)) { m.set(c, P.length); P.push(p); } return m.get(c); }); return { pos: P, tri: tri.map((t) => t.map((v) => de[v])).filter(([a, b, c]) => a !== b && b !== c && a !== c) }; }
