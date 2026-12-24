// Atelier de sculpture : modeler un personnage avec des volumes qui se fondent, puis en tirer un maillage
// léger, peint, accroché à des os. Marche dans Node (fabrication) comme dans la page (lecture seule en général).
//
// ───────────────────────── Mode d'emploi ─────────────────────────
// Repère du jeu : mètres, y vers le haut, le personnage regarde +z, sa gauche est du côté +x. Angles en DEGRÉS.
//
// 1. VOLUMES. Un volume est un « champ » : il sait dire à quelle distance on est de sa surface (négatif dedans).
//      boule(c, r)                     ellipsoide(c, [rx,ry,rz], rot?)       capsule(a, b, ra, rb)  (cône arrondi)
//      boite(c, [dx,dy,dz], arrondi, rot?)  (demi-tailles)                   cylindre(a, b, ra, rb, arrondi)
//      tore(c, R, r, {axe, aplat})     tube(points, rayons, {aplat, haut, vrille, ferme, pas})
//      plan(normale, h)  (plein sous le plan)   plaque(points2D, epaisseur, arrondi)   revolution(profil, arrondi)
//      champ(fonction, {boite, pente})
//    Mélanges : union(...v)   fondre(k, ...v)   creuser(k, base, ...outils)   garder(k, ...v)   miroir(v, k)
//      k = largeur du fondu en mètres. Un volume peut avoir le sien : boule(c, r).fondu(0.01).
//    Retouches, à la chaîne : .bouge(x,y,z) .tourne(rx,ry,rz, pivot?) .echelle(s, pivot?) .etire(sx,sy,sz, pivot?)
//      .gonfle(e) .coque(e) .deplace(fn, amplitude, pente) .deforme(fn, facteur, boite) .plus(v,k) .moins(v,k) .et(v,k)
//      .reflet() .teinte(couleur) .fondu(k). Sans pivot, on tourne et on agrandit SUR PLACE (centre du volume).
// 2. HABITS ET CHEVEUX sont aussi des volumes : habit(corps, {region, epaisseur, ...}), meche(points, {large, crane, ...}).
// 3. PIÈCE. fabriquer({...}) enchaîne tout dans le bon ordre : maillage → traits de couleur → parties cachées
//    retirées → simplification → normales → symétrie → poids d'os → occlusion → peinture.
// 4. PERSONNAGE. creerPersonnage(os, [pièces]) rend la même chose que buildRig (rig.js).
//    serialiser(pièce) / lire(octets) : forme compacte. compresser / decompresser : la même en plus petit.
//
//   const corps = fondre(0.04,
//     ellipsoide([0, 1.2, 0], [0.17, 0.2, 0.11]),
//     miroir(capsule([0.17, 1.33, 0], [0.42, 1.12, 0], 0.055, 0.042)).fondu(0.06));
//   const ref = fabriquer({ nom: 'ref', champ: corps, maille: 0.01, triangles: 4000, poids: { os: OS } });   // corps entier : poids
//   const tunique = habit(corps, { region: garder(0, plan([0, 1, 0], 1.38), plan([0, -1, 0], -0.8)), epaisseur: 0.012,
//     plis: plisTombants({ haut: 1.05, bas: 0.8, nombre: 11, force: 0.006 }), ourlet: { large: 0.02, epais: 0.005 } });
//   const pieces = [
//     fabriquer({ nom: 'corps', champ: corps, maille: 0.008, triangles: 3000, symetrie: true, caches: [tunique],
//       ao: union(corps, tunique), poids: { de: ref }, nomZone: 'peau', couleur: ({ y, ao }) => mele(PEAU, ROSE, (1 - ao) * 0.5) }),
//     fabriquer({ nom: 'tunique', champ: tunique, maille: 0.008, triangles: 2500, caches: [corps], ao: union(corps, tunique),
//       poids: { de: ref }, couleur: ROUGE, zones: [{ nom: 'galon', champ: plan([0, 1, 0], 0.83), couleur: CREME }] }),
//   ];
//   const perso = creerPersonnage(OS, pieces, { outline: 0.014 });   scene.add(perso.group);
//
// Conseils
// - Un détail plus fin que 2 mailles disparaît ou se déchire : maille fine pour la tête (0,003), grosse pour le corps (0,008).
// - Deux volumes fondus qui se superposent gonflent d'un quart du fondu : c'est normal, amincir ou réduire .fondu(k).
// - Modeler les bras écartés du corps (45°) : fondu, habits et poids d'os restent propres aux aisselles.
// - Traits nets (lèvres, iris, galon) : « zones », le maillage est recoupé le long du trait. Dégradés (joues) : la fonction couleur.
// - Région d'habit en plusieurs morceaux : les faire se chevaucher largement, sinon un ourlet apparaît à leur jonction.
// - Une pièce coupée (tête, main) se coupe dans le VOLUME, avec garder(0, corps, plan(...)), sous un habit ; pas avec « boite ».
// - ao : le volume de tout ce qui entoure la pièce ; plus il est simple, plus c'est rapide.
// - Poids : les prendre toujours sur UN corps de référence entier (poids: { de: ref }), jamais sur un morceau. Jupe : lisse: 0.025.
// - Couches toujours portées ensemble : caches. Équipement qu'on change : masques: { tunique } puis porter(piece, ['tunique']).
// - Plus de triangles au visage ou aux coudes : importance: pres([[0, 1.5, 0.1]], 0.12, 4). Lisse et plat : ne rien mettre.
// - Trait noir : contour: false (yeux, sourcils), un nombre de 0 à 1, ou une fonction pour l'effacer autour de la bouche.
// - Symétrie : symetrie: true va deux fois plus vite, mais seulement si volumes ET zones sont symétriques (pas les plis au hasard).
// - Un sillon (bouche, ride, couture) : tube POSÉ sur la peau et effilé aux deux bouts, sinon il finit en trou (voir demo/sculpt.js).
// - Poser un bouton ou un œil juste sur la peau : poser(corps, [x, y, z], hauteur) rend le point de surface le plus proche.
// - Changer la couleur des cheveux ou de la peau sans refabriquer : recolorer(piece, 'cheveux', ancienne, nouvelle).
// - Regarder controler(pièce) : douteuses doit être 0 ; retournes, rester proche de 0 (creux très serrés).
import * as THREE from 'three';
import { characterMaterial, outlineMaterial } from './materials.js';

const { min, max, abs, sqrt, hypot, floor, ceil, sin, cos, PI, round } = Math;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Passage doux de 0 à 1 quand x va de a à b (marche aussi avec a > b). */
export const doux = (x, a, b) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const INFINI = [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity];

// ───────────────────────── 1. Volumes ─────────────────────────

let DC = 0;   // distance au centre de la boule, rendue par le dernier appel à elague()
const _g = [0, 0, 0], _w = [0, 0, 0];

/** Base de tous les volumes. Chaque volume connaît d(x,y,z), sa boîte, et une version allégée pour une petite boule. */
class Champ {
  constructor() { this.k = undefined; this.tint = null; }
  /** Version équivalente dans la boule (centre, R), débarrassée de ce qui n'y joue aucun rôle. Pose DC. */
  elague(x, y, z) { DC = this.d(x, y, z); return this; }
  /** De combien la distance peut varier dans une boule de rayon R. */
  varie(R) { return R; }
  boite() { return INFINI; }
  couleurEn(x, y, z, defaut) { return this.tint || defaut; }

  /** Largeur de fondu de ce volume quand on l'ajoute à un autre (à poser avant de le donner à union, fondre…). */
  fondu(k) { this.k = k; return this; }
  /** Couleur portée par le volume ; la peinture la retrouve dans s.teinte. */
  teinte(c) { this.tint = versRgb(c); return this; }
  bouge(x, y, z) { return place(this, [1, 0, 0, 0, 1, 0, 0, 0, 1], 1, [x, y, z]); }
  /** Tourne (degrés, ordre XYZ comme three.js) autour de pivot, ou sur place. */
  tourne(rx, ry, rz, pivot = centreDe(this)) {
    const m = rotation(rx, ry, rz), p = mul3(m, pivot);
    return place(this, m, 1, [pivot[0] - p[0], pivot[1] - p[1], pivot[2] - p[2]]);
  }
  echelle(s, pivot = centreDe(this)) { return place(this, [1, 0, 0, 0, 1, 0, 0, 0, 1], s, pivot.map((c) => c * (1 - s))); }
  etire(sx, sy, sz, pivot = centreDe(this)) { return new Etire(this, [sx, sy, sz], pivot).garde(this); }
  /** Épaissit (e > 0) ou amincit (e < 0). */
  gonfle(e) { return new Deplace(this, null, e, 0).garde(this); }
  /** Ne garde qu'une paroi d'épaisseur e à cheval sur la surface. */
  coque(e) { return new Coque(this, e).garde(this); }
  /** Pousse la surface de fn(x,y,z) mètres vers l'extérieur. amplitude : valeur maximale ; pente : de combien fn change par mètre. */
  deplace(fn, amplitude = 0.02, pente = 1) { return new Deplace(this, fn, amplitude, pente).garde(this); }
  /** Déforme l'espace : fn(x,y,z,sortie) écrit où aller lire le volume d'origine. facteur : étirement maximal. */
  deforme(fn, facteur = 1.5, boite = null) { return new Deforme(this, fn, facteur, boite).garde(this); }
  reflet() { return new Reflet(this).garde(this); }
  plus(v, k = 0) { return fondre(k, this, v); }
  moins(v, k = 0) { return creuser(k, this, v); }
  et(v, k = 0) { return garder(k, this, v); }
  garde(v) { this.k = v.k; this.tint = v.tint; return this; }   // hérite du fondu et de la couleur
}

/** Accepte un volume ou une simple fonction (x,y,z) → distance signée. */
const versChamp = (f) => (f && f.elague ? f : typeof f === 'function' ? new Fonction(f) : erreur('volume attendu'));
const erreur = (m) => { throw new Error(`sculpt : ${m}`); };
const fini = (b) => b.every(Number.isFinite);
function centreDe(v) { const b = v.boite(); return fini(b) ? [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2] : [0, 0, 0]; }
const autour = (c, r) => [c[0] - r[0], c[1] - r[1], c[2] - r[2], c[0] + r[0], c[1] + r[1], c[2] + r[2]];
const boiteUnion = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), min(a[2], b[2]), max(a[3], b[3]), max(a[4], b[4]), max(a[5], b[5])];
const boiteCommune = (a, b) => [max(a[0], b[0]), max(a[1], b[1]), max(a[2], b[2]), min(a[3], b[3]), min(a[4], b[4]), min(a[5], b[5])];
const elargie = (b, e) => [b[0] - e, b[1] - e, b[2] - e, b[3] + e, b[4] + e, b[5] + e];
const mul3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const mulM = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
const unite = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Matrice de rotation (degrés), même convention que THREE.Euler 'XYZ'. */
function rotation(rx, ry, rz) {
  const [a, b, c] = [rx, ry, rz].map((v) => (v * PI) / 180), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  return [cb * cc, -cb * sc, sb, ca * sc + sa * cc * sb, ca * cc - sa * sc * sb, -sa * cb, sa * sc - ca * cc * sb, sa * cc + ca * sc * sb, ca * cb];
}

/** Distance exacte à une ellipse centrée (demi-axes a et b). */
function dEllipse(u, v, a, b) {
  if (abs(a - b) < 1e-6) return sqrt(u * u + v * v) - a;
  u = max(abs(u), 1e-7); v = max(abs(v), 1e-7);
  const a2 = a * a, b2 = b * b, au = a * u, bv = b * v;
  let t = max(au - a2, bv - b2);
  for (let i = 0; i < 8; i++) {
    const ia = 1 / (t + a2), ib = 1 / (t + b2), p = au * ia, q = bv * ib, F = p * p + q * q - 1;
    if (F < 1e-4) break;
    t += F / (2 * (p * p * ia + q * q * ib));
  }
  const p = u / (t + a2), q = v / (t + b2);
  return t * sqrt(p * p + q * q);
}

class Boule extends Champ {
  constructor(c, r) { super(); [this.x, this.y, this.z] = c; this.r = r; }
  d(x, y, z) { x -= this.x; y -= this.y; z -= this.z; return sqrt(x * x + y * y + z * z) - this.r; }
  boite() { return autour([this.x, this.y, this.z], [this.r, this.r, this.r]); }
}
export const boule = (c, r) => new Boule(c, r);

class Ellipsoide extends Champ {
  constructor(c, r) { super(); [this.x, this.y, this.z] = c; [this.a, this.b, this.c] = r.map((v) => max(v, 1e-5)); }
  d(x, y, z) {
    const { a, b, c } = this;
    x = max(abs(x - this.x), 1e-7); y = max(abs(y - this.y), 1e-7); z = max(abs(z - this.z), 1e-7);
    const a2 = a * a, b2 = b * b, c2 = c * c, ax = a * x, by = b * y, cz = c * z;
    let t = max(ax - a2, by - b2, cz - c2);
    for (let i = 0; i < 8; i++) {   // Newton, toujours du même côté : converge en 3 ou 4 tours
      const ia = 1 / (t + a2), ib = 1 / (t + b2), ic = 1 / (t + c2), p = ax * ia, q = by * ib, r = cz * ic;
      const p2 = p * p, q2 = q * q, r2 = r * r, F = p2 + q2 + r2 - 1;
      if (F < 1e-4) break;
      t += F / (2 * (p2 * ia + q2 * ib + r2 * ic));
    }
    const p = x / (t + a2), q = y / (t + b2), r = z / (t + c2);
    return t * sqrt(p * p + q * q + r * r);
  }
  boite() { return autour([this.x, this.y, this.z], [this.a, this.b, this.c]); }
}
export const ellipsoide = (c, r, rot) => (rot ? new Ellipsoide(c, r).tourne(...rot, c) : new Ellipsoide(c, r));

class Capsule extends Champ {
  constructor(a, b, ra, rb) {
    super();
    [this.ax, this.ay, this.az] = a; [this.bx, this.by, this.bz] = b; this.ra = ra; this.rb = rb;
    this.ux = b[0] - a[0]; this.uy = b[1] - a[1]; this.uz = b[2] - a[2];
    this.l2 = this.ux ** 2 + this.uy ** 2 + this.uz ** 2; this.rr = ra - rb; this.a2 = this.l2 - this.rr ** 2;
  }
  d(x, y, z) {
    const { ux, uy, uz, l2, rr, a2 } = this;
    const px = x - this.ax, py = y - this.ay, pz = z - this.az;
    if (a2 <= 0) {   // une boule contient l'autre
      const qx = x - this.bx, qy = y - this.by, qz = z - this.bz;
      return rr > 0 ? sqrt(px * px + py * py + pz * pz) - this.ra : sqrt(qx * qx + qy * qy + qz * qz) - this.rb;
    }
    const h = px * ux + py * uy + pz * uz, w = h - l2, il2 = 1 / l2;
    const ex = px * l2 - ux * h, ey = py * l2 - uy * h, ez = pz * l2 - uz * h;
    const x2 = ex * ex + ey * ey + ez * ez, y2 = h * h * l2, z2 = w * w * l2, k = (rr < 0 ? -1 : 1) * rr * rr * x2;
    if ((w < 0 ? -1 : 1) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - this.rb;
    if ((h < 0 ? -1 : 1) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - this.ra;
    return (sqrt(x2 * a2 * il2) + h * rr) * il2 - this.ra;
  }
  boite() { const { ra, rb } = this; return boiteUnion(autour([this.ax, this.ay, this.az], [ra, ra, ra]), autour([this.bx, this.by, this.bz], [rb, rb, rb])); }
}
export const capsule = (a, b, ra, rb = ra) => new Capsule(a, b, ra, rb);

class Boite extends Champ {
  constructor(c, h, r) { super(); [this.x, this.y, this.z] = c; this.r = min(r, ...h); [this.a, this.b, this.c] = h.map((v) => v - this.r); }
  d(x, y, z) {
    const p = abs(x - this.x) - this.a, q = abs(y - this.y) - this.b, r = abs(z - this.z) - this.c;
    const m = max(p, q, r);
    if (m <= 0) return m - this.r;
    const u = max(p, 0), v = max(q, 0), w = max(r, 0);
    return sqrt(u * u + v * v + w * w) - this.r;
  }
  boite() { const { r } = this; return autour([this.x, this.y, this.z], [this.a + r, this.b + r, this.c + r]); }
}
export const boite = (c, demi, arrondi = 0, rot) => (rot ? new Boite(c, demi, arrondi).tourne(...rot, c) : new Boite(c, demi, arrondi));

class Cylindre extends Champ {   // cône tronqué à bords arrondis
  constructor(a, b, ra, rb, r) {
    super();
    const u = unite([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.r = min(r, ra * 0.95, rb * 0.95, l * 0.49); this.u = u; this.l = l - 2 * this.r;
    this.a = a.map((v, i) => v + u[i] * this.r); this.ra = ra - this.r; this.rb = rb - this.r; this.bx = boiteUnion(autour(a, [ra, ra, ra]), autour(b, [rb, rb, rb]));
  }
  d(x, y, z) {
    const { u, a, ra, rb, l } = this;
    x -= a[0]; y -= a[1]; z -= a[2];
    const h = x * u[0] + y * u[1] + z * u[2], q = sqrt(max(x * x + y * y + z * z - h * h, 0));
    const cax = max(0, q - (h < l / 2 ? ra : rb)), cay = abs(h - l / 2) - l / 2, dr = rb - ra;
    const f = borne(((q - ra) * dr + h * l) / (dr * dr + l * l), 0, 1), cbx = q - ra - f * dr, cby = h - f * l;
    return (cbx < 0 && cay < 0 ? -1 : 1) * sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - this.r;
  }
  boite() { return this.bx; }
}
export const cylindre = (a, b, ra, rb = ra, arrondi = 0) => new Cylindre(a, b, ra, rb, arrondi);

class Tore extends Champ {   // anneau autour de l'axe y ; ep : demi-hauteur de la section
  constructor(R, r, ep) { super(); this.R = R; this.r = r; this.ep = ep; }
  d(x, y, z) { return dEllipse(sqrt(x * x + z * z) - this.R, y, this.r, this.ep); }
  boite() { const s = this.R + this.r; return [-s, -this.ep, -s, s, this.ep, s]; }
}
/** Anneau de centre c. axe : 'x', 'y', 'z' ou vecteur. aplat : hauteur de la section divisée par sa largeur. */
export function tore(c, R, r, { axe = 'y', aplat = 1 } = {}) {
  const u = unite(Array.isArray(axe) ? axe : [axe === 'x' ? 1 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0]);
  const s = unite(croix(abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u)), t = croix(s, u);   // repère direct (s, u, t)
  return place(new Tore(R, r, r * aplat), [s[0], u[0], t[0], s[1], u[1], t[1], s[2], u[2], t[2]], 1, c);
}

class Plan extends Champ {
  constructor(n, h) { super(); [this.x, this.y, this.z] = unite(n); this.h = h; }
  d(x, y, z) { return x * this.x + y * this.y + z * this.z - this.h; }
}
/** Demi-espace plein du côté opposé à la normale : plan([0,1,0], 1.2) = tout ce qui est sous y = 1,2. */
export const plan = (normale, h = 0) => new Plan(normale, h);

class Fonction extends Champ {
  constructor(f, { boite = INFINI, pente = 1 } = {}) { super(); this.d = f; this.bx = boite; this.p = pente; }
  varie(R) { return R * this.p; }
  boite() { return this.bx; }
}
/** Champ libre : fonction (x,y,z) → distance signée approchée. pente : variation maximale par mètre (1 = vraie distance). */
export const champ = (fn, options) => new Fonction(fn, options);

/** Distance signée à un polygone fermé, points à plat [x0,y0,x1,y1…]. */
function dPolygone(P, x, y) {
  const n = P.length;
  let d = Infinity, s = 1;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ex = P[j] - P[i], ey = P[j + 1] - P[i + 1], wx = x - P[i], wy = y - P[i + 1];
    const t = borne((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), bx = wx - ex * t, by = wy - ey * t;
    d = min(d, bx * bx + by * by);
    const a = y >= P[i + 1], b = y < P[j + 1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * sqrt(d);
}
class Plaque extends Champ {
  constructor(p, h, r) { super(); this.P = Float64Array.from(p.flat()); this.r = min(r, h); this.h = h - this.r; this.p = p; }
  d(x, y, z) {
    const a = dPolygone(this.P, x, y) + this.r, b = abs(z) - this.h;
    return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - this.r;
  }
  boite() { const X = this.p.map((q) => q[0]), Y = this.p.map((q) => q[1]), h = this.h + this.r; return [min(...X), min(...Y), -h, max(...X), max(...Y), h]; }
}
/** Dessin 2D (x, y) épaissi autour de z = 0 : boucle, plaque, emblème. */
export const plaque = (points, epaisseur, arrondi = 0) => new Plaque(points, epaisseur / 2, arrondi);
class Revolution extends Champ {
  constructor(p, r) { super(); this.P = Float64Array.from(p.flat()); this.r = r; this.p = p; }
  d(x, y, z) { return dPolygone(this.P, sqrt(x * x + z * z), y) - this.r; }
  boite() { const R = max(...this.p.map((q) => q[0])) + this.r, Y = this.p.map((q) => q[1]); return [-R, min(...Y) - this.r, -R, R, max(...Y) + this.r, R]; }
}
/** Profil fermé [rayon, y] tourné autour de l'axe y, puis épaissi de arrondi : casque, bouton, umbo. */
export const revolution = (profil, arrondi = 0) => new Revolution(profil, arrondi);

/** Courbe lisse passant par des points (2D ou 3D, ou nombres simples) : rend n points par intervalle. */
export function courbe(points, n = 6, ferme = false) {
  const simple = typeof points[0] === 'number', P = simple ? points.map((v) => [v]) : points;
  const N = P.length, out = [], pt = (i) => (ferme ? P[((i % N) + N) % N] : i < 0 ? P[0].map((v, k) => 2 * v - P[1][k]) : i >= N ? P[N - 1].map((v, k) => 2 * v - P[N - 2][k]) : P[i]);
  const tours = ferme ? N : N - 1;
  for (let i = 0; i < tours; i++) {
    const [a, b, c, d] = [pt(i - 1), pt(i), pt(i + 1), pt(i + 2)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  if (!ferme) out.push([...P[N - 1]]);
  return simple ? out.map((v) => v[0]) : out;
}

/** Nombre de points par intervalle pour que la ligne brisée ne tourne jamais de plus de 9° d'un coup. */
function finesseCourbe(points, ferme = false) {
  for (const n of [5, 8, 12, 18]) {
    const C = courbe(points, n, ferme), N = C.length;
    let pire = 1;
    for (let i = ferme ? 0 : 1; i < (ferme ? N : N - 1); i++) { const a = C[(i + N - 1) % N], b = C[i], c = C[(i + 1) % N]; pire = min(pire, scal(unite([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), unite([c[0] - b[0], c[1] - b[1], c[2] - b[2]]))); }
    if (pire > 0.9877 || n === 18) return n;
  }
}
/** Tube le long d'une ligne brisée fine : centre, largeur, épaisseur et repère à chaque point. */
class Tube extends Champ {
  constructor(o, seg) {
    super();
    this.o = o; this.seg = seg;   // o : données partagées ; seg : numéros des segments à regarder
    this.L = o.L;
  }
  d(x, y, z) {
    const { P, B, N, W, E, R, fin } = this.o, S = this.seg;
    let best = Infinity;
    for (let s = 0; s < S.length; s++) {
      const i = S[s], j = this.o.suiv(i), a = i * 3, b = j * 3;
      const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az;
      let ox = x - ax, oy = y - ay, oz = z - az;
      const t = borne((ox * ux + oy * uy + oz * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1), q = 1 - t;
      ox -= ux * t; oy -= uy * t; oz -= uz * t;
      const r2 = ox * ox + oy * oy + oz * oz, lim = best + R[i];
      if (lim <= 0 || r2 >= lim * lim) continue;
      const u = ox * (B[a] * q + B[b] * t) + oy * (B[a + 1] * q + B[b + 1] * t) + oz * (B[a + 2] * q + B[b + 2] * t);
      let e;
      if ((t === 0 && i === 0 && fin > 0) || (t === 1 && j === fin)) e = dEllipse(u, sqrt(max(r2 - u * u, 0)), W[i] * q + W[j] * t, E[i] * q + E[j] * t);   // bout arrondi
      else {   // ramené dans le plan de la section : pas de bosses dans les virages
        const v = ox * (N[a] * q + N[b] * t) + oy * (N[a + 1] * q + N[b + 1] * t) + oz * (N[a + 2] * q + N[b + 2] * t), k = sqrt(r2 / (u * u + v * v || 1));
        e = dEllipse(u * k, v * k, W[i] * q + W[j] * t, E[i] * q + E[j] * t);
      }
      if (e < best) best = e;
    }
    return best;
  }
  elague(x, y, z, R) {
    const dc = this.d(x, y, z), lim = dc + R + R * this.L, { P, R: rm } = this.o, garde = [];
    for (const i of this.seg) {
      const a = i * 3, b = this.o.suiv(i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const ox = x - P[a], oy = y - P[a + 1], oz = z - P[a + 2], t = borne((ox * ux + oy * uy + oz * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1);
      if (hypot(ox - ux * t, oy - uy * t, oz - uz * t) - rm[i] <= lim) garde.push(i);
    }
    DC = dc;
    return garde.length === this.seg.length ? this : new Tube(this.o, garde).garde(this);
  }
  varie(R) { return R * this.L; }
  boite() {
    let b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const { P, W, E, n } = this.o;
    for (let i = 0; i < n; i++) { const r = max(W[i], E[i]); b = boiteUnion(b, autour([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [r, r, r])); }
    return b;
  }
}
/**
 * Tube le long d'une courbe passant par points.
 * rayons : un nombre ou un par point (demi-largeur). aplat : épaisseur / largeur (nombre ou un par point).
 * haut : direction de l'épaisseur — vecteur, volume (sa normale) ou fonction (x,y,z) → vecteur. vrille : degrés au bout
 * (ou un par point). ferme : boucle. pas : points par intervalle (réglé tout seul).
 */
export function tube(points, rayons, { aplat = 1, haut = null, vrille = 0, ferme = false, pas = finesseCourbe(points, ferme) } = {}) {
  const N = points.length, liste = (v, f) => (Array.isArray(v) ? v : points.map(f || (() => v)));
  if (N < 2) erreur('tube : il faut au moins 2 points');
  const C = courbe(points, pas, ferme), n = C.length;
  const W = courbe(liste(rayons), pas, ferme).map((v) => max(v, 2e-4)), A = courbe(liste(aplat), pas, ferme);
  const V = courbe(Array.isArray(vrille) ? vrille : points.map((_, i) => (vrille * i) / (N - 1)), pas, ferme);
  return tubeBrut(C, W, W.map((w, i) => max(w * A[i], 1e-4)), haut, V, ferme);
}
function tubeBrut(C, W, E, haut, V, ferme) {
  const n = C.length, suiv = ferme ? (i) => (i + 1) % n : (i) => i + 1;
  const P = new Float64Array(n * 3), B = new Float64Array(n * 3), Nn = new Float64Array(n * 3), T = new Float64Array(n * 3), R = new Float64Array(n);
  const versHaut = haut && haut.elague ? (x, y, z) => { gradient(haut, x, y, z, 0.002, _g); return [_g[0], _g[1], _g[2]]; }
    : typeof haut === 'function' ? haut : haut ? () => haut : null;
  let prec = null, L = 1;
  for (let i = 0; i < n; i++) {
    const a = C[ferme ? (i + n - 1) % n : max(i - 1, 0)], b = C[ferme ? (i + 1) % n : min(i + 1, n - 1)], t = unite([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let h = versHaut ? versHaut(...C[i]) : prec || (abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
    const c = scal(h, t);
    h = h.map((v, k) => v - c * t[k]);
    if (hypot(...h) < 1e-3) h = prec || unite(croix(t, abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]));
    h = unite(h); prec = h;
    const l = croix(t, h), ang = ((V ? V[i] : 0) * PI) / 180, ca = cos(ang), sa = sin(ang);
    P.set(C[i], i * 3); T.set(t, i * 3);
    B.set(l.map((v, k) => v * ca + h[k] * sa), i * 3); Nn.set(h.map((v, k) => v * ca - l[k] * sa), i * 3);
  }
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const j = suiv(i), l = hypot(C[j][0] - C[i][0], C[j][1] - C[i][1], C[j][2] - C[i][2]) || 1e-6;
    R[i] = max(W[i], W[j], E[i], E[j]);
    L = max(L, min(hypot(1, max(abs(W[j] - W[i]), abs(E[j] - E[i])) / l), 2));
  }
  return new Tube({ P, B, N: Nn, T, W, E, R, n, L, suiv, ferme, fin: ferme ? -1 : n - 1 }, Array.from({ length: ferme ? n : n - 1 }, (_, i) => i));
}

// ── Mélanges ──

class Union extends Champ {
  constructor(c, ks) { super(); this.c = c; this.ks = ks; }
  d(x, y, z) {
    const { c, ks } = this;
    let a = c[0].d(x, y, z);
    for (let i = 1; i < c.length; i++) {
      const b = c[i].d(x, y, z), k = ks[i], h = k - abs(a - b);
      a = h > 0 ? min(a, b) - (h * h) / (4 * k) : min(a, b);
    }
    return a;
  }
  elague(x, y, z, R) {
    const c = [], ks = [];
    let a = Infinity, va = 0;
    for (let i = 0; i < this.c.length; i++) {
      const e = this.c[i].elague(x, y, z, R), b = DC, k = this.ks[i], v = e.varie(R);
      if (c.length && b - a > k + v + va) continue;                       // ce volume est trop loin pour jouer ici
      if (c.length && a - b > k + v + va) { c.length = ks.length = 0; }   // celui-ci cache tous les précédents
      if (!c.length) { a = b; va = v; } else { const h = k - abs(a - b); a = h > 0 ? min(a, b) - (h * h) / (4 * k) : min(a, b); va = max(va, v); }
      c.push(e); ks.push(k);
    }
    DC = a;
    return c.length === 1 && !this.tint ? c[0] : new Union(c, ks).garde(this);
  }
  varie(R) { let m = 0; for (const c of this.c) m = max(m, c.varie(R)); return m; }
  boite() { return this.c.map((c, i) => elargie(c.boite(), this.ks[i] / 4)).reduce(boiteUnion); }
  couleurEn(x, y, z, defaut) {
    defaut = this.tint || defaut;
    let a = this.c[0].d(x, y, z), col = this.c[0].couleurEn(x, y, z, defaut);
    for (let i = 1; i < this.c.length; i++) {
      const b = this.c[i].d(x, y, z), k = this.ks[i], cb = this.c[i].couleurEn(x, y, z, defaut), h = k - abs(a - b);
      if (h > 0) { if (cb !== col) col = cb && col ? mele(col, cb, 0.5 + (a - b) / (2 * k)) : b < a ? cb : col; a = min(a, b) - (h * h) / (4 * k); } else if (b < a) { a = b; col = cb; }
    }
    return col;
  }
}
class Commun extends Champ {   // intersection, et soustraction quand un volume est inversé
  constructor(c, ks) { super(); this.c = c; this.ks = ks; }
  d(x, y, z) {
    const { c, ks } = this;
    let a = c[0].d(x, y, z);
    for (let i = 1; i < c.length; i++) {
      const b = c[i].d(x, y, z), k = ks[i], h = k - abs(a - b);
      a = h > 0 ? max(a, b) + (h * h) / (4 * k) : max(a, b);
    }
    return a;
  }
  elague(x, y, z, R) {
    const c = [], ks = [];
    let a = 0, va = 0;
    for (let i = 0; i < this.c.length; i++) {
      const e = this.c[i].elague(x, y, z, R), b = DC, k = this.ks[i], v = e.varie(R);
      if (c.length && a - b > k + v + va) continue;
      if (c.length && b - a > k + v + va) { c.length = ks.length = 0; }
      if (!c.length) { a = b; va = v; } else { const h = k - abs(a - b); a = h > 0 ? max(a, b) + (h * h) / (4 * k) : max(a, b); va = max(va, v); }
      c.push(e); ks.push(k);
    }
    DC = a;
    return c.length === 1 ? c[0] : new Commun(c, ks).garde(this);
  }
  varie(R) { let m = 0; for (const c of this.c) m = max(m, c.varie(R)); return m; }
  boite() { return this.c.map((c) => c.boite()).reduce(boiteCommune); }
  couleurEn(x, y, z, defaut) {   // la couleur vient du premier volume, sauf au fond d'un creux teinté
    let col = this.c[0].couleurEn(x, y, z, this.tint || defaut), a = this.c[0].d(x, y, z);
    for (let i = 1; i < this.c.length; i++) {
      const b = this.c[i].d(x, y, z), cb = this.c[i].couleurEn(x, y, z, null);
      if (cb) { const k = max(this.ks[i], 1e-4), t = borne(0.5 + (b - a) / (2 * k), 0, 1); col = col ? mele(col, cb, t) : t > 0.5 ? cb : col; }
      a = max(a, b);
    }
    return col;
  }
}
class Inverse extends Champ {
  constructor(c) { super(); this.c = c; this.tint = c.tint; }
  d(x, y, z) { return -this.c.d(x, y, z); }
  elague(x, y, z, R) { const e = this.c.elague(x, y, z, R); DC = -DC; return e === this.c ? this : new Inverse(e).garde(this); }
  varie(R) { return this.c.varie(R); }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(x, y, z, defaut); }
}
const plat = (v) => v.flat().filter(Boolean).map(versChamp);
/** Réunit des volumes. Arêtes franches, sauf pour ceux qui ont leur propre .fondu(k). */
export const union = (...v) => fondre(0, ...v);
/** Réunit en fondant sur une largeur k (chaque volume peut avoir la sienne avec .fondu). */
export function fondre(k, ...v) { const c = plat(v); if (!c.length) erreur('fondre : aucun volume'); return c.length === 1 ? c[0] : new Union(c, c.map((o) => o.k ?? k)); }
/** Retire des volumes d'une base ; k : adoucissement du bord (chaque outil peut avoir le sien). */
export function creuser(k, base, ...outils) {
  const c = plat(outils);
  base = versChamp(base);
  return new Commun([base, ...c.map((o) => new Inverse(o))], [0, ...c.map((o) => o.k ?? k)]).garde(base);
}
/** Ne garde que la partie commune ; k : adoucissement du bord. */
export function garder(k, ...v) { const c = plat(v); return new Commun(c, c.map((o, i) => (i ? o.k ?? k : 0))).garde(c[0]); }
/** Le volume et son image de l'autre côté (gauche/droite) ; k : fondu entre les deux s'ils se touchent. */
export function miroir(v, k = 0) { v = versChamp(v); const u = new Union([v, new Reflet(v).garde(v)], [0, k]); u.k = v.k; return u; }

// ── Retouches ──

class Reflet extends Champ {
  constructor(c) { super(); this.c = c; }
  d(x, y, z) { return this.c.d(-x, y, z); }
  elague(x, y, z, R) { const e = this.c.elague(-x, y, z, R); return e === this.c ? this : new Reflet(e).garde(this); }
  varie(R) { return this.c.varie(R); }
  boite() { const b = this.c.boite(); return [-b[3], b[1], b[2], -b[0], b[4], b[5]]; }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(-x, y, z, this.tint || defaut); }
}
class Place extends Champ {   // rotation m, échelle s, déplacement t (m : passage du volume vers le monde)
  constructor(c, m, s, t) { super(); this.c = c; this.m = m; this.s = s; this.t = t; [this.m0, this.m1, this.m2, this.m3, this.m4, this.m5, this.m6, this.m7, this.m8] = m; [this.tx, this.ty, this.tz] = t; this.is = 1 / s; }
  d(x, y, z) {
    x = (x - this.tx) * this.is; y = (y - this.ty) * this.is; z = (z - this.tz) * this.is;
    return this.c.d(this.m0 * x + this.m3 * y + this.m6 * z, this.m1 * x + this.m4 * y + this.m7 * z, this.m2 * x + this.m5 * y + this.m8 * z) * this.s;
  }
  local(x, y, z) {
    x = (x - this.tx) * this.is; y = (y - this.ty) * this.is; z = (z - this.tz) * this.is;
    return [this.m0 * x + this.m3 * y + this.m6 * z, this.m1 * x + this.m4 * y + this.m7 * z, this.m2 * x + this.m5 * y + this.m8 * z];
  }
  elague(x, y, z, R) {
    const [a, b, c] = this.local(x, y, z), e = this.c.elague(a, b, c, R * this.is);
    DC *= this.s;
    return e === this.c ? this : new Place(e, this.m, this.s, this.t).garde(this);
  }
  varie(R) { return this.c.varie(R * this.is) * this.s; }
  boite() {
    const b = this.c.boite();
    if (!fini(b)) return INFINI;
    const c = mul3(this.m, [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]), h = mul3(this.m.map(abs), [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2]);
    return autour(c.map((v, i) => v * this.s + this.t[i]), h.map((v) => v * this.s));
  }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(...this.local(x, y, z), this.tint || defaut); }
}
/** Place un volume ; deux placements à la suite n'en font qu'un. */
function place(v, m, s, t) {
  if (v instanceof Place) { const q = mul3(m, v.t); return new Place(v.c, mulM(m, v.m), s * v.s, [q[0] * s + t[0], q[1] * s + t[1], q[2] * s + t[2]]).garde(v); }
  return new Place(v, m, s, t).garde(v);
}
class Etire extends Champ {
  constructor(c, s, p) { super(); this.c = c; this.s = s; this.p = p; this.m = min(...s.map(abs)); }
  local(x, y, z) { const { s, p } = this; return [(x - p[0]) / s[0] + p[0], (y - p[1]) / s[1] + p[1], (z - p[2]) / s[2] + p[2]]; }
  d(x, y, z) { const { s, p } = this; return this.c.d((x - p[0]) / s[0] + p[0], (y - p[1]) / s[1] + p[1], (z - p[2]) / s[2] + p[2]) * this.m; }
  elague(x, y, z, R) {
    const e = this.c.elague(...this.local(x, y, z), R / this.m);
    DC *= this.m;
    return e === this.c ? this : new Etire(e, this.s, this.p).garde(this);
  }
  varie(R) { return this.c.varie(R / this.m) * this.m; }
  boite() { const b = this.c.boite(), { s, p } = this; return b.map((v, i) => (v - p[i % 3]) * s[i % 3] + p[i % 3]); }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(...this.local(x, y, z), this.tint || defaut); }
}
class Deplace extends Champ {
  constructor(c, f, amp, pente) { super(); this.c = c; this.f = f; this.amp = amp; this.pente = pente; }
  d(x, y, z) { return this.c.d(x, y, z) - (this.f ? this.f(x, y, z) : this.amp); }
  elague(x, y, z, R) {
    const e = this.c.elague(x, y, z, R);
    DC -= this.f ? this.f(x, y, z) : this.amp;
    return e === this.c ? this : new Deplace(e, this.f, this.amp, this.pente).garde(this);
  }
  varie(R) { return this.c.varie(R) + (this.f ? min(this.pente * R, 2 * abs(this.amp)) : 0); }
  boite() { return elargie(this.c.boite(), this.f ? abs(this.amp) : this.amp); }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(x, y, z, this.tint || defaut); }
}
class Coque extends Champ {
  constructor(c, e) { super(); this.c = c; this.e = e; }
  d(x, y, z) { return abs(this.c.d(x, y, z)) - this.e / 2; }
  elague(x, y, z, R) { const e = this.c.elague(x, y, z, R); DC = abs(DC) - this.e / 2; return e === this.c ? this : new Coque(e, this.e).garde(this); }
  varie(R) { return this.c.varie(R); }
  boite() { return elargie(this.c.boite(), this.e / 2); }
  couleurEn(x, y, z, defaut) { return this.c.couleurEn(x, y, z, this.tint || defaut); }
}
class Deforme extends Champ {
  constructor(c, f, facteur, bx) { super(); this.c = c; this.f = f; this.k2 = facteur; this.bx = bx; this.o = [0, 0, 0]; }
  d(x, y, z) { const o = this.o; this.f(x, y, z, o); return this.c.d(o[0], o[1], o[2]) / this.k2; }
  elague(x, y, z, R) {
    const o = this.o; this.f(x, y, z, o);
    const e = this.c.elague(o[0], o[1], o[2], R * this.k2);
    DC /= this.k2;
    return e === this.c ? this : new Deforme(e, this.f, this.k2, this.bx).garde(this);
  }
  varie(R) { return this.c.varie(R * this.k2) / this.k2; }
  boite() { return this.bx || elargie(this.c.boite(), 0.05); }
  couleurEn(x, y, z, defaut) { const o = [0, 0, 0]; this.f(x, y, z, o); return this.c.couleurEn(o[0], o[1], o[2], this.tint || defaut); }
}

/** Pente du champ en un point (donc la direction « vers l'extérieur »), écrite dans out. Rend la distance moyenne. */
export function gradient(c, x, y, z, h, out) {
  const a = c.d(x + h, y - h, z - h), b = c.d(x - h, y - h, z + h), e = c.d(x - h, y + h, z - h), f = c.d(x + h, y + h, z + h), q = 1 / (4 * h);
  out[0] = (a - b - e + f) * q; out[1] = (e + f - a - b) * q; out[2] = (b + f - a - e) * q;
  return (a + b + e + f) / 4;
}
/** Accès rapide à un volume lu en beaucoup de points : une version allégée par case de t mètres (valable marge autour). */
function parCases(c, t = 0.04, marge = 0.004) {
  const M = new Map();
  return (x, y, z) => {
    const i = floor(x / t), j = floor(y / t), k = floor(z / t), n = i + 4096 * (j + 4096 * k);
    let e = M.get(n);
    if (!e) M.set(n, (e = c.elague((i + 0.5) * t, (j + 0.5) * t, (k + 0.5) * t, t * 0.8661 + marge)));
    return e;
  };
}
/** Pose un point à une hauteur donnée au-dessus d'un volume (utile pour coller une mèche, une boucle, une cicatrice). */
export function poser(c, p, hauteur = 0) {
  let [x, y, z] = p;
  for (let i = 0; i < 6; i++) {
    gradient(c, x, y, z, 0.001, _w);
    const n2 = scal(_w, _w) || 1, e = (hauteur - c.d(x, y, z)) / n2;
    x += _w[0] * e; y += _w[1] * e; z += _w[2] * e;
    if (abs(e) < 1e-5) break;
  }
  return [x, y, z];
}

// ───────────────────────── 2. Habits ─────────────────────────

class Habit extends Champ {
  constructor(corps, region, forme, o) { super(); this.corps = corps; this.region = region; this.forme = forme; this.o = o; }
  /** Distance à la face extérieure du tissu ; b : distance au bord de la région (négative dedans). */
  dehors(x, y, z, b) {
    const { ep, epF, evase, plis, ourlet, fondu } = this.o;
    let e = epF ? epF(x, y, z) : ep, plus = 0;
    if (evase) e += evase[2] * borne((y - evase[0]) / (evase[1] - evase[0]), 0, 1) ** 1.5;
    if (plis) plus += plis(x, y, z);
    if (ourlet && b > -ourlet.large) plus += ourlet.epais * doux(b, -ourlet.large, -ourlet.large * 0.72);
    let a = this.corps.d(x, y, z) - max(e + plus, 0.002);
    if (this.forme) { const f = this.forme.d(x, y, z) - plus, h = fondu - abs(a - f); a = h > 0 ? min(a, f) - (h * h) / (4 * fondu) : min(a, f); }
    return a;
  }
  /** Vide sous le tissu (négatif = creusé). Il traverse le corps : ses parois cachées partent avec caches: [corps]. */
  vide(a, b) { return max(a + this.o.paroi, -b - this.o.creux); }
  d(x, y, z) {
    const { bord, creux, paroi } = this.o, b = this.region.d(x, y, z), a = this.dehors(x, y, z, b);
    const p = a + bord, q = b + bord;
    let r = p > 0 && q > 0 ? sqrt(p * p + q * q) - bord : max(p, q) - bord;
    if (creux) { const c = -this.vide(a, b), k = paroi * 0.4, h = k - abs(r - c); r = h > 0 ? max(r, c) + (h * h) / (4 * k) : max(r, c); }
    return r;
  }
  elague(x, y, z, R) {
    const c = this.corps.elague(x, y, z, R), r = this.region.elague(x, y, z, R), f = this.forme && this.forme.elague(x, y, z, R);
    const e = c === this.corps && r === this.region && f === this.forme ? this : new Habit(c, r, f, this.o).garde(this);
    DC = e.d(x, y, z);
    return e;
  }
  varie(R) { return max(this.corps.varie(R) + R * this.o.pente, this.forme ? this.forme.varie(R) + R * this.o.pente : 0, this.region.varie(R)); }
  boite() {
    const { epMax } = this.o;
    let b = elargie(this.corps.boite(), epMax);
    if (this.forme) b = boiteUnion(b, elargie(this.forme.boite(), 0.02));
    return boiteCommune(b, this.region.boite());
  }
  /** Bande de largeur l le long des ourlets : pour une zone de couleur (galon, liseré). */
  lisiere(l) { return champ((x, y, z) => -this.region.d(x, y, z) - l); }
  /** Volume où le corps est sûrement caché sous l'habit, en s'arrêtant marge mètres avant les bords. */
  couvre(marge) { return new Couvre(this, marge); }
}
class Couvre extends Champ {
  constructor(h, marge) { super(); this.h = h; this.marge = marge; }
  d(x, y, z) {
    const { h, marge } = this, b = h.region.d(x, y, z), a = h.dehors(x, y, z, b), r = max(a + min(h.o.ep * 0.3, 0.003), b + marge);
    return h.o.creux ? max(r, -max(h.vide(a, b), -h.corps.d(x, y, z) - 0.004)) : r;   // la peau visible par-dessous reste ; l'intérieur du corps est caché
  }
  elague(x, y, z, R) { const e = new Couvre(this.h.elague(x, y, z, R), this.marge); DC = e.d(x, y, z); return e; }
  varie(R) { return this.h.varie(R); }
}
/**
 * Vêtement qui épouse un corps (ou un corps déjà habillé : union(corps, tunique)). C'est un volume PLEIN, plus grand que le
 * corps partout : le corps ne peut pas passer au travers.
 *   region    volume ou fonction : l'habit existe où c'est négatif (les bords de la région sont les ourlets)
 *   epaisseur nombre, ou fonction (x,y,z) → mètres
 *   forme     volumes ajoutés, fondus au corps épaissi : jupe évasée, manche bouffante, pan (fondu : largeur du fondu)
 *   evase     [yHaut, yBas, ajout] : s'écarte peu à peu du corps entre les deux hauteurs
 *   plis      fonction (x,y,z) → mètres, voir plisTombants et plisAnneaux
 *   ourlet    { large, epais } : bourrelet le long des bords
 *   bord      rayon de l'arrondi du bord
 *   (galon le long des ourlets : zones: [{ nom, champ: tunique.lisiere(0.02), couleur }])
 *   creux     profondeur évidée sous le bord (jupe, grande manche) ; paroi : épaisseur visible du tissu (≥ 2 mailles)
 */
export function habit(corps, { region, epaisseur = 0.012, forme = null, fondu = 0.03, evase = null, plis = null, ourlet = null, bord, creux = 0, paroi = 0.014, pente = 0.4 } = {}) {
  if (!region) erreur('habit : il manque la région');
  const f = typeof epaisseur === 'function', ep = f ? 0.012 : epaisseur;
  return new Habit(versChamp(corps), versChamp(region), forme && versChamp(forme), {
    ep, epF: f ? epaisseur : null, fondu, evase, plis, ourlet, creux, paroi, pente, bord: bord ?? max(ep * 0.45, 0.003),
    epMax: (f ? 0.05 : epaisseur) + (evase ? max(evase[2], 0) : 0) + (plis ? 0.03 : 0) + (ourlet ? ourlet.epais : 0),
  });
}
/** Plis verticaux qui se creusent de haut en bas, irréguliers, autour de l'axe (cx, cz). */
export function plisTombants({ haut, bas, nombre = 10, force = 0.006, centre = [0, 0], desordre = 0.5 }) {
  return (x, y, z) => {
    const t = doux(y, haut, bas);
    if (t <= 0) return 0;
    const a = Math.atan2(x - centre[0], z - centre[1]), p = nombre * a + desordre * (sin(a * 2 + 1.3) * 1.6 + sin(a * 3 - 0.6) * 1.1);
    const c = 0.5 + 0.5 * cos(p + (haut - y) * 2 * desordre);
    return force * t * (c * c * (0.75 + 0.25 * sin(a * 5 + 2)) * 2 - 0.75);
  };
}
/** Bourrelets en anneaux le long d'un segment a→b (manche tassée, botte froissée) : pas = distance entre deux plis ; rayon : portée autour de l'axe. */
export function plisAnneaux({ a, b, pas = 0.03, force = 0.005, biais = 0.6, rayon = 0.1 }) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...u), n = unite(u), s = unite(croix(n, abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])), r = croix(s, n);
  return (x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2];
    const h = x * n[0] + y * n[1] + z * n[2];
    const q = sqrt(max(x * x + y * y + z * z - h * h, 0));
    if (h < -pas || h > l + pas || q > rayon) return 0;
    const g = Math.atan2(x * s[0] + y * s[1] + z * s[2], x * r[0] + y * r[1] + z * r[2]);
    const c = 0.5 + 0.5 * cos((2 * PI * h) / pas + biais * (sin(g) * 1.8 + sin(2 * g + h * 40)));
    return force * (c * 1.7 - 0.7) * doux(q, rayon, rayon * 0.75) * doux(h, -pas, pas * 0.6) * doux(h, l + pas, l - pas * 0.6);
  };
}

// ───────────────────────── 3. Cheveux et barbe ─────────────────────────

/**
 * Mèche épaisse et effilée, plate contre le crâne. points : de la racine à la pointe.
 *   large   demi-largeur au plus large (ou une valeur par point) ; epais : demi-épaisseur (défaut : 0,45 × large)
 *   crane   volume du crâne : l'épaisseur suit sa normale. Sans crâne, donner haut (vecteur ou fonction).
 *   colle   hauteur au-dessus du crâne : nombre, ou une par point (null = point laissé libre)
 *   pointe  largeur au bout, en part de large (0 = pointe) ; racine : largeur à la racine ; vrille : degrés au bout
 * C'est un volume : fondre(0.008, calotte, ...meches) fait une masse. Pour un maillage direct : mailleMeche.
 */
export function meche(points, { large = 0.02, epais = null, crane = null, haut = null, colle = null, pointe = 0.04, racine = 0.7, vrille = 0, pas = finesseCourbe(points) } = {}) {
  const N = points.length;
  let C = courbe(points, pas);
  const n = C.length, u = (i) => i / (n - 1);
  if (crane && colle !== null) {
    const h = Array.isArray(colle) ? colle : points.map(() => colle);
    C = C.map((p, i) => {
      const t = u(i) * (N - 1), j = min(floor(t), N - 2), f = t - j, a = h[j], b = h[j + 1];
      if (a === null && b === null) return p;
      const force = a === null ? f : b === null ? 1 - f : 1, q = poser(crane, p, a === null ? b : b === null ? a : a + (b - a) * f), k = doux(force, 0, 1);
      return p.map((v, m) => v + (q[m] - v) * k);
    });
  }
  const profil = (t) => (racine + (1 - racine) * doux(t, 0, 0.35)) * (pointe + (1 - pointe) * max(1 - max(0, (t - 0.3) / 0.7) ** 2.1, 0) ** 0.85);
  const serie = (v, f) => (Array.isArray(v) ? courbe(v, pas).map((w) => max(w, 2e-4)) : C.map((_, i) => max(f(u(i)), 2e-4)));
  const W = serie(large, (t) => large * profil(t)), E = epais === null ? W.map((w) => w * 0.45) : serie(epais, (t) => epais * profil(t));
  return tubeBrut(C, W, E, crane || haut, C.map((_, i) => vrille * u(i)), false);
}
/** Maillage direct d'une mèche ou d'un tube : très peu de triangles, bien rangés dans le sens de la courbe. */
export function mailleMeche(t, { cotes = 6, anneaux = 8 } = {}) {
  if (!(t instanceof Tube)) erreur('mailleMeche attend un tube ou une mèche');
  const { P, B, N, T, W, E, n, ferme } = t.o, pos = [], nor = [], tri = [], M = ferme ? anneaux : anneaux + 1;
  for (let r = 0; r < M; r++) {
    const f = (r / anneaux) * (ferme ? n : n - 1), i = min(floor(f), n - 1), j = ferme ? (i + 1) % n : min(i + 1, n - 1), q = f - i, l = (A, k) => A[i * 3 + k] * (1 - q) + A[j * 3 + k] * q;
    const w = W[i] * (1 - q) + W[j] * q, e = E[i] * (1 - q) + E[j] * q;
    for (let c = 0; c < cotes; c++) {
      const a = (c / cotes) * 2 * PI, ca = cos(a), sa = sin(a);
      for (let k = 0; k < 3; k++) { pos.push(l(P, k) + l(B, k) * ca * w + l(N, k) * sa * e); nor.push(l(B, k) * ca * e + l(N, k) * sa * w); }
    }
  }
  const id = (r, c) => (r % M) * cotes + (c % cotes);
  for (let r = 0; r < anneaux; r++) for (let c = 0; c < cotes; c++) { const a = id(r, c), b = id(r, c + 1), d = id(r + 1, c), e = id(r + 1, c + 1); tri.push(a, d, b, b, d, e); }
  if (!ferme) {
    for (const [r, i, s] of [[0, 0, -1], [anneaux, n - 1, 1]]) {
      const o = pos.length / 3;
      for (let k = 0; k < 3; k++) { pos.push(P[i * 3 + k] + s * T[i * 3 + k] * E[i] * 0.8); nor.push(s * T[i * 3 + k]); }
      for (let c = 0; c < cotes; c++) { if (s < 0) tri.push(id(r, c), id(r, c + 1), o); else tri.push(id(r, c + 1), id(r, c), o); }
    }
  }
  return normaliser({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), tri: Uint32Array.from(tri), zone: new Uint8Array(tri.length / 3) });
}
function normaliser(m) {
  const n = m.nor;
  for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return m;
}

// ───────────────────────── 4. Maillage ─────────────────────────
// Un maillage de travail : { pos, nor, tri, zone } — sommets soudés, zone = numéro de couleur de chaque triangle.

// Coins d'une case : x + 2y + 4z. Arêtes : 4 selon x, 4 selon y, 4 selon z.
const ARETES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
const FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];
const numArete = (a, b) => { for (let e = 0; e < 12; e++) if ((ARETES[e * 2] === a && ARETES[e * 2 + 1] === b) || (ARETES[e * 2] === b && ARETES[e * 2 + 1] === a)) return e; return -1; };
const FACES_A = FACES.map((f) => f.map((k, i) => numArete(k, f[(i + 1) % 4])));   // les 4 arêtes de chaque face
/**
 * Tables des nappes : pour une disposition des signes (0 à 255), à quelle nappe de surface appartient chaque arête (deux
 * nappes = deux sommets). Une face où les coins pleins et vides alternent est ambiguë : par défaut les coins pleins y restent
 * séparés ; la variante (masque de faces) sépare les coins vides. Numéro d'une ligne : disposition, ou variante ajoutée au besoin.
 */
const NAPPES = { table: [], nb: [], variantes: new Map() };
function nappes(cfg, masque = 0) {
  const cle = cfg + 256 * masque, deja = masque ? NAPPES.variantes.get(cle) : cfg;
  if (deja !== undefined && NAPPES.nb[deja] !== undefined) return deja;
  const n = masque ? max(256, NAPPES.nb.length) : cfg, p = Array.from({ length: 12 }, (_, i) => i), tete = (i) => { while (p[i] !== i) i = p[i]; return i; }, dedans = (k) => (cfg >> k) & 1;
  FACES.forEach((f, q) => {
    const e = FACES_A[q].map((a, i) => (dedans(f[i]) !== dedans(f[(i + 1) % 4]) ? a : -1)), croise = e.filter((v) => v >= 0);
    if (croise.length === 2) p[tete(croise[0])] = tete(croise[1]);
    else if (croise.length === 4) for (let i = 0; i < 4; i++) if (dedans(f[i]) !== ((masque >> q) & 1)) p[tete(e[i])] = tete(e[(i + 3) % 4]);
  });
  const vus = [];
  for (let e = 0; e < 12; e++) {
    const t = tete(e), croise = dedans(ARETES[e * 2]) !== dedans(ARETES[e * 2 + 1]);
    if (croise && !vus.includes(t)) vus.push(t);
    NAPPES.table[n * 12 + e] = croise ? vus.indexOf(t) : 255;
  }
  NAPPES.nb[n] = vus.length;
  if (masque) NAPPES.variantes.set(cle, n);
  return n;
}
/** Face ambiguë dont les 4 arêtes sont dans la même nappe : si le voisin est pareil, les deux nappes se toucheraient. */
const pincee = (cfg, q) => { const e = FACES_A[q], t = NAPPES.table, n = nappes(cfg) * 12, a = t[n + e[0]]; return a !== 255 && t[n + e[1]] === a && t[n + e[2]] === a && t[n + e[3]] === a; };

/**
 * Transforme un volume en maillage fermé.
 *   maille   taille des cases en mètres (corps 0,008 ; tête 0,004 ; paupières, lèvres 0,0025)
 *   lisse    passes d'égalisation des triangles   aretes : true pour garder des arêtes franches (armure, boucle, lame)
 *   boite    [x0,y0,z0,x1,y1,z1] pour n'en mailler qu'une partie (bords ouverts)   demi : seulement le côté x ≥ 0
 */
export function mailler(volume, { maille = 0.008, lisse = 1, aretes = false, boite = null, demi = false, miettes = true } = {}) {
  volume = versChamp(volume);
  let b = boite || volume.boite();
  if (!fini(b)) erreur('mailler : volume sans limites, donner « boite » ou le garder dans un volume fini');
  for (let essai = 0; ; essai++) {
    const m = maillerDans(volume, b, maille, lisse, aretes, demi, miettes);
    if (!m.deborde || boite || essai === 3) return m;
    b = elargie(b, 0.03 * (essai + 1));   // la surface touche la boîte (plis, déplacement) : on l'agrandit
  }
}
function maillerDans(volume, bx, h, lisse, aretes, demi, miettes) {
  for (let c = 0; c < 256; c++) nappes(c);
  const { table, nb } = NAPPES;
  const i0 = demi ? -3 : floor(bx[0] / h) - 2, j0 = floor(bx[1] / h) - 2, k0 = floor(bx[2] / h) - 2;
  // blocs de 4 × 4 × 4 cases ; un nœud de la grille tombe toujours sur x = 0 (maillages symétriques)
  const nbx = ceil((ceil(bx[3] / h) + 2 - i0) / 4), nby = ceil((ceil(bx[4] / h) + 2 - j0) / 4), nbz = ceil((ceil(bx[5] / h) + 2 - k0) / 4);
  const nx = nbx * 4 + 1, ny = nby * 4 + 1, nz = nbz * 4 + 1, sy = nx, sz = nx * ny;
  if (nbx <= 0 || nby <= 0 || nbz <= 0) erreur('mailler : volume vide');
  if (nx * ny * nz > 1.2e8) erreur(`mailler : grille trop grande (${nx}×${ny}×${nz}), prendre une maille plus grosse`);
  const D = new Float32Array(nx * ny * nz);                        // 0 = pas encore calculé
  const num = new Int32Array(nbx * nby * nbz), feuilles = [];      // blocs traversés par la surface
  const calcule = (bi, bj, bk, champ) => {
    num[bi + nbx * (bj + nby * bk)] = feuilles.length + 1;
    feuilles.push({ bi, bj, bk, c: champ });
    for (let k = bk * 4; k <= bk * 4 + 4; k++) for (let j = bj * 4; j <= bj * 4 + 4; j++) {
      const l = j * sy + k * sz, y = (j + j0) * h, z = (k + k0) * h;
      for (let i = bi * 4; i <= bi * 4 + 4; i++) if (D[l + i] === 0) D[l + i] = champ.d((i + i0) * h, y, z) || 1e-12;
    }
  };
  const boule4 = (bi, bj, bk, t) => [(bi * 4 + t * 2 + i0) * h, (bj * 4 + t * 2 + j0) * h, (bk * 4 + t * 2 + k0) * h, t * 2 * h * 1.7321];
  const explore = (bi, bj, bk, t, champ) => {   // t : côté du cube en blocs (puissance de 2)
    if (bi >= nbx || bj >= nby || bk >= nbz) return;
    const [x, y, z, R] = boule4(bi, bj, bk, t), c = champ.elague(x, y, z, R + h * 1.5);
    if (abs(DC) > c.varie(R) + h * 0.01) return;
    if (t === 1) { calcule(bi, bj, bk, c); return; }
    const u = t / 2;
    for (let q = 0; q < 8; q++) explore(bi + (q & 1) * u, bj + ((q >> 1) & 1) * u, bk + (q >> 2) * u, u, c);
  };
  let cote = 1;
  while (cote < max(nbx, nby, nbz)) cote *= 2;
  explore(0, 0, 0, cote, volume);
  // Filet de sécurité : si la surface sort d'un bloc par une face, le voisin est forcément traversé lui aussi.
  let deborde = false;
  for (let f = 0; f < feuilles.length; f++) {
    const { bi, bj, bk } = feuilles[f], o = bi * 4 + bj * 4 * sy + bk * 4 * sz;
    for (const [di, dj, dk, a, p, q] of [[-1, 0, 0, 0, sy, sz], [1, 0, 0, 4, sy, sz], [0, -1, 0, 0, 1, sz], [0, 1, 0, 4 * sy, 1, sz], [0, 0, -1, 0, 1, sy], [0, 0, 1, 4 * sz, 1, sy]]) {
      const vi = bi + di, vj = bj + dj, vk = bk + dk, dans = vi >= 0 && vj >= 0 && vk >= 0 && vi < nbx && vj < nby && vk < nbz;
      if (dans && num[vi + nbx * (vj + nby * vk)]) continue;
      const s = D[o + a] < 0;
      let change = false;
      for (let u = 0; u < 5 && !change; u++) for (let v = 0; v < 5; v++) if (D[o + a + u * p + v * q] < 0 !== s) { change = true; break; }
      if (!change) continue;
      if (!dans) { if (!(demi && di < 0)) deborde = true; continue; }
      const [x, y, z, R] = boule4(vi, vj, vk, 1);
      calcule(vi, vj, vk, volume.elague(x, y, z, R + h * 1.5));
    }
  }
  if (deborde && !demi) return { deborde };
  // Disposition des signes de chaque case, puis variante là où deux nappes voisines se pinceraient
  const CV = new Int32Array(D.length), CF = new Uint16Array(D.length), pos = [], bloc = [], fixe = [], dv = new Float64Array(8), nap = new Float64Array(16);
  const cases = (f) => { for (let q = 0; q < feuilles.length; q++) { const { bi, bj, bk, c } = feuilles[q]; for (let k = bk * 4; k < bk * 4 + 4; k++) for (let j = bj * 4; j < bj * 4 + 4; j++) for (let i = bi * 4; i < bi * 4 + 4; i++) f(i + j * sy + k * sz, i, j, k, c, q); } };
  cases((n) => { let cfg = 0; for (let e = 0; e < 8; e++) if (D[n + (e & 1) + ((e >> 1) & 1) * sy + (e >> 2) * sz] < 0) cfg |= 1 << e; CF[n] = cfg; });
  const masques = new Map(), pas = [1, sy, sz];
  cases((n) => {
    if (CF[n] === 0 || CF[n] === 255) return;
    for (let a = 0; a < 3; a++) if (pincee(CF[n], a * 2 + 1) && pincee(CF[n + pas[a]], a * 2)) { masques.set(n, (masques.get(n) || 0) | (2 << (a * 2))); masques.set(n + pas[a], (masques.get(n + pas[a]) || 0) | (1 << (a * 2))); }
  });
  for (const [n, q] of masques) CF[n] = nappes(CF[n], q);
  // Un sommet par nappe de surface dans chaque case traversée
  cases((n, i, j, k, c, f) => {
    const v = CF[n] * 12, nn = nb[CF[n]];
    if (!nn) return;
    CV[n] = pos.length / 3 + 1;
    for (let e = 0; e < 8; e++) dv[e] = D[n + (e & 1) + ((e >> 1) & 1) * sy + (e >> 2) * sz];
    nap.fill(0);
    for (let e = 0; e < 12; e++) {
      const w = table[v + e];
      if (w === 255) continue;
      const a = ARETES[e * 2], g = ARETES[e * 2 + 1], t = dv[a] / (dv[a] - dv[g]), o = w * 4;
      nap[o] += (a & 1) + (e < 4 ? t : 0); nap[o + 1] += ((a >> 1) & 1) + (e >= 4 && e < 8 ? t : 0); nap[o + 2] += (a >> 2) + (e >= 8 ? t : 0); nap[o + 3]++;
    }
    for (let w = 0; w < nn; w++) {
      const q = 1 / nap[w * 4 + 3], p = [(i + i0 + nap[w * 4] * q) * h, (j + j0 + nap[w * 4 + 1] * q) * h, (k + k0 + nap[w * 4 + 2] * q) * h];
      fixe.push(aretes && nn === 1 ? sommetNet(c, p, dv, i + i0, j + j0, k + k0, h) : 0);
      pos.push(p[0], p[1], p[2]); bloc.push(f);
    }
  });
  // Un carré par arête de grille traversée
  const quads = [], sommet = (n, e) => CV[n] - 1 + table[CF[n] * 12 + e];
  cases((n, i, j, k) => {
    if (!CV[n]) return;
    const s = D[n] < 0, carre = (a, b, c, d) => (s ? quads.push(a, b, c, d) : quads.push(d, c, b, a));
    if (j && k && s !== D[n + 1] < 0) carre(sommet(n - sy - sz, 3), sommet(n - sz, 2), sommet(n, 0), sommet(n - sy, 1));
    if (i && k && s !== D[n + sy] < 0) carre(sommet(n - 1 - sz, 7), sommet(n - 1, 5), sommet(n, 4), sommet(n - sz, 6));
    if (i && j && s !== D[n + sz] < 0) carre(sommet(n - 1 - sy, 11), sommet(n - sy, 10), sommet(n, 8), sommet(n - 1, 9));
  });
  const nv = bloc.length, P = Float64Array.from(pos), nor = new Float32Array(nv * 3);
  const colle = () => {   // ramène chaque sommet sur la surface exacte et lit sa normale
    for (let v = 0; v < nv; v++) {
      const c = feuilles[bloc[v]].c, a = v * 3;
      if (!fixe[v]) {
        gradient(c, P[a], P[a + 1], P[a + 2], h * 0.1, _g);
        const g2 = max(scal(_g, _g), 0.05);
        for (let t = 0; t < 2; t++) { const e = borne(c.d(P[a], P[a + 1], P[a + 2]) / g2, -h, h); P[a] -= _g[0] * e; P[a + 1] -= _g[1] * e; P[a + 2] -= _g[2] * e; }
      }
      gradient(c, P[a], P[a + 1], P[a + 2], h * 0.25, _g);
      const l = hypot(_g[0], _g[1], _g[2]) || 1;
      nor[a] = _g[0] / l; nor[a + 1] = _g[1] / l; nor[a + 2] = _g[2] / l;
    }
  };
  for (let t = 0; t < lisse; t++) {
    const S = new Float64Array(nv * 3), C = new Uint16Array(nv);
    for (let q = 0; q < quads.length; q += 4) for (let e = 0; e < 4; e++) {
      const a = quads[q + e], b2 = quads[q + ((e + 1) & 3)];
      for (let c = 0; c < 3; c++) { S[a * 3 + c] += P[b2 * 3 + c]; S[b2 * 3 + c] += P[a * 3 + c]; }
      C[a]++; C[b2]++;
    }
    for (let v = 0; v < nv; v++) if (C[v] >= 6 && !fixe[v]) for (let c = 0; c < 3; c++) P[v * 3 + c] = 0.35 * P[v * 3 + c] + (0.65 * S[v * 3 + c]) / C[v];
  }
  colle();
  // Chaque carré est coupé selon sa plus petite diagonale
  const tri = new Uint32Array((quads.length / 4) * 6);
  const d2 = (a, b2) => (P[a * 3] - P[b2 * 3]) ** 2 + (P[a * 3 + 1] - P[b2 * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b2 * 3 + 2]) ** 2;
  // près d'une arête franche : accord du pire des triangles avec les normales, pour ne pas couper du côté qui en retourne un
  const accord = (...tr) => {
    let pire = 1;
    for (const [i, j, k] of tr) {
      const e = [0, 1, 2].map((x) => P[j * 3 + x] - P[i * 3 + x]), f = [0, 1, 2].map((x) => P[k * 3 + x] - P[i * 3 + x]), n = croix(e, f), l = hypot(...n) || 1;
      pire = min(pire, scal(n, [0, 1, 2].map((x) => nor[i * 3 + x] + nor[j * 3 + x] + nor[k * 3 + x])) / l);
    }
    return pire;
  };
  let t = 0;
  for (let q = 0; q < quads.length; q += 4) {
    const a = quads[q], b2 = quads[q + 1], c = quads[q + 2], d = quads[q + 3];
    const franc = aretes && (fixe[a] || fixe[b2] || fixe[c] || fixe[d]), u1 = franc ? accord([a, b2, c], [a, c, d]) : 0, u2 = franc ? accord([b2, c, d], [b2, d, a]) : 0;
    const l = franc && min(u1, u2) < 0 ? u1 - u2 : aretes && (fixe[a] || fixe[b2] || fixe[c] || fixe[d]) ? (fixe[a] && fixe[c]) - (fixe[b2] && fixe[d]) || d2(b2, d) - d2(a, c) : d2(b2, d) - d2(a, c);
    if (l >= 0) { tri[t++] = a; tri[t++] = b2; tri[t++] = c; tri[t++] = a; tri[t++] = c; tri[t++] = d; } else { tri[t++] = b2; tri[t++] = c; tri[t++] = d; tri[t++] = b2; tri[t++] = d; tri[t++] = a; }
  }
  let m = { pos: Float32Array.from(P), nor, tri, zone: new Uint8Array(tri.length / 3), deborde: deborde && !demi };
  if (miettes) m = sansMiettes(m, h * 4);
  if (demi) m = couper(m, plan([-1, 0, 0], 0));
  return m;
}
/** Place un sommet au croisement des plans tangents (arête ou coin) ; rend 1 si l'arête est franche. */
function sommetNet(c, p, dv, i, j, k, h) {
  const pts = [];
  for (let e = 0; e < 12; e++) {
    const a = ARETES[e * 2], b = ARETES[e * 2 + 1];
    if (dv[a] < 0 === dv[b] < 0) continue;
    let t = dv[a] / (dv[a] - dv[b]);
    const o = [(i + (a & 1)) * h, (j + ((a >> 1) & 1)) * h, (k + (a >> 2)) * h], ax = e < 4 ? 0 : e < 8 ? 1 : 2, base = o[ax];
    let lo = 0, hi = 1;
    for (let r = 0; r < 16; r++) {   // recherche le passage exact sur l'arête
      o[ax] = base + t * h; const v = c.d(o[0], o[1], o[2]);
      if (abs(v) < h * 5e-5) break;
      if (v < 0 === dv[a] < 0) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    gradient(c, o[0], o[1], o[2], h * 0.004, _g);
    const l = hypot(..._g) || 1;
    pts.push([o, [_g[0] / l, _g[1] / l, _g[2] / l]]);
  }
  let pire = 1;
  for (const a of pts) for (const b of pts) pire = min(pire, scal(a[1], b[1]));
  if (pire > 0.8) return 0;   // moins de 37° : surface lisse
  const m = [0, 0, 0], A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0];
  for (const [o] of pts) for (let q = 0; q < 3; q++) m[q] += o[q] / pts.length;
  const ajoute = (o, n) => {
    const d = scal(n, [o[0] - m[0], o[1] - m[1], o[2] - m[2]]);
    A[0] += n[0] * n[0]; A[1] += n[0] * n[1]; A[2] += n[0] * n[2]; A[3] += n[1] * n[1]; A[4] += n[1] * n[2]; A[5] += n[2] * n[2];
    for (let q = 0; q < 3; q++) B[q] += n[q] * d;
  };
  for (const [o, n] of pts) ajoute(o, n);
  let o = m;   // on cherche le point du croisement le plus proche de o, dans la case (ou à peine dehors)
  for (let essai = 0; essai < 8; essai++) {
    const { val, vec } = propres(A), lim = max(...val) * 0.06, e = [o[0] - m[0], o[1] - m[1], o[2] - m[2]];
    const r = [B[0] - A[0] * e[0] - A[1] * e[1] - A[2] * e[2], B[1] - A[1] * e[0] - A[3] * e[1] - A[4] * e[2], B[2] - A[2] * e[0] - A[4] * e[1] - A[5] * e[2]], x = [...o];
    for (let q = 0; q < 3; q++) if (val[q] > lim) { const w = scal(vec[q], r) / val[q]; for (let k2 = 0; k2 < 3; k2++) x[k2] += vec[q][k2] * w; }
    const d = c.d(...x);
    if (abs(d) > h * 0.003) {   // il manque un plan (coin que la grille n'a pas vu) : on l'ajoute
      gradient(c, x[0], x[1], x[2], h * 0.004, _g);
      const l = hypot(..._g) || 1, n = [_g[0] / l, _g[1] / l, _g[2] / l];
      ajoute(x.map((v, q) => v - n[q] * d), n);
      continue;
    }
    const y = x.map((v, q) => borne(v, ([i, j, k][q] - 0.3) * h, ([i, j, k][q] + 1.3) * h));
    if (hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < h * 0.02) { p[0] = x[0]; p[1] = x[1]; p[2] = x[2]; return 1; }
    o = y;
  }
  return 0;
}
/** Valeurs et vecteurs propres d'une matrice 3×3 symétrique [xx,xy,xz,yy,yz,zz] (Jacobi). */
function propres(A) {
  const a = [[A[0], A[1], A[2]], [A[1], A[3], A[4]], [A[2], A[4], A[5]]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let t = 0; t < 12; t++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (abs(a[p][q]) < 1e-12) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), s0 = (th < 0 ? -1 : 1) / (abs(th) + sqrt(th * th + 1)), c = 1 / sqrt(s0 * s0 + 1), s = s0 * c;
      for (let i = 0; i < 3; i++) { const x = a[i][p], y = a[i][q]; a[i][p] = c * x - s * y; a[i][q] = s * x + c * y; }
      for (let i = 0; i < 3; i++) { const x = a[p][i], y = a[q][i]; a[p][i] = c * x - s * y; a[q][i] = s * x + c * y; }
      for (let i = 0; i < 3; i++) { const x = v[p][i], y = v[q][i]; v[p][i] = c * x - s * y; v[q][i] = s * x + c * y; }
    }
  }
  return { val: [a[0][0], a[1][1], a[2][2]], vec: v };
}

/** Ne garde que les triangles dont garde[t] est vrai, et range les sommets restants. */
export function filtrer(m, garde) {
  const nv = m.pos.length / 3, nouv = new Int32Array(nv).fill(-1), tri = [], reste = [], ancien = [];
  for (let t = 0; t < m.tri.length / 3; t++) {
    if (!garde[t]) continue;
    reste.push(t);
    for (let c = 0; c < 3; c++) { const v = m.tri[t * 3 + c]; if (nouv[v] < 0) { nouv[v] = ancien.length; ancien.push(v); } tri.push(nouv[v]); }
  }
  const extrait = (A, n) => { const o = new A.constructor(ancien.length * n); for (let i = 0; i < ancien.length; i++) for (let c = 0; c < n; c++) o[i * n + c] = A[ancien[i] * n + c]; return o; };
  const r = { ...m, tri: Uint32Array.from(tri) };
  const parFace = (A) => Uint8Array.from(reste, (t) => A[t]);
  if (m.masques) { r.masques = {}; for (const n in m.masques) r.masques[n] = parFace(m.masques[n]); }
  for (const [n, k] of [['pos', 3], ['nor', 3], ['lis', 3], ['col', 3], ['si', 4], ['sw', 4]]) if (m[n]) r[n] = extrait(m[n], k);
  r.zone = m.col ? extrait(m.zone, 1) : parFace(m.zone);   // pièce peinte : zone par sommet ; maillage de travail : par triangle
  return r;
}
/** Retire les îlots minuscules (bout de mèche plus fin que la grille…). */
function sansMiettes(m, taille) {
  const nv = m.pos.length / 3, p = new Int32Array(nv).map((_, i) => i), tete = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let t = 0; t < m.tri.length; t += 3) { const a = tete(m.tri[t]); p[tete(m.tri[t + 1])] = a; p[tete(m.tri[t + 2])] = a; }
  const B = new Map();
  for (let v = 0; v < nv; v++) {
    const r = tete(v), x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
    let b = B.get(r);
    if (!b) B.set(r, (b = [x, y, z, x, y, z]));
    b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z);
  }
  if (B.size === 1) return m;
  const petit = new Set();
  for (const [r, b] of B) if (max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < taille) petit.add(r);
  if (!petit.size || petit.size === B.size) return m;
  return filtrer(m, Array.from({ length: m.tri.length / 3 }, (_, t) => !petit.has(tete(m.tri[t * 3]))));
}

/** Recoupe les triangles le long de la ligne f = 0 et rend, par triangle, 1 s'il est du côté négatif. */
function decouper(m, f) {
  f = versChamp(f);
  const nv = m.pos.length / 3, F = new Float64Array(nv), P = Array.from(m.pos), N = Array.from(m.nor);
  for (let v = 0; v < nv; v++) F[v] = f.d(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  // passage exact sur une arête a→b (f n'est pas forcément linéaire)
  const passage = (a, b) => {
    let lo = 0, hi = 1, fa = F[a], fb = F[b], t = fa / (fa - fb);
    for (let i = 0; i < 4; i++) {
      const v = f.d(P[a * 3] + (P[b * 3] - P[a * 3]) * t, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t);
      if (abs(v) < 1e-6) break;
      if (v < 0 === fa < 0) { lo = t; fa = v; } else { hi = t; fb = v; }
      t = lo + ((hi - lo) * fa) / (fa - fb);
    }
    return t;
  };
  // un sommet tout près de la ligne est glissé dessus : pas de triangles minuscules
  const glisse = new Float64Array(nv).fill(1), vers = new Int32Array(nv).fill(-1);
  for (let t = 0; t < m.tri.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = m.tri[t + e], b = m.tri[t + ((e + 1) % 3)];
    if (F[a] * F[b] >= 0) continue;
    const s = passage(a, b);
    if (s < 0.25 && s < glisse[a]) { glisse[a] = s; vers[a] = b; }
    if (1 - s < 0.25 && 1 - s < glisse[b]) { glisse[b] = 1 - s; vers[b] = a; }
  }
  const P0 = P.slice();
  for (let v = 0; v < nv; v++) if (vers[v] >= 0) { for (let c = 0; c < 3; c++) P[v * 3 + c] += (P0[vers[v] * 3 + c] - P0[v * 3 + c]) * glisse[v]; F[v] = 0; }
  const tri = [], zone = [], cote = [], milieu = new Map();
  const coupe = (a, b) => {
    const k = a < b ? a * 4294967296 + b : b * 4294967296 + a;
    let i = milieu.get(k);
    if (i === undefined) {
      const t = passage(a, b); i = P.length / 3; milieu.set(k, i);
      for (let c = 0; c < 3; c++) { P.push(P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * t); N.push(N[a * 3 + c] + (N[b * 3 + c] - N[a * 3 + c]) * t); }
    }
    return i;
  };
  for (let t = 0; t < m.tri.length; t += 3) {
    const z = m.zone[t / 3], s = [m.tri[t], m.tri[t + 1], m.tri[t + 2]], g = s.map((v) => (F[v] < 0 ? -1 : F[v] > 0 ? 1 : 0));
    const ajoute = (a, b, c, k) => { tri.push(a, b, c); zone.push(z); cote.push(k < 0 ? 1 : 0); };
    if (min(...g) >= 0 || max(...g) <= 0) {
      const total = g[0] + g[1] + g[2];
      const k = total || f.d(...[0, 1, 2].map((c) => (P[s[0] * 3 + c] + P[s[1] * 3 + c] + P[s[2] * 3 + c]) / 3));
      ajoute(...s, k); continue;
    }
    const zero = g.indexOf(0);
    if (zero >= 0) {   // la ligne passe par un sommet
      const [a, b, c] = [s[zero], s[(zero + 1) % 3], s[(zero + 2) % 3]], n = coupe(b, c);
      ajoute(a, b, n, g[(zero + 1) % 3]); ajoute(a, n, c, g[(zero + 2) % 3]); continue;
    }
    const seul = g.findIndex((v, i) => v !== g[(i + 1) % 3] && v !== g[(i + 2) % 3]), [a, b, c] = [s[seul], s[(seul + 1) % 3], s[(seul + 2) % 3]], ab = coupe(a, b), ca = coupe(a, c);
    ajoute(a, ab, ca, g[seul]); ajoute(ab, b, c, -g[seul]); ajoute(ab, c, ca, -g[seul]);
  }
  return { m: normaliser({ pos: Float32Array.from(P), nor: Float32Array.from(N), tri: Uint32Array.from(tri), zone: Uint8Array.from(zone) }), cote };
}
/** Trace un trait net : les triangles où f est négatif prennent le numéro zone (dans : zones que le trait peut recouvrir). */
export function tracer(m, f, zone, dans = null) {
  const r = decouper(m, f);
  for (let t = 0; t < r.cote.length; t++) if (r.cote[t] && (!dans || dans.includes(r.m.zone[t]))) r.m.zone[t] = zone;
  return r.m;
}
/** Coupe le maillage et ne garde que le côté où f est négatif (bord net, ouvert). */
export function couper(m, f) {
  const r = decouper(m, f), o = filtrer(r.m, r.cote);
  for (let i = 0; i < o.pos.length; i++) if (abs(o.pos[i]) < 1e-7) o.pos[i] = 0;
  return o;
}
/** Complète une moitié (x ≥ 0) par son image ; les sommets posés sur x = 0 sont communs. */
export function refleter(m) {
  const nv = m.pos.length / 3, nt = m.tri.length / 3, autre = new Int32Array(nv), P = Array.from(m.pos), N = Array.from(m.nor);
  let n = nv;
  for (let v = 0; v < nv; v++) {
    if (m.pos[v * 3] === 0) { autre[v] = v; N[v * 3] = 0; continue; }
    autre[v] = n++;
    P.push(-m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); N.push(-m.nor[v * 3], m.nor[v * 3 + 1], m.nor[v * 3 + 2]);
  }
  const tri = new Uint32Array(nt * 6), zone = new Uint8Array(nt * 2);
  tri.set(m.tri); zone.set(m.zone); zone.set(m.zone, nt);
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) tri[(nt + t) * 3 + c] = autre[m.tri[t * 3 + [0, 2, 1][c]]];
  return normaliser({ pos: Float32Array.from(P), nor: Float32Array.from(N), tri, zone });
}
/** Réunit des maillages de travail (sans les souder). zones : numéro de zone à donner à chacun, sinon inchangé. */
export function reunir(maillages, zones = null) {
  const out = { pos: [], nor: [], tri: [], zone: [] };
  maillages.forEach((m, i) => {
    const o = out.pos.length / 3;
    for (const v of m.pos) out.pos.push(v);
    for (const v of m.nor) out.nor.push(v);
    for (const v of m.tri) out.tri.push(v + o);
    for (const z of m.zone) out.zone.push(zones ? zones[i] : z);
  });
  return { pos: Float32Array.from(out.pos), nor: Float32Array.from(out.nor), tri: Uint32Array.from(out.tri), zone: Uint8Array.from(out.zone) };
}
/** Maillage de travail tiré d'une géométrie three.js (yeux, lame, rivet) ; matrice : THREE.Matrix4 facultative. */
export function importer(geometrie, matrice = null) {
  const g = geometrie.clone();
  if (matrice) g.applyMatrix4(matrice);
  const A = g.attributes.position, I = g.index, id = new Map(), pos = [], tri = [];
  const n = I ? I.count : A.count, c = [];
  for (let i = 0; i < n; i++) {
    const v = I ? I.getX(i) : i, p = [A.getX(v), A.getY(v), A.getZ(v)], k = p.map((q) => round(q * 1e5)).join();
    if (!id.has(k)) { id.set(k, pos.length / 3); pos.push(...p); }
    c.push(id.get(k));
    if (c.length === 3) { if (c[0] !== c[1] && c[1] !== c[2] && c[0] !== c[2]) tri.push(...c); c.length = 0; }
  }
  if (matrice && matrice.determinant() < 0) for (let t = 0; t < tri.length; t += 3) [tri[t], tri[t + 1]] = [tri[t + 1], tri[t]];
  const m = { pos: Float32Array.from(pos), nor: new Float32Array(pos.length), tri: Uint32Array.from(tri), zone: new Uint8Array(tri.length / 3) };
  return normalesFaces(m);
}
/** Normales calculées sur les triangles (moyenne pondérée par l'angle). */
export function normalesFaces(m) {
  const { pos: P, tri } = m, N = new Float32Array(P.length);
  for (let t = 0; t < tri.length; t += 3) {
    const s = [tri[t], tri[t + 1], tri[t + 2]], p = s.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
    const e = [0, 1, 2].map((i) => unite(p[(i + 1) % 3].map((v, k) => v - p[i][k]))), n = unite(croix(e[0], e[1]));
    for (let i = 0; i < 3; i++) { const a = Math.acos(borne(-scal(e[i], e[(i + 2) % 3]), -1, 1)); for (let k = 0; k < 3; k++) N[s[i] * 3 + k] += n[k] * a; }
  }
  m.nor = N;
  return normaliser(m);
}
/** Normales tirées du volume : plus justes que celles des triangles après simplification. pas : finesse (plus grand = plus doux). */
export function normales(m, volume, pas = 0.0015) {
  const en = parCases(volume, 0.04, pas * 2), N = normalesFaces(m).nor;
  for (let v = 0; v < m.pos.length; v += 3) {
    gradient(en(m.pos[v], m.pos[v + 1], m.pos[v + 2]), m.pos[v], m.pos[v + 1], m.pos[v + 2], pas, _g);
    const l = hypot(_g[0], _g[1], _g[2]) || 1, accord = (_g[0] * N[v] + _g[1] * N[v + 1] + _g[2] * N[v + 2]) / l, k = doux(accord, 0.2, 0.6);
    for (let c = 0; c < 3; c++) N[v + c] = N[v + c] * (1 - k) + (_g[c] / l) * k;   // au fond d'un pli serré, on garde celle des triangles
  }
  return normaliser(m);
}
/** Bilan d'un maillage : { sommets, triangles, bords, douteuses (arêtes de plus de 2 faces), retournes, plats, volume }. */
export function controler(m) {
  const id = new Map(), nv = m.pos.length / 3, s = new Int32Array(nv), ar = new Map();
  // dans une pièce peinte, les doubles d'un même sommet comptent pour un seul
  for (let v = 0; v < nv; v++) { const k = m.col ? `${m.pos[v * 3]},${m.pos[v * 3 + 1]},${m.pos[v * 3 + 2]}` : v; if (!id.has(k)) id.set(k, v); s[v] = id.get(k); }
  const r = { sommets: nv, triangles: m.tri.length / 3, bords: 0, douteuses: 0, retournes: 0, plats: 0, volume: 0 }, N = m.nor;
  for (let t = 0; t < m.tri.length; t += 3) {
    const v = [m.tri[t], m.tri[t + 1], m.tri[t + 2]], [a, b, c] = v.map((i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
    const n = croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), l = hypot(...n);
    r.volume += scal(a, croix(b, c)) / 6;
    if (l < 1e-12) r.plats++;
    else if (v.reduce((q, i) => q + scal(n, [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]), 0) < 0) r.retournes++;
    for (let e = 0; e < 3; e++) { const p = s[v[e]], q = s[v[(e + 1) % 3]], k = p < q ? `${p}_${q}` : `${q}_${p}`; ar.set(k, (ar.get(k) || 0) + 1); }
  }
  for (const n of ar.values()) if (n === 1) r.bords++; else if (n > 2) r.douteuses++;
  return r;
}

// ───────────────────────── 5. Simplification ─────────────────────────

/** File de priorité : la plus petite valeur sort la première. */
class File {
  constructor(n) { this.n = 0; this.taille(max(n, 64)); }
  taille(c) { for (const [k, T] of [['cout', Float64Array], ['u', Int32Array], ['v', Int32Array], ['su', Int32Array], ['sv', Int32Array]]) { const a = new T(c); if (this[k]) a.set(this[k]); this[k] = a; } }
  pose(i, c, u, v, a, b) { this.cout[i] = c; this.u[i] = u; this.v[i] = v; this.su[i] = a; this.sv[i] = b; }
  copie(i, j) { this.pose(i, this.cout[j], this.u[j], this.v[j], this.su[j], this.sv[j]); }
  ajoute(c, u, v, a, b) {
    if (this.n === this.cout.length) this.taille(this.n * 2);
    let i = this.n++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.cout[p] <= c) break; this.copie(i, p); i = p; }
    this.pose(i, c, u, v, a, b);
  }
  /** Copie la tête dans out et la retire. */
  sort(out) {
    out.c = this.cout[0]; out.u = this.u[0]; out.v = this.v[0]; out.su = this.su[0]; out.sv = this.sv[0];
    const n = --this.n, c = this.cout[n], u = this.u[n], v = this.v[n], a = this.su[n], b = this.sv[n];
    let i = 0;
    for (;;) { let j = 2 * i + 1; if (j >= n) break; if (j + 1 < n && this.cout[j + 1] < this.cout[j]) j++; if (this.cout[j] >= c) break; this.copie(i, j); i = j; }
    this.pose(i, c, u, v, a, b);
  }
}

/**
 * Réduit le maillage en fusionnant les arêtes qui changent le moins la forme.
 *   triangles   nombre visé
 *   importance  fonction (x,y,z) → 1 normal, 4 = quatre fois plus précieux (visage, mains, articulations) ; voir pres()
 *   traits      force avec laquelle bords et traits de couleur gardent leur dessin
 * Les bords ouverts et les limites entre zones ne se déchirent pas ; les sommets posés sur x = 0 y restent.
 */
export function simplifier(m, { triangles, importance = null, traits = 3 } = {}) {
  const nv = m.pos.length / 3, nt = m.tri.length / 3;
  let reste = nt;
  if (!(triangles > 0) || nt <= triangles) return m;
  const P = Float64Array.from(m.pos), N = Float64Array.from(m.nor), T = Int32Array.from(m.tri), Z = m.zone, mortT = new Uint8Array(nt), mortV = new Uint8Array(nv);
  const suite = new Int32Array(nt * 3).fill(-1), tete = new Int32Array(nv).fill(-1);   // coins de chaque sommet, en liste chaînée
  for (let c = nt * 3 - 1; c >= 0; c--) { suite[c] = tete[T[c]]; tete[T[c]] = c; }
  const Q = new Float64Array(nv * 10), aire = new Float64Array(nv);
  const ajoutePlan = (v, a, b, c, d, w) => {
    const q = v * 10;
    Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b;
    Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d;
  };
  const face = (a, b, c, o) => {   // normale non réduite d'un triangle
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx;
    return hypot(o[0], o[1], o[2]);
  };
  const n = [0, 0, 0], imp = importance ? Float64Array.from({ length: nv }, (_, v) => importance(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])) : null;
  // nature d'une arête u–v : _faces = nombre de faces, _trait = bord ou limite entre deux zones
  let _faces = 0, _trait = false;
  const regarde = (u, v) => {
    let z = -1; _faces = 0; _trait = false;
    for (let c = tete[u]; c >= 0; c = suite[c]) {
      const t = (c / 3) | 0, o = t * 3;
      if (mortT[t] || (T[o] !== v && T[o + 1] !== v && T[o + 2] !== v)) continue;
      _faces++;
      if (z < 0) z = Z[t]; else if (z !== Z[t]) _trait = true;
    }
    if (_faces === 1) _trait = true;
  };
  const nTraits = new Uint8Array(nv);
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], l = face(a, b, c, n);
    if (l < 1e-14) continue;
    const x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    for (let e = 0; e < 3; e++) {
      const v = T[t * 3 + e], u = T[t * 3 + ((e + 1) % 3)], w = (l / 6) * (imp ? imp[v] : 1);
      ajoutePlan(v, x, y, z, d, w); aire[v] += w;
      regarde(v, u);
      if (!_trait) continue;
      if (v < u || _faces === 1) { nTraits[v] = min(nTraits[v] + 1, 9); nTraits[u] = min(nTraits[u] + 1, 9); }
      // plan debout sur l'arête : la ligne ne peut pas glisser sur le côté
      const ex = P[u * 3] - P[v * 3], ey = P[u * 3 + 1] - P[v * 3 + 1], ez = P[u * 3 + 2] - P[v * 3 + 2], le = hypot(ex, ey, ez) || 1;
      const px = (ey * z - ez * y) / le, py = (ez * x - ex * z) / le, pz = (ex * y - ey * x) / le, pd = -(px * P[v * 3] + py * P[v * 3 + 1] + pz * P[v * 3 + 2]), k = le * le * traits * (imp ? imp[v] : 1);
      ajoutePlan(v, px, py, pz, pd, k); ajoutePlan(u, px, py, pz, pd, k);
    }
  }
  // 0 : libre, 1 : sur une ligne, 2 : bout ou croisement de lignes (immobile)
  const genre = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) genre[v] = nTraits[v] === 0 ? 0 : nTraits[v] === 2 ? 1 : 2;
  const S = new Float64Array(10), pt = [0, 0, 0];
  const erreurEn = (x, y, z) => S[0] * x * x + 2 * S[1] * x * y + 2 * S[2] * x * z + 2 * S[3] * x + S[4] * y * y + 2 * S[5] * y * z + 2 * S[6] * y + S[7] * z * z + 2 * S[8] * z + S[9];
  /** Coût de la fusion u–v ; pose la meilleure position dans pt. */
  const cout = (u, v) => {
    const gu = genre[u], gv = genre[v];
    if (gu && gv) { regarde(u, v); if (!_trait || _faces > 2 || (gu === 2 && gv === 2)) return Infinity; }
    for (let i = 0; i < 10; i++) S[i] = Q[u * 10 + i] + Q[v * 10 + i];
    const ax = P[u * 3], ay = P[u * 3 + 1], az = P[u * 3 + 2], bx = P[v * 3], by = P[v * 3 + 1], bz = P[v * 3 + 2], l2 = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2;
    const axe = ax === 0 && bx === 0;
    let e = Infinity;
    const essaie = (x, y, z) => { const q = erreurEn(x, y, z); if (q < e) { e = q; pt[0] = x; pt[1] = y; pt[2] = z; } };
    if (gu > gv) essaie(ax, ay, az);
    else if (gv > gu) essaie(bx, by, bz);
    else {
      // position idéale : minimum de l'erreur, si elle reste près de l'arête
      const c00 = S[4] * S[7] - S[5] * S[5], c01 = S[2] * S[5] - S[1] * S[7], c02 = S[1] * S[5] - S[2] * S[4], det = S[0] * c00 + S[1] * c01 + S[2] * c02, tr = S[0] + S[4] + S[7];
      if (abs(det) > 1e-5 * tr * tr * tr && !axe) {
        const c11 = S[0] * S[7] - S[2] * S[2], c12 = S[1] * S[2] - S[0] * S[5], c22 = S[0] * S[4] - S[1] * S[1];
        const x = -(c00 * S[3] + c01 * S[6] + c02 * S[8]) / det, y = -(c01 * S[3] + c11 * S[6] + c12 * S[8]) / det, z = -(c02 * S[3] + c12 * S[6] + c22 * S[8]) / det;
        if ((x - (ax + bx) / 2) ** 2 + (y - (ay + by) / 2) ** 2 + (z - (az + bz) / 2) ** 2 < l2 * 1.2) essaie(x, y, z);
      }
      if (e === Infinity) for (const t of [0, 0.25, 0.5, 0.75, 1]) essaie(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
      if (axe) pt[0] = 0;
    }
    return max(e, 0) + (aire[u] + aire[v]) * l2 * 1e-4;   // à forme égale, fusionne d'abord les petites arêtes
  };
  const file = new File(nt * 2), marque = new Int32Array(nv), etat = new Int32Array(nv), rates = new Uint8Array(nv);
  let tour = 0;
  for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) {
    const u = T[t * 3 + e], v = T[t * 3 + ((e + 1) % 3)];
    if (u > v) { regarde(u, v); if (_faces !== 1) continue; }
    const c = cout(u, v);
    if (c < Infinity) file.ajoute(c, u, v, 0, 0);
  }
  const n2 = [0, 0, 0], q = { c: 0, u: 0, v: 0, su: 0, sv: 0 };
  /** Vrai si déplacer u en pt ne retourne ni n'écrase aucun triangle (autre que ceux qui touchent v). */
  const sain = (u, v) => {
    const sx = P[u * 3], sy = P[u * 3 + 1], sz = P[u * 3 + 2];
    let ok = true;
    for (let c = tete[u]; c >= 0 && ok; c = suite[c]) {
      const t = (c / 3) | 0, o = t * 3, a = T[o], b = T[o + 1], d = T[o + 2];
      if (mortT[t] || a === v || b === v || d === v) continue;
      const l1 = face(a, b, d, n);
      P[u * 3] = pt[0]; P[u * 3 + 1] = pt[1]; P[u * 3 + 2] = pt[2];
      const l2 = face(a, b, d, n2);
      const cote2 = (i, j) => (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2, s2 = cote2(a, b) + cote2(b, d) + cote2(d, a);
      P[u * 3] = sx; P[u * 3 + 1] = sy; P[u * 3 + 2] = sz;
      const s1 = cote2(a, b) + cote2(b, d) + cote2(d, a);
      const sN = [0, 1, 2].map((k) => N[a * 3 + k] + N[b * 3 + k] + N[d * 3 + k]);
      if (scal(n, sN) < 0 && scal(n2, sN) > 0) continue;                                       // il était retourné : la fusion le redresse
      if (l1 > 1e-14 && scal(n, n2) < 0.35 * l1 * l2) ok = false;                              // tourne trop
      else if (l2 < (scal(n, n2) > 0.9998 * l1 * l2 ? 0.015 : 0.1) * s2 && l2 * s1 < l1 * s2) ok = false;                                 // devient une aiguille
      else for (const w of [a, b, d]) if (n2[0] * N[w * 3] + n2[1] * N[w * 3 + 1] + n2[2] * N[w * 3 + 2] < 0.05 * l2 && l1 > 1e-14 && n[0] * N[w * 3] + n[1] * N[w * 3 + 1] + n[2] * N[w * 3 + 2] > 0.05 * l1) { ok = false; break; }
    }
    return ok;
  };
  while (reste > triangles && file.n > 0) {
    file.sort(q);
    const { u, v } = q;
    if (mortV[u] || mortV[v] || etat[u] !== q.su || etat[v] !== q.sv) continue;
    regarde(u, v);
    if (_faces === 0 || _faces > 2) continue;
    // u et v ne doivent avoir en commun que les sommets de leurs faces communes, sinon la surface se pincerait
    const faces = _faces;
    let communs = 0;
    tour++;
    for (let c = tete[u]; c >= 0; c = suite[c]) { const t = (c / 3) | 0; if (!mortT[t]) for (let e = 0; e < 3; e++) marque[T[t * 3 + e]] = tour * 2; }
    for (let c = tete[v]; c >= 0; c = suite[c]) { const t = (c / 3) | 0; if (!mortT[t]) for (let e = 0; e < 3; e++) { const w = T[t * 3 + e]; if (w !== u && w !== v && marque[w] === tour * 2) { communs++; marque[w] = 0; } } }
    if (cout(u, v) === Infinity) continue;
    if (communs !== faces || !sain(u, v) || !sain(v, u)) {   // refusée pour l'instant : on y reviendra quand les voisines auront bougé
      if (rates[u] < 40) { rates[u]++; file.ajoute(q.c * 2 + 1e-12, u, v, etat[u], etat[v]); }
      continue;
    }
    // fusion : v rejoint u
    const [x, y, z] = pt;
    P[u * 3] = x; P[u * 3 + 1] = y; P[u * 3 + 2] = z;
    for (let k = 0; k < 3; k++) N[u * 3 + k] += N[v * 3 + k];
    const l = hypot(N[u * 3], N[u * 3 + 1], N[u * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) N[u * 3 + k] /= l;
    for (let i = 0; i < 10; i++) Q[u * 10 + i] += Q[v * 10 + i];
    aire[u] += aire[v]; genre[u] = max(genre[u], genre[v]); mortV[v] = 1; etat[u]++; rates[u] = 0;
    let debut = -1;
    for (const w of [u, v]) for (let c = tete[w], s; c >= 0; c = s) {
      s = suite[c];
      const t = (c / 3) | 0, o = t * 3;
      if (mortT[t]) continue;
      if (w === v) { if (T[o] === u || T[o + 1] === u || T[o + 2] === u) { mortT[t] = 1; reste--; continue; } T[c] = u; }
      suite[c] = debut; debut = c;
    }
    tete[u] = debut;
    tour++;
    for (let c = tete[u]; c >= 0; c = suite[c]) {
      const t = (c / 3) | 0;
      if (mortT[t]) continue;
      for (let e = 0; e < 3; e++) {
        const w = T[t * 3 + e];
        if (w === u || marque[w] === tour * 2) continue;
        marque[w] = tour * 2; rates[w] = 0;
        const k = cout(u, w);
        if (k < Infinity) file.ajoute(k, u, w, etat[u], etat[w]);
      }
    }
  }
  return filtrer({ pos: Float32Array.from(P), nor: Float32Array.from(N), tri: Uint32Array.from(T), zone: Z }, Array.from(mortT, (v) => !v));
}
/** Fonction d'importance : force au voisinage des points donnés, 1 ailleurs. pres([[0,1.6,0.1]], 0.08, 5). */
export const pres = (points, rayon, force = 4) => (x, y, z) => {
  let e = 0;
  for (const p of points) e = max(e, Math.exp(-((x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2) / (rayon * rayon)));
  return 1 + (force - 1) * e;
};

/** 1 pour chaque triangle entièrement caché sous un des volumes (un habit s'arrête marge mètres avant ses ourlets). */
export function masqueCaches(m, volumes, marge = 0.018) {
  const V = [volumes].flat().filter(Boolean).map((v) => (v.couvre ? v.couvre(marge) : versChamp(v).gonfle(-0.003))).map((v) => parCases(v));
  const nv = m.pos.length / 3, r = new Uint8Array(m.tri.length / 3), dedans = V.map(() => new Uint8Array(nv));
  V.forEach((c, i) => { for (let v = 0; v < nv; v++) { const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2]; dedans[i][v] = c(x, y, z).d(x, y, z) < 0 ? 1 : 0; } });
  for (let t = 0; t < r.length; t++) {
    const a = m.tri[t * 3], b = m.tri[t * 3 + 1], c = m.tri[t * 3 + 2];
    for (let i = 0; i < V.length && !r[t]; i++) {
      if (!dedans[i][a] || !dedans[i][b] || !dedans[i][c]) continue;
      const g = [0, 1, 2].map((k) => (m.pos[a * 3 + k] + m.pos[b * 3 + k] + m.pos[c * 3 + k]) / 3);
      if (V[i](...g).d(...g) < 0) r[t] = 1;
    }
  }
  return r;
}
/** Retire les triangles entièrement cachés sous des habits (ou dans d'autres volumes). */
export const retirerCaches = (m, volumes, marge) => filtrer(m, masqueCaches(m, volumes, marge).map((v) => 1 - v));

// ───────────────────────── 6. Os ─────────────────────────

/**
 * Lit une liste d'os au format de buildRig et rend, pour chacun : { nom, parent, a, b, mat } dans le repère du modèle.
 * Champs en plus, facultatifs : bout [x,y,z] = fin de l'os dans son propre repère ; poids:false = ne plie rien (root, arme…).
 */
export function squelette(os) {
  const par = {}, L = os.map((o) => {
    const p = o.parent ? par[o.parent] : null, r = o.rot ? rotation(...o.rot.map((v) => (v * 180) / PI)) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (o.parent && !p) erreur(`os « ${o.name} » : parent « ${o.parent} » inconnu`);
    const a = p ? mul3(p.mat, o.pos).map((v, i) => v + p.a[i]) : [...o.pos];
    return (par[o.name] = { nom: o.name, parent: o.parent || null, a, b: null, mat: p ? mulM(p.mat, r) : r, plie: o.poids !== false, o });
  });
  for (const e of L) {
    const enfants = L.filter((f) => f.parent === e.nom && f.plie);
    if (e.o.bout) e.b = mul3(e.mat, e.o.bout).map((v, i) => v + e.a[i]);
    else if (enfants.length) {   // vers l'enfant le plus dans l'axe du corps (colonne plutôt que hanche ou épaule)
      const axe = enfants.slice().sort((p, q) => abs(p.a[0] - e.a[0]) - abs(q.a[0] - e.a[0]))[0];
      e.b = [...axe.a];
    } else {
      const p = e.parent && par[e.parent], u = p ? unite([e.a[0] - p.a[0], e.a[1] - p.a[1], e.a[2] - p.a[2]]) : [0, 1, 0];
      e.b = e.a.map((v, i) => v + u[i] * 0.08);
    }
  }
  return L;
}
const surSegment = (p, a, b) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = borne(scal([p[0] - a[0], p[1] - a[1], p[2] - a[2]], u) / (scal(u, u) || 1), 0, 1); return [t, hypot(p[0] - a[0] - u[0] * t, p[1] - a[1] - u[1] * t, p[2] - a[2] - u[2] * t)]; };

/** Poids denses (V × B) → 4 os par sommet, somme 1. Pose m.si, m.sw et m.os (noms). */
function quatreOs(m, W, noms) {
  const nv = m.pos.length / 3, B = noms.length;
  m.si = new Uint8Array(nv * 4); m.sw = new Float32Array(nv * 4); m.os = noms;
  for (let v = 0; v < nv; v++) {
    const i = [0, 0, 0, 0], w = [0, 0, 0, 0];
    for (let b = 0; b < B; b++) {
      const x = W[v * B + b];
      if (x <= w[3]) continue;
      let k = 3;
      while (k > 0 && w[k - 1] < x) { w[k] = w[k - 1]; i[k] = i[k - 1]; k--; }
      w[k] = x; i[k] = b;
    }
    for (let k = 1; k < 4; k++) if (w[k] < 0.02 * w[0]) { w[k] = 0; i[k] = 0; }
    const s = w[0] + w[1] + w[2] + w[3];
    if (!(s > 0)) { w[0] = 1; i[0] = 0; }
    for (let k = 0; k < 4; k++) { m.si[v * 4 + k] = i[k]; m.sw[v * 4 + k] = w[k] / (s || 1); }
  }
  return m;
}
/** Arêtes du maillage avec leur raideur (cotangentes, jamais négatives). */
function liens(m) {
  const { pos: P, tri } = m, E = new Int32Array(tri.length * 2), C = new Float64Array(tri.length), A = new Float64Array(P.length / 3);
  for (let t = 0; t < tri.length; t += 3) {
    const s = [tri[t], tri[t + 1], tri[t + 2]], p = s.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
    for (let e = 0; e < 3; e++) {
      const o = p[(e + 2) % 3], a = p[e].map((v, k) => v - o[k]), b = p[(e + 1) % 3].map((v, k) => v - o[k]), n = hypot(...croix(a, b)) || 1e-12;
      E[(t + e) * 2] = s[e]; E[(t + e) * 2 + 1] = s[(e + 1) % 3]; C[t + e] = borne((0.5 * scal(a, b)) / n, 0.02, 3);
      A[s[e]] += n / 6;
    }
  }
  return { E, C, A };
}
/**
 * Poids d'os automatiques : chaque sommet prend l'os le plus proche (à travers la matière), puis les poids se diffusent sur la
 * surface sur une largeur comparable à l'épaisseur du membre. Coudes, genoux, épaules et hanches plient sans cassure.
 *   os          liste au format de buildRig (voir squelette pour « bout » et « poids: false »)
 *   volume      le corps : sert à mesurer l'épaisseur et à voir les os « à travers la matière »
 *   parmi       noms des seuls os autorisés          sauf : noms interdits
 *   souplesse   largeur de la zone de pli (1 normal, 0,6 plus sec, 1,5 plus mou), nombre ou { nomOs: valeur }
 *   regions     [{ volume, os, fondu }] : force un os dans une zone (le crâne suit seulement la tête…)
 */
export function poidsAuto(m, os, { volume = null, parmi = null, sauf = null, souplesse = 1, regions = [] } = {}) {
  const tous = squelette(os), L = tous.filter((o) => (parmi ? parmi.includes(o.nom) : o.plie) && !(sauf && sauf.includes(o.nom))), B = L.length, nv = m.pos.length / 3;
  if (!B) erreur('poidsAuto : aucun os autorisé');
  for (const r of regions) if (!L.some((o) => o.nom === r.os)) erreur(`poidsAuto : os « ${r.os} » inconnu ou interdit`);
  // rayon de matière le long de chaque os
  const K = 8, rayon = L.map((o) => Array.from({ length: K + 1 }, (_, i) => (volume ? max(-volume.d(...o.a.map((v, k) => v + (o.b[k] - v) * (0.08 + 0.84 * (i / K)))), 0.012) : 0.06)));
  const en = volume && parCases(volume), dVol = (x, y, z) => en(x, y, z).d(x, y, z);
  const p0 = new Float64Array(nv * B), H = new Float64Array(nv), note = new Float64Array(B);
  for (let v = 0; v < nv; v++) {
    const p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]];
    let best = Infinity, db = 0.05, sb = 1;
    for (let b = 0; b < B; b++) {
      const o = L[b], [t, d] = surSegment(p, o.a, o.b), i = min(floor(t * K), K - 1), f = t * K - i, r = rayon[b][i] * (1 - f) + rayon[b][i + 1] * f;
      let s = d / r;
      if (volume && s < best * 1.1) {   // l'os est-il visible sans sortir de la matière ?
        const q = o.a.map((c, k) => c + (o.b[k] - c) * t);
        let dehors = 0;
        for (let k = 1; k < 7; k++) dehors = max(dehors, dVol(p[0] + ((q[0] - p[0]) * k) / 7, p[1] + ((q[1] - p[1]) * k) / 7, p[2] + ((q[2] - p[2]) * k) / 7));
        if (dehors > 0.004) s *= 1 + min(dehors * 60, 4);
      }
      note[b] = s;
      if (s < best) { best = s; db = max(d, 0.012); sb = typeof souplesse === 'number' ? souplesse : souplesse[o.nom] ?? 1; }
    }
    let n = 0;
    for (let b = 0; b < B; b++) if (note[b] <= best * 1.03) n++;
    for (let b = 0; b < B; b++) if (note[b] <= best * 1.03) p0[v * B + b] = 1 / n;
    H[v] = 1.6 / (db * db * sb * sb);
  }
  // (raideur + H) w = H p : gradient conjugué, un os à la fois
  const { E, C, A } = liens(m), diag = new Float64Array(nv), W = new Float64Array(nv * B);
  for (let v = 0; v < nv; v++) diag[v] = max(A[v], 1e-9) * H[v];
  const M = Float64Array.from(diag);
  for (let e = 0; e < C.length; e++) { M[E[e * 2]] += C[e]; M[E[e * 2 + 1]] += C[e]; }
  const mult = (x, y) => { for (let v = 0; v < nv; v++) y[v] = diag[v] * x[v]; for (let e = 0; e < C.length; e++) { const i = E[e * 2], j = E[e * 2 + 1], f = C[e] * (x[i] - x[j]); y[i] += f; y[j] -= f; } };
  const x = new Float64Array(nv), r = new Float64Array(nv), d = new Float64Array(nv), y = new Float64Array(nv);
  for (let b = 0; b < B; b++) {
    let rz = 0;
    for (let v = 0; v < nv; v++) x[v] = p0[v * B + b];
    mult(x, y);
    for (let v = 0; v < nv; v++) { r[v] = diag[v] * p0[v * B + b] - y[v]; d[v] = r[v] / M[v]; rz += r[v] * d[v]; }
    const but = rz * 1e-9;
    for (let it = 0; it < 200 && rz > but && rz > 1e-24; it++) {
      mult(d, y);
      let dy = 0; for (let v = 0; v < nv; v++) dy += d[v] * y[v];
      const a = rz / dy; let rz2 = 0;
      for (let v = 0; v < nv; v++) { x[v] += a * d[v]; r[v] -= a * y[v]; rz2 += (r[v] * r[v]) / M[v]; }
      const bt = rz2 / rz; rz = rz2;
      for (let v = 0; v < nv; v++) d[v] = r[v] / M[v] + bt * d[v];
    }
    for (let v = 0; v < nv; v++) W[v * B + b] = max(x[v], 0);
  }
  forcerRegions(m, W, L.map((o) => o.nom), regions);
  return quatreOs(m, W, L.map((o) => o.nom));
}
function forcerRegions(m, W, noms, regions) {
  const B = noms.length;
  for (const { volume, os, fondu = 0.03 } of regions) {
    const c = versChamp(volume), k = noms.indexOf(os);
    if (k < 0) erreur(`region : os « ${os} » inconnu`);
    for (let v = 0; v < m.pos.length / 3; v++) {
      const f = doux(c.d(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]), fondu, 0);
      if (f > 0) for (let b = 0; b < B; b++) W[v * B + b] = W[v * B + b] * (1 - f) + (b === k ? f : 0);
    }
  }
}
/** Tout le morceau suit un seul os. */
export function poidsUnique(m, nom) {
  const nv = m.pos.length / 3;
  m.si = new Uint8Array(nv * 4); m.sw = new Float32Array(nv * 4); m.os = [nom];
  for (let v = 0; v < nv; v++) m.sw[v * 4] = 1;
  return m;
}
/** Point du triangle abc le plus proche de p : rend [u, v, w, distance²] (coordonnées barycentriques). */
function surTriangle(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const d1 = scal(ab, ap), d2 = scal(ac, ap), d3 = scal(ab, bp), d4 = scal(ac, bp), d5 = scal(ab, cp), d6 = scal(ac, cp), va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2;
  let v, w;
  if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; } else if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; } else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); } else if (va <= 0 && d4 >= d3 && d5 >= d6) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; } else { const s = 1 / (va + vb + vc || 1); v = vb * s; w = vc * s; }
  const q = [0, 1, 2].map((k) => a[k] + ab[k] * v + ac[k] * w - p[k]);
  return [1 - v - w, v, w, scal(q, q)];
}
/**
 * Un habit prend les poids du corps au point le plus proche, puis les adoucit sur « lisse » mètres (0,03 pour une jupe,
 * où les deux jambes se disputent le milieu). source : une pièce ou un maillage qui a déjà ses poids — le corps ENTIER.
 */
export function heriter(m, source, { lisse = 0.012, regions = [] } = {}) {
  const { pos: S, tri } = source, nt = tri.length / 3, N = source.nor;
  if (!source.sw) erreur('heriter : la source n’a pas de poids');
  let b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], lon = 0;
  for (let v = 0; v < S.length; v += 3) b = boiteUnion(b, [S[v], S[v + 1], S[v + 2], S[v], S[v + 1], S[v + 2]]);
  const sm = (i) => [S[i * 3], S[i * 3 + 1], S[i * 3 + 2]];
  for (let t = 0; t < nt; t++) { const p = sm(tri[t * 3]), q = sm(tri[t * 3 + 1]); lon += hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / nt; }
  const h = max(lon * 2, 0.01), n = [0, 1, 2].map((k) => floor((b[k + 3] - b[k]) / h) + 1), cases = new Map(), ix = (i, j, k) => i + n[0] * (j + n[1] * k);
  for (let t = 0; t < nt; t++) {
    const p = [0, 1, 2].map((c) => sm(tri[t * 3 + c])), lo = [0, 1, 2].map((k) => floor((min(p[0][k], p[1][k], p[2][k]) - b[k]) / h)), hi = [0, 1, 2].map((k) => floor((max(p[0][k], p[1][k], p[2][k]) - b[k]) / h));
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) { const c = ix(i, j, k); if (!cases.has(c)) cases.set(c, []); cases.get(c).push(t); }
  }
  const nv = m.pos.length / 3, B = source.os.length, W = new Float64Array(nv * B), vu = new Int32Array(nt).fill(-1);
  for (let v = 0; v < nv; v++) {
    const p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], c = [0, 1, 2].map((k) => borne(floor((p[k] - b[k]) / h), 0, n[k] - 1)), nn = [m.nor[v * 3], m.nor[v * 3 + 1], m.nor[v * 3 + 2]];
    const ecart = hypot(...[0, 1, 2].map((k) => p[k] - borne(p[k], b[k], b[k + 3])));
    let best = Infinity, choix = null;
    for (let r = 0; r <= max(...n); r++) {
      if (choix && (r - 1) * h - ecart > 0 && ((r - 1) * h - ecart) ** 2 > best) break;
      for (let k = max(c[2] - r, 0); k <= min(c[2] + r, n[2] - 1); k++) for (let j = max(c[1] - r, 0); j <= min(c[1] + r, n[1] - 1); j++) {
        const bord = abs(k - c[2]) === r || abs(j - c[1]) === r;
        for (let i = c[0] - r; i <= c[0] + r; i += bord ? 1 : max(2 * r, 1)) {
          if (i < 0 || i >= n[0]) continue;
          const l = cases.get(ix(i, j, k));
          if (l) for (const t of l) {
            if (vu[t] === v) continue;
            vu[t] = v;
            const q = surTriangle(p, sm(tri[t * 3]), sm(tri[t * 3 + 1]), sm(tri[t * 3 + 2]));
            const a = tri[t * 3] * 3, sens = nn[0] * N[a] + nn[1] * N[a + 1] + nn[2] * N[a + 2], d = q[3] * (sens < -0.2 ? 4 : 1);   // évite l'autre jambe, l'autre côté du bras
            if (d < best) { best = d; choix = [t, q]; }
          }
        }
      }
    }
    const [t, q] = choix;
    for (let e = 0; e < 3; e++) { const s = tri[t * 3 + e]; for (let k = 0; k < 4; k++) W[v * B + source.si[s * 4 + k]] += source.sw[s * 4 + k] * max(q[e], 0); }
  }
  lisserPoids(m, W, B, lisse);
  forcerRegions(m, W, source.os, regions);
  return quatreOs(m, W, [...source.os]);
}
function lisserPoids(m, W, B, rayon) {
  if (!(rayon > 0)) return;
  const { tri, pos: P } = m, nv = P.length / 3, cote = [];
  let l = 0;
  for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e], b = tri[t + ((e + 1) % 3)]; cote.push(a, b); l += hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) / tri.length; }
  const tours = min(ceil((rayon / l) ** 2 * 2), 80), S = new Float64Array(W.length), C = new Float64Array(nv);
  for (let i = 0; i < tours; i++) {
    S.fill(0); C.fill(0);
    for (let e = 0; e < cote.length; e += 2) { const a = cote[e], b = cote[e + 1]; for (let k = 0; k < B; k++) { S[a * B + k] += W[b * B + k]; S[b * B + k] += W[a * B + k]; } C[a]++; C[b]++; }
    for (let v = 0; v < nv; v++) if (C[v]) for (let k = 0; k < B; k++) W[v * B + k] = 0.5 * W[v * B + k] + (0.5 * S[v * B + k]) / C[v];
  }
}

// ───────────────────────── 7. Peinture ─────────────────────────

const versLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), versSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** Couleur (0xRRGGBB, '#rrggbb', THREE.Color ou [r,g,b] linéaire) → [r, g, b] linéaire, comme three.js. */
export function versRgb(c) {
  if (Array.isArray(c)) return c;
  if (c && c.isColor) return [c.r, c.g, c.b];
  const n = typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c;
  return [versLin(((n >> 16) & 255) / 255), versLin(((n >> 8) & 255) / 255), versLin((n & 255) / 255)];
}
/** Mélange de deux couleurs (t de 0 à 1). */
export function mele(a, b, t) { a = versRgb(a); b = versRgb(b); t = borne(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
/** Tache douce (joue, nez, genou) : 1 au centre, 0 au-delà du rayon. s : point donné par la peinture ; symetrique : des deux côtés. */
export const tache = (s, c, rayon, symetrique = true) => doux(hypot((symetrique ? abs(s.x) : s.x) - c[0], s.y - c[1], s.z - c[2]), rayon, 0);
/** Trait : 1 où |d| < demi-largeur, fondu sur flou. À réserver aux morceaux finement maillés ; sinon passer par une zone. */
export const trait = (d, demiLargeur, flou = 0.002) => doux(abs(d), demiLargeur + flou, demiLargeur);
/** Bruit lisse de −1 à 1 (taille des taches : 1 / fréquence appliquée à x, y, z). */
export function bruit(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const h = (a, b, c) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647 ^ 69069); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const l = (a, b, t) => a + (b - a) * t, q = (c) => l(l(h(i, j, c), h(i + 1, j, c), u), l(h(i, j + 1, c), h(i + 1, j + 1, c), u), v);
  return l(q(k), q(k + 1), w);
}
/** Occlusion par sommet : 1 à l'air libre, vers 0 dans un creux. volume : TOUT ce qui peut faire de l'ombre (corps + habits). */
export function occlusion(m, volume, { portee = 0.09 } = {}) {
  const nv = m.pos.length / 3, ao = new Float32Array(nv), en = parCases(volume, 0.05, portee * 1.05);
  for (let v = 0; v < nv; v++) {
    const a = v * 3, x = m.pos[a], y = m.pos[a + 1], z = m.pos[a + 2], n = [m.nor[a], m.nor[a + 1], m.nor[a + 2]];
    const c = en(x, y, z).elague(x, y, z, portee * 1.05), s = unite(croix(n, abs(n[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), t = croix(n, s);
    let som = 0, poids = 0;
    const libre = c.d(x + n[0] * portee, y + n[1] * portee, z + n[2] * portee) / portee;
    if (libre > 0.985) { ao[v] = 1; continue; }   // rien à la ronde
    for (let q = 0; q < 6; q++) {   // cinq directions en couronne, et la normale
      const g = (q / 5) * 2 * PI, cn = q === 5 ? 1 : 0.5, l = q === 5 ? 0 : 0.866, u = [0, 1, 2].map((k) => n[k] * cn + (s[k] * cos(g) + t[k] * sin(g)) * l);
      for (const [h, w] of [[0.25, 1], [0.85, 0.8]]) {
        const e = portee * h, p = w * (0.4 + 0.6 * cn);
        som += p * borne((c.d(x + u[0] * e + n[0] * 0.001, y + u[1] * e + n[1] * 0.001, z + u[2] * e + n[2] * 0.001) + 0.001) / (e * cn), 0, 1); poids += p;
      }
    }
    ao[v] = som / poids;
  }
  // un léger lissage : pas de moucheture
  const S = Float32Array.from(ao), C = new Float32Array(nv).fill(1);
  for (let t = 0; t < m.tri.length; t += 3) for (let e = 0; e < 3; e++) { const p = m.tri[t + e], q = m.tri[t + ((e + 1) % 3)]; S[p] += ao[q] * 0.5; C[p] += 0.5; S[q] += ao[p] * 0.5; C[q] += 0.5; }
  return S.map((s, i) => borne(s / C[i], 0, 1));
}
/** Amincit le contour là où la coque noire, décalée de « largeur » mètres, se replierait sur elle-même (creux serrés). */
function deplierContour(m, epais, largeur = 0.014) {
  const { pos: P, nor: N, tri } = m, pt = (v, w) => [0, 1, 2].map((k) => P[v * 3 + k] + N[v * 3 + k] * w * max(epais[v], 0));
  const face = (t, w) => { const a = pt(tri[t], w), b = pt(tri[t + 1], w), c = pt(tri[t + 2], w); return croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); };
  for (let tour = 0; tour < 14; tour++) {
    let mal = 0;
    for (let t = 0; t < tri.length; t += 3) {
      if (epais[tri[t]] + epais[tri[t + 1]] + epais[tri[t + 2]] < 0.02) continue;
      const a = face(t, 0), b = face(t, largeur);
      if (scal(a, b) > 0.15 * hypot(...a) * hypot(...b)) continue;
      mal++;
      for (let e = 0; e < 3; e++) epais[tri[t + e]] = tour > 11 ? 0 : epais[tri[t + e]] * 0.7;
    }
    if (!mal) break;
  }
}
/**
 * Peint et rend une PIÈCE finie (sommets dédoublés aux traits de couleur et aux arêtes franches) :
 * { nom, pos, nor, lis, col, zone (par sommet), zones (noms), si, sw, os, tri, masques }.
 *   couleurs   par zone : couleur, ou fonction (s) → couleur avec s = { x, y, z, nx, ny, nz, ao, zone, teinte }
 *   ombre      force de l'occlusion dans la couleur ; teinteOmbre : couleur multipliée dans les creux
 *   arete      angle (degrés) au-delà duquel une arête reste franche ; 0 = tout lisse
 *   contour    épaisseur du trait noir, de 0 (false) à 1 : nombre ou fonction (s) ; par défaut il s'efface au fond des creux
 */
export function peindre(m, { couleurs = [0xcccccc], zones = [], volume = null, ao = null, ombre = 0.55, teinteOmbre = 0x8a5a68, arete = 0, contour = null, nom = '' } = {}) {
  const nv = m.pos.length / 3, nt = m.tri.length / 3, groupe = new Int32Array(nt * 3), F = [];
  if (arete) {   // les faces autour d'un sommet se regroupent tant que l'angle entre voisines reste petit
    const lim = cos((arete * PI) / 180), autourDe = Array.from({ length: nv }, () => []);
    for (let t = 0; t < nt; t++) {
      const p = [0, 1, 2].map((c) => { const v = m.tri[t * 3 + c]; autourDe[v].push(t * 3 + c); return [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]; });
      const n = croix(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k]));
      F.push([unite(n), hypot(...n)]);
    }
    for (let v = 0; v < nv; v++) {
      const l = autourDe[v], p = l.map((_, i) => i), tete = (i) => { while (p[i] !== i) i = p[i]; return i; };
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) {
        const a = (l[i] / 3) | 0, b = (l[j] / 3) | 0;
        let commun = 0;
        for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) if (m.tri[a * 3 + c] === m.tri[b * 3 + d]) commun++;
        if (commun > 1 && scal(F[a][0], F[b][0]) > lim) p[tete(i)] = tete(j);
      }
      const seul = l.every((_, i) => tete(i) === tete(0));
      l.forEach((c, i) => { groupe[c] = seul ? 0 : tete(i) + 1; });
    }
  }
  const o = { src: [], pos: [], nor: [], lis: [], zone: [], si: [], sw: [] }, tri = new Uint32Array(nt * 3), vus = new Map();
  const nomsZ = zones.length ? zones : ['base'], s = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, ao: 1, zone: '', get teinte() { return volume && volume.couleurEn(this.x, this.y, this.z, null); } };
  const place = (P, N, i, v, z) => { [s.x, s.y, s.z] = [P[i], P[i + 1], P[i + 2]]; [s.nx, s.ny, s.nz] = [N[i], N[i + 1], N[i + 2]]; s.ao = ao ? ao[v] : 1; s.zone = nomsZ[z] ?? z; };
  // Épaisseur du trait noir : la même pour tous les doubles d'un sommet, sinon il se déchire
  const epais = new Float32Array(nv), zv = new Uint8Array(nv);
  for (let c = 0; c < nt * 3; c++) zv[m.tri[c]] = m.zone[(c / 3) | 0];
  for (let v = 0; v < nv; v++) { place(m.pos, m.nor, v * 3, v, zv[v]); epais[v] = borne(typeof contour === 'function' ? contour(s) : contour === null || contour === true ? doux(s.ao, 0.3, 0.72) : +contour, 0, 1); }
  deplierContour(m, epais);
  for (let c = 0; c < nt * 3; c++) {
    const v = m.tri[c], z = m.zone[(c / 3) | 0], g = groupe[c], cle = (v * 256 + z) * 64 + g;
    let i = vus.get(cle);
    if (i === undefined) {
      i = o.pos.length / 3; vus.set(cle, i);
      const l = [m.nor[v * 3], m.nor[v * 3 + 1], m.nor[v * 3 + 2]];
      o.src.push(v); o.zone.push(z);
      o.pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); o.nor.push(...(g ? [0, 0, 0] : l)); o.lis.push(...l.map((c) => c * epais[v]));
      if (m.si) for (let k = 0; k < 4; k++) { o.si.push(m.si[v * 4 + k]); o.sw.push(m.sw[v * 4 + k]); }
    }
    if (g) { const [f, a] = F[(c / 3) | 0]; for (let k = 0; k < 3; k++) o.nor[i * 3 + k] += f[k] * a; }   // normale propre à ce côté de l'arête
    tri[c] = i;
  }
  const P = { nom, pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), lis: Float32Array.from(o.lis), col: new Float32Array(o.pos.length), zone: Uint8Array.from(o.zone), zones: nomsZ, tri };
  normaliser(P);
  const teinteO = versRgb(teinteOmbre);
  for (let i = 0; i < o.src.length; i++) {
    const a = i * 3;
    place(P.pos, P.nor, a, o.src[i], o.zone[i]);
    const f = couleurs[o.zone[i]] ?? couleurs[0], c = versRgb((typeof f === 'function' ? f(s) : f) ?? s.teinte ?? 0xcccccc), e = (1 - s.ao) * ombre;
    for (let k = 0; k < 3; k++) P.col[a + k] = borne(c[k] * (1 - e + e * teinteO[k] * 1.2), 0, 1);
  }
  if (m.si) { P.si = Uint8Array.from(o.si); P.sw = Float32Array.from(o.sw); P.os = m.os; }
  if (m.masques) P.masques = m.masques;
  return P;
}
/** Change la couleur d'une zone en gardant ombres et dégradés : recolorer(piece, 'cheveux', BRUN, ROUX). Modifie la pièce. */
export function recolorer(piece, zone, de, vers) {
  const z = piece.zones.indexOf(zone), a = versRgb(de), b = versRgb(vers), k = a.map((v, i) => b[i] / max(v, 0.004));
  if (z >= 0) for (let i = 0; i < piece.zone.length; i++) if (piece.zone[i] === z) for (let c = 0; c < 3; c++) piece.col[i * 3 + c] = min(piece.col[i * 3 + c] * k[c], 1);
  return piece;
}

// ───────────────────────── 8. Assemblage ─────────────────────────

/**
 * Fabrique une pièce complète, dans le bon ordre.
 *   nom, champ        nom et volume à mailler (ou maillage : un maillage déjà fait, voir importer et mailleMeche)
 *   maille, triangles taille des cases, nombre de triangles visé (vide = pas de simplification)
 *   symetrie          true : travaille sur une moitié et la reflète (corps, visage : dessin parfaitement symétrique)
 *   aretes            true ou angle en degrés : garde les arêtes franches (armure, boucle)      lisse : égalisation
 *   finesse           distance à laquelle on lit la normale (plus grand = éclairage plus doux ; défaut : 0,3 maille)
 *   zones             [{ nom, champ, couleur, dans }] : traits nets, dans l'ordre ; dans : noms des zones recouvertes
 *   couleur, nomZone  couleur (ou fonction) et nom du reste ; ombre, teinteOmbre, contour : voir peindre
 *   ao                volume de tout ce qui fait de l'ombre (défaut : la pièce seule ; false = sans) ; portee en mètres
 *   caches, marge     volumes qui cachent cette pièce : les triangles couverts sont retirés pour de bon
 *   masques           { nom: volume } : triangles cachés notés mais gardés, à retirer selon l'équipement porté (voir porter)
 *   importance        voir simplifier et pres
 *   poids             { os, ...options de poidsAuto } | { de: pieceDuCorpsEntier, lisse, regions } | { seul: 'head' }
 */
export function fabriquer(o) {
  const t0 = performance.now(), zones = o.zones || [], noms = [o.nomZone || 'base'], ang = o.aretes === true ? 38 : o.aretes || 0;
  let volume = o.champ ? versChamp(o.champ) : null;
  for (const z of zones) if (!noms.includes(z.nom)) noms.push(z.nom);
  let m = o.maillage ? { ...o.maillage, pos: Float32Array.from(o.maillage.pos), nor: Float32Array.from(o.maillage.nor), zone: Uint8Array.from(o.maillage.zone) }
    : volume ? mailler(volume, { maille: o.maille, lisse: o.lisse, aretes: !!ang, boite: o.boite, demi: !!o.symetrie }) : erreur('fabriquer : il manque champ ou maillage');
  if (o.maillage && o.symetrie) m = couper(m, plan([-1, 0, 0], 0));
  if (!m.tri || !m.tri.length) erreur(`fabriquer « ${o.nom} » : maillage vide (volume plus fin que la maille ?)`);
  const brut = m.tri.length / 3;
  for (const z of zones) m = tracer(m, z.champ, noms.indexOf(z.nom), z.dans && z.dans.map((n) => noms.indexOf(n)));
  if (o.caches) m = retirerCaches(m, o.caches, o.marge);
  const nor0 = m.nor;
  m = simplifier(m, { triangles: o.triangles && (o.symetrie ? o.triangles / 2 : o.triangles), importance: o.importance });
  if (volume && !ang && !o.maillage) normales(m, volume, o.finesse ?? (o.maille ?? 0.008) * 0.3); else if (ang && m.nor !== nor0) normalesFaces(m);
  if (o.symetrie) m = refleter(m);
  const w = o.poids;
  if (w) { if (w.seul) poidsUnique(m, w.seul); else if (w.de) heriter(m, w.de, w); else poidsAuto(m, w.os, { volume, ...w }); }
  if (o.masques) { m.masques = {}; for (const n in o.masques) m.masques[n] = masqueCaches(m, o.masques[n], o.marge); }
  const ombres = o.ao === false ? null : o.ao ? versChamp(o.ao) : volume;
  const couleurs = noms.map((n, i) => (i ? zones.find((z) => z.nom === n).couleur : o.couleur));
  const p = peindre(m, { couleurs, zones: noms, volume, ao: ombres && occlusion(m, ombres, { portee: o.portee }), ombre: o.ombre, teinteOmbre: o.teinteOmbre, arete: ang, contour: o.contour, nom: o.nom });
  p.stats = { brut, triangles: p.tri.length / 3, sommets: p.pos.length / 3, ms: round(performance.now() - t0) };
  return p;
}
/** Retire d'une pièce les triangles cachés par l'équipement porté : porter(corps, ['tunique', 'bottes']). */
export function porter(piece, equipement) {
  const l = equipement.map((n) => piece.masques && piece.masques[n]).filter(Boolean);
  return l.length ? filtrer(piece, Uint8Array.from({ length: piece.tri.length / 3 }, (_, t) => (l.some((q) => q[t]) ? 0 : 1))) : piece;
}
/** Réunit plusieurs pièces finies en une seule (os et zones retrouvés par leur nom ; les masques sont à appliquer avant). */
export function assembler(pieces, nom = '') {
  const os = [], zones = [], numero = (l, n) => { let i = l.indexOf(n); if (i < 0) { i = l.length; l.push(n); } return i; };
  let nv = 0, nt = 0;
  for (const p of pieces) { nv += p.pos.length / 3; nt += p.tri.length; }
  const r = { nom, pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), lis: new Float32Array(nv * 3), col: new Float32Array(nv * 3), zone: new Uint8Array(nv), si: new Uint8Array(nv * 4), sw: new Float32Array(nv * 4), tri: new Uint32Array(nt), os, zones };
  let v = 0, t = 0;
  for (const p of pieces) {
    if (!p.sw) erreur(`assembler : la pièce « ${p.nom} » n’a pas de poids d’os`);
    const cb = p.os.map((n) => numero(os, n)), cz = p.zones.map((n) => numero(zones, n)), n = p.pos.length / 3;
    for (const k of ['pos', 'nor', 'lis', 'col']) r[k].set(p[k], v * 3);
    r.sw.set(p.sw, v * 4);
    for (let i = 0; i < n * 4; i++) r.si[v * 4 + i] = p.sw[i] > 0 ? cb[p.si[i]] : 0;
    for (let i = 0; i < n; i++) r.zone[v + i] = cz[p.zone[i]];
    for (let i = 0; i < p.tri.length; i++) r.tri[t + i] = p.tri[i] + v;
    v += n; t += p.tri.length;
  }
  return r;
}
/**
 * Personnage animable en un seul maillage : même résultat que buildRig (group, mesh, bones, rest, material, outline, setFlash…).
 * os : liste au format de buildRig. pieces : une ou plusieurs pièces. opts : { outline, outlineColor, material } comme buildRig.
 */
export function creerPersonnage(os, pieces, opts = {}) {
  const liste = [], bones = {}, rest = {}, numero = {};
  for (const b of os) {
    const bone = new THREE.Bone();
    bone.name = b.name; bone.position.fromArray(b.pos);
    if (b.rot) bone.rotation.fromArray(b.rot);
    numero[b.name] = liste.length; liste.push(bone); bones[b.name] = bone;
    rest[b.name] = { pos: bone.position.clone(), quat: bone.quaternion.clone() };
    if (b.parent) (bones[b.parent] || erreur(`os « ${b.name} » : parent « ${b.parent} » inconnu`)).add(bone);
  }
  const racines = os.filter((b) => !b.parent).map((b) => bones[b.name]);
  for (const r of racines) r.updateMatrixWorld(true);
  const p = assembler([pieces].flat()), vers = p.os.map((n) => numero[n] ?? erreur(`os « ${n} » absent du squelette`));
  const geo = new THREE.BufferGeometry(), F = (n, a, k) => geo.setAttribute(n, new THREE.BufferAttribute(a, k));
  F('position', p.pos, 3); F('normal', p.nor, 3); F('aSmooth', p.lis, 3); F('color', p.col, 3);
  F('skinIndex', p.si.map((i) => vers[i]), 4); F('skinWeight', p.sw, 4);
  geo.setIndex(new THREE.BufferAttribute(p.pos.length / 3 < 65536 ? Uint16Array.from(p.tri) : p.tri, 1));
  geo.computeBoundingSphere();
  const material = characterMaterial(opts.material), mesh = new THREE.SkinnedMesh(geo, material), group = new THREE.Group(), skeleton = new THREE.Skeleton(liste);
  for (const r of racines) mesh.add(r);
  mesh.bind(skeleton);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  let outline = null;
  if (opts.outline !== false) {
    outline = new THREE.SkinnedMesh(geo, outlineMaterial({ width: opts.outline || 0.02, color: opts.outlineColor }));
    outline.bind(skeleton, mesh.bindMatrix);
    outline.frustumCulled = false;
    group.add(outline);
  }
  return {
    group, mesh, bones, rest, material, outline, piece: p,
    setFlash(v) { material.userData.flash.value = v; },
    setDissolve(v) { material.userData.dissolve.value = v; if (outline) outline.material.userData.dissolve.value = v; },
    dispose() { geo.dispose(); material.dispose(); if (outline) outline.material.dispose(); skeleton.dispose(); },
  };
}

// ── Forme compacte ──
// 'PSC1', longueur de l'en-tête, en-tête JSON, puis tableaux d'octets rangés par plans (se compressent bien) :
// positions au dixième de millimètre en différences, normales sur 2 octets, couleurs sRGB, os et poids sur 1 octet.

const zig = (v) => ((v << 1) ^ (v >> 31)) & 0xffff, zag = (v) => (v >>> 1) ^ -(v & 1);
/** Normale → 2 octets (octaèdre déplié), et retour. */
function plierN(x, y, z) {
  const s = abs(x) + abs(y) + abs(z) || 1; let u = x / s, v = y / s;
  if (z < 0) [u, v] = [(1 - abs(v)) * (u < 0 ? -1 : 1), (1 - abs(u)) * (v < 0 ? -1 : 1)];
  return [round((u * 0.5 + 0.5) * 254), round((v * 0.5 + 0.5) * 254)];
}
function deplierN(a, b, out, o) {
  let u = (a / 254) * 2 - 1, v = (b / 254) * 2 - 1; const z = 1 - abs(u) - abs(v);
  if (z < 0) [u, v] = [(1 - abs(v)) * (u < 0 ? -1 : 1), (1 - abs(u)) * (v < 0 ? -1 : 1)];
  const l = hypot(u, v, z) || 1; out[o] = u / l; out[o + 1] = v / l; out[o + 2] = z / l;
}
/** Range triangles et sommets par voisinage : les différences deviennent petites, et la carte graphique va plus vite. */
function ranger(p) {
  const nt = p.tri.length / 3, cle = new Float64Array(nt), nv = p.pos.length / 3;
  const entrelace = (v) => { let r = 0; for (let b = 0; b < 8; b++) r += ((v >> b) & 1) * 8 ** b; return r; };
  let b = [Infinity, Infinity, Infinity, -Infinity];
  for (let i = 0; i < nv * 3; i++) { b[i % 3] = min(b[i % 3], p.pos[i]); }
  for (let i = 0; i < nv * 3; i++) b[3] = max(b[3], p.pos[i] - b[i % 3]);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) cle[t] += entrelace(floor((((p.pos[p.tri[t * 3] * 3 + k] + p.pos[p.tri[t * 3 + 1] * 3 + k] + p.pos[p.tri[t * 3 + 2] * 3 + k]) / 3 - b[k]) / (b[3] || 1)) * 255)) * 2 ** k;
  const ordre = Array.from({ length: nt }, (_, i) => i).sort((x, y) => cle[x] - cle[y]), tri = new Uint32Array(nt * 3);
  ordre.forEach((t, i) => { for (let c = 0; c < 3; c++) tri[i * 3 + c] = p.tri[t * 3 + c]; });
  const masques = p.masques && Object.fromEntries(Object.entries(p.masques).map(([n, q]) => [n, Uint8Array.from(ordre, (t) => q[t])]));
  return filtrer({ ...p, tri, masques }, new Uint8Array(nt).fill(1));
}
/** Pièce → octets. pas : précision des positions en mètres. range : false garde l'ordre des sommets et des triangles (deux pièces faites pareil restent comparables). */
export function serialiser(piece, pas = 1e-4, { range = true } = {}) {
  const p = range ? ranger(piece) : filtrer(piece, new Uint8Array(piece.tri.length / 3).fill(1)), nv = p.pos.length / 3, nt = p.tri.length / 3, o = [Infinity, Infinity, Infinity];
  if (nv > 65535) erreur('serialiser : plus de 65 535 sommets');
  for (let i = 0; i < nv * 3; i++) o[i % 3] = min(o[i % 3], p.pos[i]);
  for (let k = 0; k < 3; k++) o[k] = floor(o[k] / pas) * pas;   // grille commune à toutes les pièces : gauche et droite restent des reflets exacts
  const plans = [], plan8 = (n, f) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = f(i); plans.push(a); };
  const plan16 = (n, f) => { const v = new Uint16Array(n); for (let i = 0; i < n; i++) v[i] = f(i); plan8(n, (i) => v[i] & 255); plan8(n, (i) => v[i] >> 8); };
  for (let k = 0; k < 3; k++) { let av = 0; plan16(nv, (i) => { const q = round((p.pos[i * 3 + k] - o[k]) / pas), d = q - av; av = q; return zig(d); }); }
  // les octets des normales et des couleurs sont aussi des différences avec le sommet d'avant
  const suite = (f) => { let av = 0; plan8(nv, (i) => { const q = f(i), d = (q - av) & 255; av = q; return d; }); };
  const N = Array.from({ length: nv }, (_, i) => plierN(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2])), L = Array.from({ length: nv }, (_, i) => plierN(p.lis[i * 3], p.lis[i * 3 + 1], p.lis[i * 3 + 2]));
  suite((i) => N[i][0]); suite((i) => N[i][1]);
  // aSmooth : épaisseur du contour, puis sa direction seulement là où elle diffère de la normale (arêtes franches)
  const ep = Uint8Array.from({ length: nv }, (_, i) => round(hypot(p.lis[i * 3], p.lis[i * 3 + 1], p.lis[i * 3 + 2]) * 255));
  const autre = Uint8Array.from(ep, (e, i) => (e && abs(L[i][0] - N[i][0]) + abs(L[i][1] - N[i][1]) >= 2 ? 1 : 0)), G = L.filter((_, i) => autre[i]);
  plan8(nv, (i) => ep[i]); plan8(nv, (i) => autre[i]);
  plan8(G.length, (i) => G[i][0]); plan8(G.length, (i) => G[i][1]);
  for (let k = 0; k < 3; k++) suite((i) => round(versSrgb(p.col[i * 3 + k]) * 255));
  plan8(nv, (i) => p.zone[i]);
  if (p.sw) {
    // poids sur 255 ; le dernier se déduit des autres, la somme est donc toujours juste
    const Q = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) { let r = 255; for (let k = 3; k > 0; k--) { Q[i * 4 + k] = min(round(p.sw[i * 4 + k] * 255), r); r -= Q[i * 4 + k]; } Q[i * 4] = r; }
    for (let k = 0; k < 4; k++) plan8(nv, (i) => (Q[i * 4 + k] ? p.si[i * 4 + k] : 0));
    for (let k = 1; k < 4; k++) plan8(nv, (i) => Q[i * 4 + k]);
  }
  let haut = 0;
  plan16(nt * 3, (i) => { const d = haut - p.tri[i]; if (d === 0) haut++; return d; });   // 0 = sommet jamais vu
  const mq = Object.keys(p.masques || {});
  for (const n of mq) plan8(ceil(nt / 8), (i) => { let b = 0; for (let k = 0; k < 8; k++) if (p.masques[n][i * 8 + k]) b |= 1 << k; return b; });
  const tete = new TextEncoder().encode(JSON.stringify({ nom: p.nom, nv, nt, ng: G.length, o, pas, os: p.sw ? p.os : null, zones: p.zones, masques: mq }));
  const out = new Uint8Array(8 + tete.length + plans.reduce((s, a) => s + a.length, 0));
  out.set([80, 83, 67, 49, tete.length & 255, (tete.length >> 8) & 255, (tete.length >> 16) & 255, 0]); out.set(tete, 8);
  let c = 8 + tete.length;
  for (const a of plans) { out.set(a, c); c += a.length; }
  return out;
}
/** Octets → pièce, prête pour creerPersonnage, assembler, porter ou recolorer. */
export function lire(octets) {
  const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  if (b[0] !== 80 || b[1] !== 83 || b[2] !== 67 || b[3] !== 49) erreur('lire : ce n’est pas une pièce');
  const lt = b[4] | (b[5] << 8) | (b[6] << 16), e = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + lt))), { nv, nt } = e;
  let c = 8 + lt;
  const prend = (n) => { const a = b.subarray(c, c + n); c += n; return a; };
  const p = { nom: e.nom, pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), lis: new Float32Array(nv * 3), col: new Float32Array(nv * 3), zone: null, zones: e.zones, tri: new Uint32Array(nt * 3) };
  for (let k = 0; k < 3; k++) { const lo = prend(nv), hi = prend(nv); let v = 0; for (let i = 0; i < nv; i++) { v += zag(lo[i] | (hi[i] << 8)); p.pos[i * 3 + k] = e.o[k] + v * e.pas; } }
  const suite = () => { const a = prend(nv), r = new Uint8Array(nv); let v = 0; for (let i = 0; i < nv; i++) { v = (v + a[i]) & 255; r[i] = v; } return r; };
  const n0 = suite(), n1 = suite(), ep = prend(nv), autre = prend(nv), g0 = prend(e.ng), g1 = prend(e.ng);
  for (let i = 0, g = 0; i < nv; i++) {
    deplierN(n0[i], n1[i], p.nor, i * 3);
    if (autre[i]) { deplierN(g0[g], g1[g], p.lis, i * 3); g++; } else for (let k = 0; k < 3; k++) p.lis[i * 3 + k] = p.nor[i * 3 + k];
    for (let k = 0; k < 3; k++) p.lis[i * 3 + k] *= ep[i] / 255;
  }
  const lin = Float32Array.from({ length: 256 }, (_, i) => versLin(i / 255));
  for (let k = 0; k < 3; k++) { const a = suite(); for (let i = 0; i < nv; i++) p.col[i * 3 + k] = lin[a[i]]; }
  p.zone = prend(nv).slice();
  if (e.os) {
    p.os = e.os; p.si = new Uint8Array(nv * 4); p.sw = new Float32Array(nv * 4);
    for (let k = 0; k < 4; k++) { const a = prend(nv); for (let i = 0; i < nv; i++) p.si[i * 4 + k] = a[i]; }
    const R = new Uint8Array(nv).fill(255);
    for (let k = 1; k < 4; k++) { const a = prend(nv); for (let i = 0; i < nv; i++) { p.sw[i * 4 + k] = a[i] / 255; R[i] -= a[i]; } }
    for (let i = 0; i < nv; i++) p.sw[i * 4] = R[i] / 255;
  }
  const lo = prend(nt * 3), hi = prend(nt * 3);
  for (let i = 0, h = 0; i < nt * 3; i++) { const d = lo[i] | (hi[i] << 8); p.tri[i] = h - d; if (d === 0) h++; }
  if (e.masques.length) { p.masques = {}; for (const n of e.masques) { const a = prend(ceil(nt / 8)); p.masques[n] = Uint8Array.from({ length: nt }, (_, t) => (a[t >> 3] >> (t & 7)) & 1); } }
  return p;
}
const flux = async (octets, f) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(f)).arrayBuffer());
/** Compresse / décompresse des octets (asynchrone ; Node 18+ et navigateurs récents). */
export const compresser = (octets) => flux(octets, new CompressionStream('deflate-raw'));
export const decompresser = (octets) => flux(octets, new DecompressionStream('deflate-raw'));
/** Octets ↔ texte base64, pour les ranger dans un fichier .js. */
export function enTexte(octets) { let s = ''; for (let i = 0; i < octets.length; i += 8192) s += String.fromCharCode(...octets.subarray(i, i + 8192)); return btoa(s); }
export const depuisTexte = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
