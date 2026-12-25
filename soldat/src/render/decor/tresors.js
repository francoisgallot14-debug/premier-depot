// Ce qu'on ouvre et ce qu'on ramasse : coffres (petit et rare) et objets posés au sol.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { shared } from '../materials.js';
import { Pate, teinte, sin, cos, PI, min, hypot, doux, mel, fois } from './outils.js';
import { plan, bloc, rondin, disque, tour, surface, caillou } from './menuiserie.js';
import { petiteLanterne, embleme } from './accessoires.js';
import { OMBRE_SIMPLE } from './ombres.js';

/** Les deux coffres. l, p, h : dimensions (m) ; caisse : hauteur sous le couvercle ; bois, fer, or : couleurs. */
const COFFRES = {
  petit: { l: 0.98, p: 0.64, caisse: 0.42, bois: 0x8a5a36, fer: 0x5a5f6b, or: 0xe0a742, tresor: 0xffcf5a, genre: 'coffre' },
  rare: { l: 1.18, p: 0.78, caisse: 0.52, bois: 0x3d4f7c, fer: 0xd8c08a, or: 0xf6d987, tresor: 0xbfe0ff, genre: 'coffre_rare' },
};
const OUVERT = -1.95;            // angle du couvercle ouvert (radians)

function geosCoffre(K) {
  const bas = new Pate(), haut = new Pate(), { l, p, caisse: h } = K, [bois, fer, or, tres] = [K.bois, K.fer, K.or, K.tresor].map(teinte), ombre = fois(bois, 0.35), e = 0.05;
  for (let k = 0; k < 3; k++) { const y = 0.06 + (k + 0.5) * (h - 0.06) / 3, H = (h - 0.06) / 3 - 0.008, c = fois(bois, 0.9 + 0.12 * k); for (const g of [1, -1]) { bloc(bas, [0, y, g * (p / 2 - e / 2)], [l - 0.04, H, e], c, { b: 0.012 }); bloc(bas, [g * (l / 2 - e / 2), y, 0], [e, H, p - 0.1], fois(c, 0.94), { b: 0.012 }); } }
  bloc(bas, [0, 0.05, 0], [l + 0.02, 0.10, p + 0.02], fois(bois, 0.6), { b: 0.02 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) bloc(bas, [x * (l / 2 - 0.03), h / 2 + 0.01, z * (p / 2 - 0.03)], [0.11, h + 0.02, 0.11], fer, { b: 0.02, nature: 4 });
  for (const x of [-0.24, 0.24]) for (const g of [1, -1]) bloc(bas, [x * l, h / 2, g * (p / 2 + 0.005)], [0.085, h, 0.025], fer, { b: 0.008, nature: 4 });
  // dedans : l'ombre, puis un tas qui brille
  plan(bas, [[-l / 2 + e, 0.12, -p / 2 + e], [l / 2 - e, 0.12, -p / 2 + e], [l / 2 - e, 0.12, p / 2 - e], [-l / 2 + e, 0.12, p / 2 - e]], [0, -1, 0], ombre, 6);
  const rng = createRng(5 + Math.round(l * 10));
  for (let k = 0; k < 16; k++) { const x = rng.range(-0.36, 0.36) * l, z = rng.range(-0.32, 0.32) * p, y = h * (0.62 + 0.22 * (1 - hypot(x, z) * 1.6)); disque(bas, [x, y, z], [rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)], 0.075, 7, fois(tres, rng.range(0.7, 1.05)), 0, 5); }
  surface(bas, 6, 5, (u, v) => { const x = (u * 2 - 1), z = v * 2 - 1; return [x * (l / 2 - e), h * (0.52 + 0.24 * (1 - x * x) * (1 - z * z)), z * (p / 2 - e)]; }, (u, v) => fois(tres, 0.45 + 0.25 * ((u * 6 + v * 5) % 1)), { nature: 5 });
  // couvercle bombé : tourne autour de la charnière, à l'arrière en haut
  const N = 7, R = p / 2, F = 0.62, arc = (k, r, x) => { const a = (k / N) * PI; return [x, sin(a) * r * F, R - cos(a) * r]; };
  for (let k = 0; k < N; k++) for (const [r, sens, c0] of [[R, 0, bois], [R - 0.045, 9, ombre]]) plan(haut, [arc(k + 0.03, r, -l / 2 + 0.02), arc(k + 0.03, r, l / 2 - 0.02), arc(k + 0.97, r, l / 2 - 0.02), arc(k + 0.97, r, -l / 2 + 0.02)], sens ? [0, 9, R] : [0, 0, R], (q) => fois(c0, 0.9 + 0.12 * (k % 2) + 0.2 * q[1]), 1, (q) => [k * 0.3 + q[2] * 0.4, q[0] * 0.4]);
  for (const [x, w, c, rr] of [[-l / 2 + 0.02, 0.10, fer, 0.022], [l / 2 - 0.02, 0.10, fer, 0.022], [-0.24 * l, 0.085, fer, 0.018], [0.24 * l, 0.085, fer, 0.018]]) for (let k = 0; k < N; k++) plan(haut, [arc(k, R + rr, x - w / 2), arc(k, R + rr, x + w / 2), arc(k + 1, R + rr, x + w / 2), arc(k + 1, R + rr, x - w / 2)], [x, 0, R], (q) => fois(c, 0.85 + 0.9 * q[1]), 4);
  for (const g of [1, -1]) for (let k = 0; k < N; k++) plan(haut, [[g * (l / 2 - 0.03), 0, R], arc(k, R, g * (l / 2 - 0.03)), arc(k + 1, R, g * (l / 2 - 0.03))], [0, 0.05, R], fois(bois, 0.8), 1);
  bloc(haut, [0, 0.02, p + 0.012], [0.19, 0.2, 0.05], or, { b: 0.02, nature: 4 }); bloc(haut, [0, 0.0, p + 0.045], [0.035, 0.08, 0.02], [0.02, 0.02, 0.03], { b: 0, nature: 4 });
  bloc(haut, [0, 0.03, p - 0.01], [l - 0.02, 0.055, 0.04], fer, { b: 0.012, nature: 4 });
  if (K === COFFRES.rare) { embleme(haut, 0, R * F * 0.72, p * 0.94, 0.2, or); for (const x of [-1, 1]) caillou(haut, [x * l * 0.38, R * F + 0.03, R], [0.06, 0.06, 0.06], teinte(0x9fe0ff), rng, { detail: 0, nature: 5 }); }
  return { bas: bas.finir(), haut: haut.finir(), charniere: [0, h, -p / 2] };
}

const PARCHEMIN = teinte(0xf0dfb4), ENCRE = teinte(0x6a4a38);
/** Les objets à ramasser. flotte : hauteur (m) à laquelle ils planent en tournant doucement ; sinon ils sont posés. */
const OBJETS = {
  buche: { fab(m, C) { for (const [x, y, z, a] of [[0, 0.09, 0.1, 0.1], [0, 0.09, -0.1, -0.06], [0.02, 0.25, 0.0, 0.25]]) rondin(m, [-0.36 * cos(a) + x, y, -0.36 * sin(a) + z], [0.36 * cos(a) + x, y, 0.36 * sin(a) + z], 0.095, C.ecorce, { cotes: 8, bouts: C.bois }); } },
  page: { flotte: 0.42, fab(m) {
    const f = (u, v) => { const x = (u - 0.5) * 0.34, y = (v - 0.5) * 0.44; return [x, y, 0.05 * sin(u * PI) + 0.035 * sin(v * 5)]; };
    for (const g of [0, 1]) surface(m, 5, 6, (u, v) => f(g ? 1 - u : u, v), (u, v) => fois(PARCHEMIN, 0.9 + 0.15 * sin(u * 5 + v * 3)), { nature: 4 });     // recto, verso
    for (let k = 0; k < 5; k++) { const v = 0.84 - k * 0.15, w = k === 4 ? 0.35 : 0.74 - 0.1 * (k % 2); for (const g of [1, -1]) plan(m, [[0.13, v], [0.13 + w, v], [0.13 + w, v - 0.035], [0.13, v - 0.035]].map(([u, q]) => { const p = f(u, q); return [p[0], p[1], p[2] + g * 0.006]; }), [0, 0, -g * 9], ENCRE, 4); }
  } },
  lanterne: { fab(m, C) { petiteLanterne(m, C, 0, 0.62, 0, 1.35); m.tube([[-0.1, 0.60, 0, 0.012], [-0.06, 0.72, 0, 0.012], [0.06, 0.72, 0, 0.012], [0.1, 0.60, 0, 0.012]], 4, { couleur: () => C.fer, nature: 4 }); } },
  clochette: { fab(m, C) {
    const lu = teinte(0xd9e6ff), v = teinte(0x4f8a6a);
    for (let k = 0; k < 5; k++) { const a = k * 1.26, h = 0.34 + 0.07 * (k % 3), x = cos(a) * 0.15, z = sin(a) * 0.15; m.tube([[x * 0.2, 0, z * 0.2, 0.014], [x * 0.7, h, z * 0.7, 0.011], [x * 1.3, h * 0.96, z * 1.3, 0.008]], 4, { couleur: () => v, nature: 4 }); tour(m, x * 1.35, z * 1.35, [[0.066, h * 0.96 - 0.13, lu], [0.045, h * 0.96 - 0.08, fois(lu, 0.85)], [0.034, h * 0.96 - 0.03, fois(lu, 0.75)], [0, h * 0.97, v]], 6, { nature: 5 }); }
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3, r = 0.26, c = mel(v, C.mousse, 0.4); m.tri(m.sommet(cos(a - 0.3) * 0.03, 0.01, sin(a - 0.3) * 0.03, 0, 1, 0, fois(v, 0.7), 0, 0, 0, 4), m.sommet(cos(a) * r, 0.16, sin(a) * r, 0, 1, 0, c, 0, 0, 0, 4), m.sommet(cos(a + 0.3) * 0.09, 0.05, sin(a + 0.3) * 0.09, 0, 1, 0, v, 0, 0, 0, 4)); }
  } },
  meule: { fab(m) {                                       // une tomme, une part entamée posée contre elle
    const cr = teinte(0xb9864e), jaune = teinte(0xf2cf7a), n = 14;
    tour(m, 0, 0, [[0.30, 0, fois(cr, 0.7)], [0.335, 0.05, cr], [0.335, 0.17, fois(cr, 1.15)], [0.30, 0.22, fois(cr, 1.25)], [0, 0.225, fois(cr, 1.3)]], n);
    plan(m, [[0.34, 0.0, 0.1], [0.52, 0.0, 0.24], [0.52, 0.19, 0.24], [0.34, 0.19, 0.1]], [0.5, 0.1, 0], jaune, 4); plan(m, [[0.34, 0.0, 0.1], [0.6, 0, 0.02], [0.6, 0.19, 0.02], [0.34, 0.19, 0.1]], [0.5, 0.1, 0.2], jaune, 4); plan(m, [[0.34, 0.19, 0.1], [0.52, 0.19, 0.24], [0.6, 0.19, 0.02]], [0.5, 0, 0.1], fois(cr, 1.25), 4); plan(m, [[0.52, 0, 0.24], [0.6, 0, 0.02], [0.6, 0.19, 0.02], [0.52, 0.19, 0.24]], [0.4, 0.1, 0.1], cr, 4);
    disque(m, [0, 0.23, 0], [0, 1, 0], 0.1, 8, teinte(0xa63a34));
  } },
  braise: { fab(m, C) { const rng = createRng(3); for (let k = 0; k < 7; k++) { const a = k * 0.9; caillou(m, [cos(a) * 0.26, 0.06, sin(a) * 0.26], [0.12, 0.1, 0.11], C.pierreSombre, rng, { detail: 0 }); } for (let k = 0; k < 8; k++) { const a = k * 2.4, d = 0.05 + 0.018 * k; caillou(m, [cos(a) * d, 0.10 + 0.05 * (k < 3), sin(a) * d], [0.085, 0.075, 0.08], mel(teinte(0xff5a1e), teinte(0xffc24a), rng.next()), rng, { detail: 0, nature: 5 }); } } },
  jarre: { fab(m, C) { const c = teinte(0xb06a44); tour(m, 0, 0, [[0.11, 0, fois(c, 0.6)], [0.19, 0.12, c], [0.18, 0.26, fois(c, 1.1)], [0.09, 0.38, c], [0.12, 0.44, fois(c, 1.2)], [0.07, 0.43, [0.02, 0.02, 0.02]]], 12); tour(m, 0, 0, [[0.193, 0.17, C.lueur], [0.193, 0.22, C.lueur]], 12); } },
  herbe: { fab(m, C) { for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 0.28 + 0.03 * (k % 4), r = 0.05 + 0.03 * (k % 3), c = mel(teinte(0x3f7a4a), C.lueur, 0.1 * (k % 3)), p = (d, y, w) => [cos(a) * d - sin(a) * w, y, sin(a) * d + cos(a) * w]; for (const g of [1, -1]) plan(m, [p(0.02, 0, -0.02), p(r + 0.04, h * 0.7, -0.05), p(r + 0.13, h, 0), p(r + 0.04, h * 0.7, 0.05), p(0.02, 0, 0.02)], g > 0 ? [0, 1, 0] : [cos(a), 0, sin(a)], (q) => fois(c, 0.6 + 2 * q[1]), 4); } } },
  bourse: { flotte: 0.12, fab(m, C) { m.masse({ c: [0, 0.17, 0], r: [0.2, 0.18, 0.18], detail: 1, bosses: 5, relief: 0.12, graine: 6, couleur: (x, y, z, nx, ny) => mel(teinte(0x7a4a2e), teinte(0xb97f4c), 0.5 + 0.5 * ny), nature: 4, sway: 0 }); tour(m, 0, 0, [[0.07, 0.31, C.lueur], [0.075, 0.345, C.lueur], [0.11, 0.42, teinte(0xb97f4c)], [0.03, 0.40, teinte(0x4a2c1c)]], 9); } },
};
/** Quel dessin pour quel nom d'objet : le premier morceau de nom reconnu l'emporte. */
const DESSINS = [['buche', 'buche'], ['page', 'page'], ['lettre', 'page'], ['parchemin', 'page'], ['lanterne', 'lanterne'], ['clochette', 'clochette'], ['meule', 'meule'], ['brais', 'braise'], ['huile', 'jarre'], ['jarre', 'jarre'], ['suif', 'jarre'], ['herbe', 'herbe'], ['fleur', 'herbe'], ['champignon', 'herbe']];
export const dessinDe = (objet) => DESSINS.find(([n]) => String(objet).includes(n))?.[1] || 'bourse';

const contient = (l, cle, v) => { for (let i = 0; i < l.length; i++) if (l[i][cle] === v) return true; return false; };

/** Portée d'affichage (mètres). */
const LOIN = 46, LOIN_OBJET = 34;

/** groupe : où les ajouter ; C : couleurs ; mat : matière du décor (fixe) ; sol(x, z) : hauteur où poser ; feux : creerFeux. */
export function creerTresors(groupe, C, mat, sol, feux) {
  const geos = {}, geo = (cle, f) => (geos[cle] ||= f()), coffres = [], objets = [];
  const leCoffre = (id) => { for (let i = 0; i < coffres.length; i++) if (coffres[i].id === id) return coffres[i]; return null; };
  const lObjet = (uid) => { for (let i = 0; i < objets.length; i++) if (objets[i].uid === uid) return objets[i]; return null; };
  const maille = (g, nom, x, y, z, rot) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = OMBRE_SIMPLE; m.renderOrder = 1.4; m.name = nom; return m; };

  function poserCoffre({ id, x, z, rare = false, ouvert = false, rot }) {
    retirerCoffre(id);
    const K = COFFRES[rare ? 'rare' : 'petit'], g = geo(rare ? 'coffre_rare' : 'coffre', () => geosCoffre(K)), y = sol(x, z);
    const gx = (sol(x + 0.4, z) - sol(x - 0.4, z)) / 0.8, gz = (sol(x, z + 0.4) - sol(x, z - 0.4)) / 0.8;
    const bas = maille(g.bas, 'coffre', x, y - 0.03, z, 0), haut = maille(g.haut, 'couvercle', ...g.charniere, 0);
    bas.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot ?? Math.atan2(-x, -z), 0)));
    haut.rotation.x = ouvert ? OUVERT : 0; bas.add(haut); groupe.add(bas);
    coffres.push({ id, x, z, rot, rare, ouvert, bas, haut, t: ouvert ? 1 : 0, feu: feux.ajouter(K.genre, x, y + 0.45, z, 1, ouvert ? 0 : 0.8) });
  }
  function retirerCoffre(id) { const c = leCoffre(id); if (!c) return; groupe.remove(c.bas); feux.retirer(c.feu); coffres.splice(coffres.indexOf(c), 1); }
  /** Ouvre (ou referme) un coffre. anime : le couvercle se lève en une demi-seconde, la lueur jaillit puis s'éteint. */
  function setCoffre(id, ouvert, anime = true) {
    const c = leCoffre(id);
    if (!c || c.ouvert === ouvert) return;
    c.ouvert = ouvert;
    if (!anime) { c.t = ouvert ? 1 : 0; c.haut.rotation.x = ouvert ? OUVERT : 0; feux.regler(c.feu, ouvert ? 0 : 0.8, false); }
  }

  function poserObjet(uid, objet, x, z) {
    if (lObjet(uid)) return;
    const d = dessinDe(objet), O = OBJETS[d], y = sol(x, z), m = maille(geo(`o_${d}`, () => { const p = new Pate(); O.fab(p, C); return p.finir(); }), 'objet', x, y + (O.flotte || 0), z, x * 3 + z);
    if (d === 'page') m.castShadow = false;
    groupe.add(m);
    objets.push({ uid, x, z, m, y: y + (O.flotte || 0), flotte: !!O.flotte, dx: x * 3 + z, part: 0, feu: feux.ajouter('objet', x, y + (O.flotte || 0) + 0.25, z) });
  }
  /** Ramassé : il monte et disparaît en un quart de seconde. */
  function retirerObjet(uid, anime = true) {
    const o = lObjet(uid);
    if (!o || o.part) return;
    if (anime) { o.part = 0.001; o.feu.force = 0; } else oter(o);
  }
  function oter(o) { groupe.remove(o.m); feux.retirer(o.feu); objets.splice(objets.indexOf(o), 1); }
  return {
    coffres, objets, poserCoffre, retirerCoffre, setCoffre, poserObjet, retirerObjet,
    /** Met le décor d'accord avec les règles. À appeler quand une liste change, ou à chaque image (ne crée rien si rien n'a bougé). */
    synchroniser(listeCoffres, listeObjets) {
      if (listeCoffres) {
        for (let i = 0; i < listeCoffres.length; i++) {
          const c = listeCoffres[i], k = leCoffre(c.id);
          if (!k || k.x !== c.x || k.z !== c.z || (c.rot !== undefined && k.rot !== c.rot)) poserCoffre(c); else if (k.ouvert !== !!c.ouvert) setCoffre(c.id, !!c.ouvert);
        }
        if (coffres.length > listeCoffres.length) for (let i = coffres.length - 1; i >= 0; i--) if (!contient(listeCoffres, 'id', coffres[i].id)) retirerCoffre(coffres[i].id);
      }
      if (!listeObjets) return;
      for (let i = 0; i < listeObjets.length; i++) { const o = listeObjets[i]; poserObjet(o.uid, o.objet, o.x, o.z); }
      if (objets.length > listeObjets.length) for (let i = objets.length - 1; i >= 0; i--) if (!contient(listeObjets, 'uid', objets[i].uid)) retirerObjet(objets[i].uid);
    },
    update(dt, hx, hz, ombres) {
      const t = shared.uTime.value;
      for (let i = 0; i < coffres.length; i++) {
        const c = coffres[i], d = hypot(c.x - hx, c.z - hz);
        c.bas.visible = d < LOIN; c.bas.castShadow = c.haut.castShadow = ombres && d < 18;
        const but = c.ouvert ? 1 : 0;
        if (c.t === but) continue;
        c.t += Math.sign(but - c.t) * min(dt / 0.55, Math.abs(but - c.t));
        const k = c.t, e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;       // dépasse un peu, puis se cale
        c.haut.rotation.x = OUVERT * e;
        c.feu.force = c.ouvert ? (k < 1 ? 1.6 : 0) : 0.8;
        if (c.ouvert && k < 1) c.feu.k = 0.8 + 1.4 * doux(0, 0.5, k);
      }
      for (let i = objets.length - 1; i >= 0; i--) {
        const o = objets[i];
        o.m.visible = hypot(o.x - hx, o.z - hz) < LOIN_OBJET; o.m.castShadow = ombres && !o.flotte;
        if (o.flotte) { o.m.rotation.y = o.dx + t * 0.9; o.m.position.y = o.y + 0.06 * sin(t * 1.8 + o.dx); }
        if (o.part) { o.part += dt / 0.25; o.m.position.y = o.y + 0.7 * o.part; o.m.scale.setScalar(Math.max(0.01, 1 - o.part)); if (o.part >= 1) oter(o); }
      }
    },
    dispose() { for (const g of Object.values(geos)) { if (g.dispose) g.dispose(); else { g.bas.dispose(); g.haut.dispose(); } } for (const c of coffres) groupe.remove(c.bas); for (const o of objets) groupe.remove(o.m); coffres.length = objets.length = 0; },
  };
}
