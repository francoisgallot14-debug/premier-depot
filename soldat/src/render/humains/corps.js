// Le corps : squelette à la bonne carrure, traits du visage, et assemblage de toutes les pièces en un seul maillage.
import * as THREE from 'three';
import { lisse } from './lecture.js';

// ───────── Carrure ─────────
// Par os : [échelle x, y, z autour de l'os, déplacement x (vers l'extérieur), y]. Le corps, la tenue et ce qui s'y accroche suivent le même mélange d'os.
const tronc = (l, p) => ({ pelvis: [l, 1, p], spine_01: [l, 1, p], spine_02: [l, 1, p], spine_03: [l, 1, p] });
const CARRURES = {
  fine: { ...tronc(0.935, 0.93), neck_01: [0.95, 1, 0.95], clavicle: [1, 0.96, 0.95, -0.012], upperarm: [1, 0.89, 0.89, -0.013], lowerarm: [1, 0.92, 0.92, -0.013], hand: [1, 1, 1, -0.013], thigh: [0.92, 1, 0.93, -0.004], calf: [0.94, 1, 0.94, -0.004], foot: [1, 1, 1, -0.004] },
  large: { ...tronc(1.085, 1.1), neck_01: [1.09, 1, 1.08], clavicle: [1, 1.05, 1.08, 0.016], upperarm: [1, 1.15, 1.15, 0.022], lowerarm: [1, 1.1, 1.1, 0.022], hand: [1.03, 1.03, 1.03, 0.022], thigh: [1.08, 1, 1.08, 0.006], calf: [1.07, 1, 1.07, 0.006], foot: [1.03, 1, 1.02, 0.006] },
};
const DOIGT = /^(index|middle|ring|pinky|thumb)_/;
/** Pour chaque os : [ex, ey, ez, px, py, pz] tel que point → point × e + p (au repos, bras en croix). null : rien à changer. */
function carrureDe(banque, genre, carrure) {
  const R = CARRURES[carrure]; if (!R) return null; const T = new Float32Array(banque.os.length * 6);
  banque.os.forEach(([nom], i) => {
    const cote = nom.endsWith('_l') ? 1 : nom.endsWith('_r') ? -1 : 0, court = DOIGT.test(nom) ? 'hand' : /^cape/.test(nom) ? 'spine_03' : /^ball/.test(nom) ? 'foot' : nom.replace(/_[lr]$/, ''), r = R[nom] || R[court] || [1, 1, 1];
    const c = court === 'hand' ? place(banque, genre, `hand_${cote > 0 ? 'l' : 'r'}`) : court === 'foot' ? place(banque, genre, `foot_${cote > 0 ? 'l' : 'r'}`) : court === 'spine_03' ? place(banque, genre, 'spine_03') : place(banque, genre, nom), t = [(r[3] || 0) * cote, r[4] || 0, 0];
    if (!cote) c[0] = 0; for (let k = 0; k < 3; k++) { T[i * 6 + k] = r[k]; T[i * 6 + 3 + k] = c[k] * (1 - r[k]) + t[k]; }
  });
  return T;
}
/** Où se trouve un os au repos (avant la carrure). */
export function place(banque, genre, nom) { const i = banque.os.findIndex((o) => o[0] === nom), n = banque.corps[genre].monde.length; return i < n ? banque.corps[genre].monde[i].slice(9, 12) : [...banque.corps[genre].ajouts[i - n]]; }

// ───────── Visage ─────────
// Chaque trait est un petit déplacement local : [de, vers l'extérieur x, haut y (cm sous ou sur les yeux), avant z (cm devant l'œil), rayon (cm), dx, dy, dz (mm), des deux côtés ?].
// Repère : milieu du visage, hauteur des yeux. Les mêmes chiffres valent pour l'homme et la femme (à quelques millimètres près) : bout du nez à y −4, z 4,8 ; lèvres à y −6,6 et −8,5, z 2,8 ; menton à y −11.
const TRAITS = {
  visage: {
    ovale: [], rond: [[5.8, -5.5, 0, 4.4, 5, 0, 1.5, 1], [0, -11.2, 2.5, 3.6, 0, 3.5, 0]], carre: [[5.6, -8.2, 0, 3.6, 6, -3, 1.5, 1], [2, -11, 3, 2.6, 4, -1, 1, 1]], long: [[0, -11.2, 2.5, 4.2, 0, -7, 0], [5.8, -4.5, 0, 4.4, -3, 0, 0, 1], [0, -7.4, 5, 3.4, 0, -2, 0]],
    anguleux: [[5.9, -3, 1.5, 2.6, 3.6, 1.5, 2.5, 1], [4.8, -6.6, 1.5, 2.8, -4.5, 0, -2, 1], [0, -11.4, 3.5, 2.6, 0, -2, 3]], coeur: [[5.2, -8, 0, 4.2, -6, 1.5, 0, 1], [0, -11.4, 2.8, 2.6, 0, -2.5, 1], [5.8, -2.2, 1, 3, 2, 0, 0.5, 1]],
  },
  nez: { petit: [[0, -4.2, 4.8, 2.4, 0, 2.8, -4.6]], droit: [], large: [[1.5, -4.7, 3.2, 1.7, 4.8, 0, 0.6, 1], [0, -4.6, 4.8, 1.7, 0, -0.6, 0.6]], busque: [[0, -2.4, 3.4, 1.9, 0, 0.6, 5.2], [0, -4.4, 4.8, 1.6, 0, -3.8, 1]] },
  bouche: { fine: [[0, -6.6, 2.9, 2, 0, -2.2, -1.6], [0, -8.5, 2.7, 2, 0, 2.8, -2.2], [2.4, -7.4, 1.8, 1.6, -2.4, 0, 0, 1]], pleine: [[0, -6.6, 2.9, 2.1, 0, 2, 2.6], [0, -8.5, 2.7, 2.2, 0, -2.2, 3.6]], large: [[2.5, -7.4, 1.9, 2.1, 6.4, 0.4, 0, 1]], souriante: [[2.6, -7.3, 1.9, 1.7, 3, 6.6, -0.6, 1], [3.7, -5, 1.8, 2.3, 1, 2.2, 2.2, 1], [0, -7.4, 2.8, 1.5, 0, -1, 0]] },
  yeux: { ronds: [[3.4, 0.9, 1.4, 1.3, 0, 0.9, 0, 1]], amande: [[5, 0.4, 0.8, 1.5, 1, 2, 0, 1], [3.4, -0.9, 1.4, 1.3, 0, 0.9, 0, 1]], tombants: [[5, 0.2, 0.8, 1.7, 0.8, -2.2, 0, 1], [4.6, 1.2, 1.2, 1.4, 0, -1.2, 0, 1]], plisses: [[3.4, 1, 1.4, 1.5, 0, -2.6, 0.6, 1], [3.4, -1, 1.4, 1.5, 0, 1.7, 0.4, 1]] },
};
// sourcils : [épaisseur, angle (rad, bout extérieur vers le haut), arc (mm), hauteur (mm)]
const SOURCILS = { fins: [0.62, 0, 0, 0.6], droits: [0.92, -0.08, -1, -0.4], arques: [0.85, 0.05, 2.6, 0.8], epais: [1.5, 0, 0, -0.6] };
function traitsDe(banque, genre, perso) {
  const { niveau, centre } = banque.corps[genre].oeil, L = []; for (const r in TRAITS) for (const [x, y, z, ray, dx, dy, dz, deux] of TRAITS[r][perso[r]] || []) for (const s of deux ? [1, -1] : [1]) L.push([x * s / 100, niveau + y / 100, centre[2] + z / 100, ray / 100, dx * s / 1000, dy / 1000, dz / 1000]);
  return L;
}

// ───────── Assemblage ─────────
const I0 = new Float32Array(12);
/**
 * Fond toutes les pièces en une géométrie. liste : [{ p (pièce de la banque), rangee, os (remplace l'os « arme »), leger, gonfle (m), visage (bool), cheveux ([ex, ey, ez, px, py, pz]),
 *   avance ([x, y, z]), coude ([y, k] : au-dessous, allongé ou raccourci), effile, col ({ y, z, rx, rz, gorge } : le cou rentre dans ce col), sans (triangle caché ? f(ax, ay, az…)), mollet ({ y, r }) , sourcils }].
 */
export function assemble(banque, genre, perso, liste) {
  let n = 0, nt = 0; for (const e of liste) { e.tri = e.leger ? e.p.tri2 : e.p.tri; if (e.sans) e.tri = filtre(e.p, e.tri, e.sans); n += e.p.n; nt += e.tri.length; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), lis = new Int8Array(n * 4), uv = new Uint16Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), rg = new Uint8Array(n * 4), tri = new (n > 65535 ? Uint32Array : Uint16Array)(nt), neuf = new Int32Array(4096);
  const T = carrureDe(banque, genre, perso.carrure), F = traitsDe(banque, genre, perso), numArme = banque.os.findIndex((o) => o[0] === 'arme'), numBassin = banque.os.findIndex((o) => o[0] === 'pelvis'), cuisses = ['thigh_l', 'thigh_r'].map((n) => banque.os.findIndex((o) => o[0] === n)), oeil = banque.corps[genre].oeil; let v = 0, t = 0;
  for (const e of liste) {
    const { p } = e, S = lisse(p), P = p.pos, debut = v, table = p.n > neuf.length ? new Int32Array(p.n) : neuf; table.fill(-1, 0, p.n); const sour = e.sourcils && SOURCILS[perso.sourcils], cape = /\/cape\//.test(p.nom);
    for (let k = 0; k < e.tri.length; k++) {
      const i = e.tri[k]; let j = table[i];
      if (j < 0) {
        table[i] = j = v++; let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const nx = p.nor[i * 3], ny = p.nor[i * 3 + 1], nz = p.nor[i * 3 + 2];
        if (sour) { const c = x > 0 ? 1 : -1, dx = Math.abs(x) - 0.034, my = oeil.niveau + 0.0175, dy = (y - my) * sour[0]; y = my + dy + dx * Math.sin(sour[1]) + sour[2] / 1000 * (1 - (dx / 0.02) ** 2) + sour[3] / 1000; x = c * (0.034 + dx); z += 0.0012 * (sour[0] - 0.8); }
        if (e.rentre && y > e.rentre) z += 0.032 * Math.min(1, (y - e.rentre) / 0.07);       // le haut d'une cape sous une étole
        if (e.avance) { x += e.avance[0]; y += e.avance[1]; z += e.avance[2]; }
        if (e.coude && y < e.coude[0]) { const d = e.coude[0] - y, k = d * (e.coude[1] - 1); y -= k; if (e.effile) { const f = 1 - e.effile * Math.min(1, d / 0.06); x *= f; z += k * 0.12; } }
        if (e.cheveux) { const c = e.cheveux; x = x * c[0] + c[3]; y = y * c[1] + c[4]; z = z * c[2] + c[5]; }
        if (e.visage) for (const f of F) { const a = (x - f[0]) / f[3], b = (y - f[1]) / f[3], c = (z - f[2]) / f[3], d = a * a + b * b + c * c; if (d < 1) { const w = (1 - d) * (1 - d); x += f[4] * w; y += f[5] * w; z += f[6] * w; } }
        if (e.col && y < e.col.y + 0.02 && z < e.col.z + 0.02) { const c = e.col, d = Math.hypot(x / c.rx, Math.min(0, z - c.z) / c.rz); if (d > 1) { const w = Math.min(1, (c.y + 0.02 - y) / 0.02), k = 1 + (1 / d - 1) * w; x *= k; if (z < c.z) z = c.z + (z - c.z) * k; } }
        // devant, la gorge rentre aussi derrière le col (sans toucher au menton, plus loin de l'axe)
        if (e.col && z >= e.col.z && y < e.col.y - 0.009) { const c = e.col, dz = z - c.z, r = Math.hypot(x, dz), but = c.gorge + 0.005 * Math.abs(x) / r + Math.max(0, c.y - 0.074 - y) * 1.5; if (r > but && (r < 0.085 || y < c.y - 0.03)) { const k = 1 + (but / r - 1) * Math.min(1, (c.y - 0.009 - y) / 0.02); x *= k; z = c.z + dz * k; } }
        const basque = e.taille && y < e.taille[0]; if (basque) { const d = (e.taille[0] - y) / 0.045, k = 1 - 0.13 * Math.min(1.9, d); x *= k; z = -0.02 + (z + 0.02) * k; y -= e.taille[1] * Math.min(1, d); }   // les basques d'une veste rentrent sous la jupe, et ne suivent plus les cuisses
        if (e.hanches && y > e.hanches - 0.17) { const k = 1 - 0.2 * Math.min(1, (y - e.hanches + 0.17) / 0.1); x *= k; z = -0.02 + (z + 0.02) * k; }   // la culotte aussi
        if (e.mollet) { const s = x > 0 ? 1 : -1, dx = x * s - e.mollet.x, dz = z - e.mollet.z, r = Math.hypot(dx, dz), but = e.mollet.r + Math.max(0, y - e.mollet.y) * e.mollet.pente; if (r > but) { const k2 = but / r; x = s * (e.mollet.x + dx * k2); z = e.mollet.z + dz * k2; } }
        if (e.gonfle) { x += S[i * 3] * e.gonfle; y += S[i * 3 + 1] * e.gonfle; z += S[i * 3 + 2] * e.gonfle; }
        for (let k2 = 0; k2 < 4; k2++) { const b = p.si[i * 4 + k2]; si[j * 4 + k2] = e.os !== undefined && b === numArme ? e.os : basque && cuisses.includes(b) ? numBassin : b; sw[j * 4 + k2] = p.sw[i * 4 + k2]; }
        if (T && !e.objet) {
          const M = I0.fill(0); for (let k2 = 0; k2 < 4; k2++) { const w = p.sw[i * 4 + k2] / 255; if (w) { const b = p.si[i * 4 + k2] * 6; for (let q = 0; q < 6; q++) M[q] += T[b + q] * w; } }
          x = x * M[0] + M[3]; y = y * M[1] + M[4]; z = z * M[2] + M[5];
        }
        pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z; nor[j * 3] = nx; nor[j * 3 + 1] = ny; nor[j * 3 + 2] = nz; const z0 = p.zone ? p.zone[i] : 0, fin = e.tissu === 1 && nx * x + nz * (z + 0.035) < 0 ? 0 : e.visage && z > 0.05 && y > oeil.niveau - 0.092 && (y < oeil.niveau - 0.02 ? Math.abs(x) < 0.042 : y < oeil.niveau + 0.02 && Math.abs(x) < 0.02) ? 0 : e.visage && y < oeil.niveau - 0.155 ? 0 : cape && (e.leger || (y < 1.36 && nx * S[i * 3] + ny * S[i * 3 + 1] + nz * S[i * 3 + 2] > 0.8)) ? 0 : (e.trait ?? 1) * (z0 & 8 ? 0.35 : 1);   // pas de contour autour du nez, au coin des lèvres ni dans le col ; à la cape, seulement sur les bords (ses deux faces se croisent quand elle plie), et pas du tout sur les figurants
        for (let q = 0; q < 3; q++) lis[j * 4 + q] = S[i * 3 + q] * 127 * fin;
        uv[j * 2] = p.uv[i * 2]; uv[j * 2 + 1] = p.uv[i * 2 + 1]; rg[j * 4] = e.rangee; rg[j * 4 + 1] = z0 & 7; rg[j * 4 + 2] = e.tissu || 0;
      }
      tri[t++] = j;
    }
    e.compte = v - debut;
  }
  const g = new THREE.BufferGeometry(), A = (nom, a, k, norme) => g.setAttribute(nom, new THREE.BufferAttribute(a, k, norme));
  A('position', pos.slice(0, v * 3), 3); A('normal', nor.slice(0, v * 3), 3); A('aSmooth', lis.slice(0, v * 4), 4, true); A('uv', uv.slice(0, v * 2), 2, true); A('skinIndex', si.slice(0, v * 4), 4); A('skinWeight', sw.slice(0, v * 4), 4, true); A('aRangee', rg.slice(0, v * 4), 4);
  g.setIndex(new THREE.BufferAttribute(tri, 1)); return g;
}
function filtre(p, tri, sans) { const r = []; for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2]; if (!(sans(p.pos, a * 3) && sans(p.pos, b * 3) && sans(p.pos, c * 3))) r.push(a, b, c); } return r; }

// ───────── Squelette ─────────
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Vector3();
/** Crée les os une fois ; `regle` les remet ensuite au repos pour un autre genre ou une autre carrure, sans changer d'objets. */
export function squelette(banque) {
  const bones = banque.os.map(([nom]) => { const b = new THREE.Bone(); b.name = nom; return b; }), os = Object.fromEntries(bones.map((b) => [b.name, b])); banque.os.forEach(([, parent], i) => parent && os[parent].add(bones[i]));
  const inverses = bones.map(() => new THREE.Matrix4()), S = new THREE.Skeleton(bones, inverses), monde = bones.map(() => new THREE.Matrix4());
  const repos = Object.fromEntries(bones.map((b) => [b.name, { p: new THREE.Vector3(), q: new THREE.Quaternion(), lp: new THREE.Vector3(), lq: new THREE.Quaternion() }]));
  function regle(genre, carrure) {
    const T = carrureDe(banque, genre, carrure), C = banque.corps[genre];
    banque.os.forEach(([nom, parent], i) => {
      const w = C.monde[i], r = repos[nom]; if (w) monde[i].set(w[0], w[3], w[6], w[9], w[1], w[4], w[7], w[10], w[2], w[5], w[8], w[11], 0, 0, 0, 1); else monde[i].makeTranslation(...C.ajouts[i - C.monde.length]);
      monde[i].decompose(r.p, r.q, _e); if (T) r.p.set(r.p.x * T[i * 6] + T[i * 6 + 3], r.p.y * T[i * 6 + 1] + T[i * 6 + 4], r.p.z * T[i * 6 + 2] + T[i * 6 + 5]); monde[i].compose(r.p, r.q, _e.set(1, 1, 1));
      if (parent) { _m.copy(monde[bones.indexOf(os[parent])]).invert().multiply(monde[i]).decompose(r.lp, r.lq, _e); } else { r.lp.copy(r.p); r.lq.copy(r.q); }
    });
    remet(); for (let i = 0; i < bones.length; i++) inverses[i].copy(monde[i]).invert();
  }
  function remet() { for (const b of bones) { const r = repos[b.name]; b.position.copy(r.lp); b.quaternion.copy(r.lq); b.scale.set(1, 1, 1); } }
  /** Déplace le repos d'un os ajouté (arme, bouclier…) : p, q dans le monde au repos. */
  function pose(nom, p, q) { const i = bones.indexOf(os[nom]), r = repos[nom], par = monde[bones.indexOf(os[nom].parent)]; r.p.copy(p); r.q.copy(q); monde[i].compose(p, q, _e.set(1, 1, 1)); inverses[i].copy(monde[i]).invert(); _m.copy(par).invert().multiply(monde[i]).decompose(r.lp, r.lq, _e); os[nom].position.copy(r.lp); os[nom].quaternion.copy(r.lq); }
  return { skeleton: S, os, repos, regle, remet, pose, racine: bones[0], _p, _q };
}

const MAILLE = 0.06;       // m : deux points de la carte d'ombres (32 m sur 1024 points, voir scene.js)
/**
 * Ajoute au bout des triangles ceux d'une silhouette bien plus légère, pour la carte d'ombres : dans chaque petit cube, les points d'un même os n'en font plus qu'un.
 * Les doigts suivent la main, les yeux et la bouche la tête ; ce qu'on tient, plus mince, garde un grain plus fin. Les sommets sont les mêmes, donc le corps bouge pareil. os : ceux de la banque. Rend { plein, ombre } : combien d'indices pour le dessin, puis combien pour l'ombre.
 */
export function silhouette(g, os) {
  const num = (nom) => os.findIndex((o) => o[0] === nom), de = os.map(([nom], i) => (/^(index|middle|ring|pinky|thumb)_/.test(nom) ? num(`hand_${/_r$|_r_/.test(nom) ? 'r' : 'l'}`) : /^(oeil|paupiere|sourcil|bouche)_/.test(nom) ? num('Head') : i)), grain = os.map(([nom]) => (/^(arme|bouclier|corde|arc_|fleche)/.test(nom) ? MAILLE / 3 : MAILLE));
  const P = g.attributes.position.array, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, tri = g.index.array, n = P.length / 3, cubes = new Map(), rep = new Int32Array(n), vus = new Set(), l = [];
  const rang = (v, k) => Math.floor(v / k) + 256;
  for (let i = 0; i < n; i++) {
    let o = I[i * 4], w = W[i * 4]; for (let q = 1; q < 4; q++) if (W[i * 4 + q] > w) { w = W[i * 4 + q]; o = I[i * 4 + q]; }
    const m = grain[o], k = ((rang(P[i * 3], m) * 512 + rang(P[i * 3 + 1], m)) * 512 + rang(P[i * 3 + 2], m)) * 256 + de[o], r = cubes.get(k);
    if (r === undefined) cubes.set(k, i); rep[i] = r ?? i;
  }
  for (let t = 0; t < tri.length; t += 3) {
    let a = rep[tri[t]], b = rep[tri[t + 1]], c = rep[tri[t + 2]]; if (a === b || b === c || a === c) continue;
    if (b < a && b < c) [a, b, c] = [b, c, a]; else if (c < a) [a, b, c] = [c, a, b];       // le même triangle, dans le même sens : une seule fois
    const k = (a * 65536 + b) * 65536 + c; if (vus.has(k)) continue; vus.add(k); l.push(a, b, c);
  }
  const tout = new tri.constructor(tri.length + l.length); tout.set(tri); tout.set(l, tri.length);
  g.index = new THREE.BufferAttribute(tout, 1); g.setDrawRange(0, tri.length);
  return { plein: tri.length, ombre: l.length };
}
