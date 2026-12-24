// Les tenues, par emplacement : torse, cou, epaules, dos, mains, taille, jambes, pieds. Chaque définition rend une liste de parties
// { champ | maillage, triangles, couleur, … } ; catalogue.js en fait des pièces.
// Règle des épaisseurs (au-dessus du corps) pour que tout se mélange : pantalon 8 mm, torse ≤ 18 mm à la ceinture et ≤ 24 mm
// aux épaules, bottes et gants par-dessus pantalon et manches, ceinture à 20 mm, épaulières à 28 mm.
import { ellipsoide, boule, boite, tore, tube, plan, champ, plaque, union, fondre, creuser, garder, miroir, habit, plisTombants, plisAnneaux, poser, mele, doux } from '../../src/render/sculpt.js';
import { T, cuirP, acierP, orP, nappeP } from './palette.js';
import { RAC, lerp, borne, v3, peinture, normale } from './outils.js';
import { reunir, rond, tete, clous, cadre, lamesEpaule, tourJambe, fourreau, botteNette, broder, dessinFeuille, dessinSoleil, echarpe } from './forge.js';
import { mailleMain } from './mains.js';
import { reperes, cote, haut, manchon, tranche, nappe, rayon, jupe, calees, sangle, sacoche, plisMembre, crete } from './couture.js';

const RIEN = champ(() => 1);   // zone déjà rangée dans le maillage : rien à tracer
/** Rangées et colonnes d'un tissu bordé : la dernière rangée est le galon. */
const BAS = (i, j, nu, nv) => (j === nv - 1 ? 2 : 0), TOUR = (i, j, nu, nv) => (j === nv - 1 || i === 0 || i === nu - 1 ? 2 : 0);
const DOUBLURE = (c) => [{ nom: 'doublure', champ: champ(() => 1), couleur: c }];
/** Marches en écailles : e0 au plus haut de chaque lame, e0 + saut en bas. */
const lames = (y, y0, pas, saut) => { const t = ((y0 - y) / pas) % 1, q = t < 0 ? t + 1 : t; return saut * (q < 0.86 ? q / 0.86 : (1 - q) / 0.14); };

/** Corps dont la poitrine est lissée comme sous une étoffe tendue. */
const drape = (c) => { const H = c.genre === 'homme'; return fondre(0.05, c.habillable, H ? ellipsoide([0, 1.275, 0.003], [0.152, 0.15, 0.113]) : ellipsoide([0, 1.2, 0.006], [0.124, 0.13, 0.108])); };

/** Forme lissée et bombée du plastron. */
const coqueAcier = (c) => { const H = c.genre === 'homme', k = H ? 1 : 0.86, yL = reperes(c).yT + 0.075, zP = H ? 0.112 : 0.108; return fondre(0.05, c.tronc, ellipsoide([0, yL + 0.115, 0.018], [0.15 * k, 0.14, zP * 0.94]), ellipsoide([0, yL + 0.1, -0.03], [0.148 * k, 0.15, 0.098])); };

/** Plus de triangles autour de l'encolure : c'est un bord fin, près du visage. */
const encolure = (M) => (x, y) => 1 + 3 * doux(y, M.neck[1] - 0.12, M.neck[1] - 0.05) * doux(Math.abs(x), 0.12, 0.08);
const def = {};
export const TENUES = def;

// ═════════ LINGE : tunique courte et culotte de toile ═════════
def['torse/linge'] = (c) => {
  const M = c.M, r = reperes(c), toile = drape(c), p = c.B(r.T * 0.5), q = c.B(r.T * 0.86);
  const plM = plisMembre(c.B(0), c.B(r.T), [[r.T * 0.28, 1.2, 20, 0.005], [r.T * 0.5, -1, 200, 0.0055], [r.T * 0.63, 0.8, 60, 0.004]]), plB = plisTombants({ haut: r.yT + 0.12, bas: r.yC, nombre: 9, force: 0.005 });
  const haut1 = habit(toile, { region: haut(M, { bas: r.yC - 0.006, manche: r.T * 0.74, col: r.H ? 0.079 : 0.064, vCol: r.H ? 0.105 : 0.075 }), epaisseur: (x, y) => 0.0105 + 0.007 * doux(Math.abs(x), M.epaule[0] + 0.02, M.epaule[0] + 0.15), plis: (x, y, z) => plM(x, y, z) + plB(x, y, z), ourlet: { large: 0.017, epais: 0.0045 }, bord: 0.004, creux: 0.04, paroi: 0.013 });
  const j = jupe(c.habillable, { yH: r.yC + 0.005, yB: r.yOurlet + 0.03, large: [0.02, 0.022, 0.024], plis: 9, force: 0.0105, ep: 0.0185 });
  const cordon = fondre(0.003, miroir(tube([[0.004, r.yC - 0.004, 0], [0.012, r.yC - 0.05, 0.012], [0.02, r.yC - 0.115, 0.012]].map(([x, y, z]) => [x, y, z + rayon(c.habillable, 0, r.yC) + 0.024]), [0.0055, 0.005, 0.0062])), boule([0, r.yC, rayon(c.habillable, 0, r.yC) + 0.024], 0.0115));
  const lacet = [0, 1, 2].map((i) => { const y = M.neck[1] - (r.H ? 0.098 : 0.068) + i * 0.021, x = 0.009 + i * 0.0068; return tube([[-x, y, 0.2], [0, y - 0.004, 0.2], [x, y, 0.2]].map((q) => { const s = [q[0], q[1], 0.1]; return poser(haut1, s, 0.001); }), 0.0026); });
  return [
    { champ: haut1, maille: 0.0058, triangles: 2100, importance: encolure(M), lisse: 0.02, couleur: peinture(haut1, T.lin, { clair: T.ecru, fonce: T.linSombre, force: 0.7, creux: 0.7 }), nomZone: 'tissu', zones: [{ nom: 'galon', champ: haut1.lisiere(0.017), couleur: peinture(haut1, T.galon, { fonce: T.linSombre }) }] },
    { maillage: nappe(j, j.colonnes(), [0, 0.36, 0.72, 0.925, 1], { ferme: true, epais: 0.009, envers: 2, zones: BAS }), jupe: true, couleur: nappeP(T.lin, T.ecru, T.linSombre, j.pli, r.yC, r.yOurlet), nomZone: 'tissu', zones: [...DOUBLURE(0x6e6048), { nom: 'galon', champ: RIEN, couleur: T.galon }] },
    { champ: union(sangle(union(c.habillable.gonfle(0.011)), [0, 1, 0.1], r.yC, 0.0115, 0.0115, cote(M, 0.05)), cordon, ...lacet), maille: 0.0042, triangles: 560, couleur: T.brun, nomZone: 'corde' },
  ];
};
def['jambes/linge'] = (c) => {
  const M = c.M, r = reperes(c), y0 = r.yG - 0.085;
  const pl = plisMembre([M.genou[0], r.yG + 0.2, 0], [M.genou[0], y0, 0], [[0.1, 1.5, 180, 0.006, 0.017], [0.155, -1.2, 0, 0.006, 0.016], [0.205, 1, 150, 0.0065, 0.015], [0.245, -0.8, 30, 0.006, 0.014]]);
  const v = habit(c.habillable, { region: tranche(y0, r.yC + 0.01), epaisseur: (x, y) => 0.008 + 0.012 * doux(y, r.yH - 0.1, r.yG) * doux(y, y0, y0 + 0.05), plis: pl, ourlet: { large: 0.018, epais: 0.003 }, bord: 0.004 });
  return [{ champ: v, maille: 0.0076, triangles: 1300, symetrie: true, lisse: 0.012, couleur: peinture(v, T.ardoise, { clair: T.ardoiseC, fonce: T.ardoiseS }), nomZone: 'tissu', zones: [{ nom: 'galon', champ: v.lisiere(0.018), couleur: peinture(v, 0x3c4854) }] }];
};

// ═════════ DÉPART : toile et cuir usés ═════════
def['torse/depart'] = (c) => {
  const M = c.M, r = reperes(c), plM = plisMembre(c.B(0), c.B(r.T), [[r.T * 0.3, 1.2, 10, 0.0055], [r.T * 0.5, -1.2, 190, 0.0065], [r.T * 0.68, 1, 40, 0.0065]]);
  const chemise = habit(c.habillable, { region: haut(M, { bas: r.yC, manche: r.T * 0.9, col: r.H ? 0.071 : 0.058, vCol: r.H ? 0.075 : 0.05 }), epaisseur: (x, y) => 0.008 + 0.008 * doux(Math.abs(x), M.epaule[0] + 0.02, M.epaule[0] + 0.13), plis: plM, bord: 0.004 });
  const revers = miroir(fondre(0.004, ...[0, 1].map((i) => { const u = v3.moins(c.B(1), c.B(0)), o = c.B(r.T * (0.86 - i * 0.055)); return tore(o, (r.H ? 0.052 : 0.044) + i * 0.002, 0.0105, { axe: u, aplat: 1.15 }); })));
  const plB = plisTombants({ haut: r.yT + 0.16, bas: r.yC, nombre: 8, force: 0.0045 });
  const tunique = habit(drape(c), { region: haut(M, { bas: r.yC - 0.012, manche: 0.045, col: r.H ? 0.082 : 0.068, vCol: r.H ? 0.135 : 0.1, large: 2.6 }), epaisseur: 0.0155, plis: plB, ourlet: { large: 0.015, epais: 0.004 }, bord: 0.005 });
  const j = jupe(c.habillable, { yH: r.yC + 0.005, yB: r.yOurlet - 0.015, ep: 0.0165, large: [0.026, 0.034, 0.032], plis: 8, force: 0.0135, phase: 1.2, ourlet: (a) => 0.007 * Math.sin((a * Math.PI) / 60 + 0.8) });
  const lacets = [0, 1].map((i) => { const y = M.neck[1] - (r.H ? 0.112 : 0.084) + i * 0.031, x = 0.015 + i * 0.011; return [[-x, y, x, y + 0.017], [x, y, -x, y + 0.017]].map(([x0, ya, x1, yb]) => tube([[x0, ya], [(x0 + x1) / 2, (ya + yb) / 2], [x1, yb]].map(([x, y]) => poser(tunique, [x, y, 0.11], 0.004)), 0.0042)); }).flat();
  const piece = garder(0, tunique.gonfle(0.0035), boite([-0.075, r.yT + 0.045, -0.09], [0.036, 0.034, 0.06], 0.006, [0, 0, 8]));   // pièce cousue dans le dos
  return [
    { champ: chemise, maille: 0.0066, triangles: 1300, lisse: 0.012, caches: [tunique], couleur: peinture(chemise, T.lin, { clair: T.ecru, fonce: T.linSombre }), nomZone: 'tissu' },
    { champ: revers, maille: 0.0058, triangles: 420, symetrie: true, couleur: peinture(revers, T.lin, { clair: T.ecru, fonce: T.linSombre, h: 0.006 }), nomZone: 'tissu' },
    { champ: tunique, maille: 0.0062, triangles: 1500, importance: encolure(M), lisse: 0.012, couleur: peinture(tunique, T.moutarde, { clair: T.moutardeC, fonce: T.moutardeS, creux: 0.75 }), nomZone: 'tissu', zones: [{ nom: 'galon', champ: tunique.lisiere(0.015), couleur: peinture(tunique, T.brun) }] },
    { champ: piece, maille: 0.005, triangles: 130, couleur: 0x6f4a2a, nomZone: 'tissu' },
    { maillage: nappe(j, j.colonnes(), [0, 0.36, 0.72, 0.935, 1], { ferme: true, epais: 0.009, envers: 2, zones: BAS }), jupe: true, couleur: nappeP(T.moutarde, T.moutardeC, T.moutardeS, j.pli, r.yC, r.yOurlet), nomZone: 'tissu', zones: [...DOUBLURE(0x46351f), { nom: 'galon', champ: RIEN, couleur: T.brun }] },
    { champ: union(...lacets), maille: 0.0033, triangles: 240, contour: 0.4, couleur: T.cuir, nomZone: 'corde' },
  ];
};
def['cou/depart'] = (c) => foulard(c, { base: T.rouge, clair: T.rougeC, fonce: T.rougeS, pans: true, gros: 1.1 });
function foulard(c, { base, clair, fonce, pans = false, gros = 1 }) {
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.85, y = M.neck[1], z = M.neck[2];
  const e = echarpe(M, k, { gros: 0.94 + 0.06 * gros, sur: drape(c).gonfle(0.0215), bavette: pans ? 0.05 * k : 0 });
  const parties = [{ maillage: e.maillage, lisse: 0.02, ao: false, contour: (s) => (Math.hypot(s.x, s.z - z) > 0.082 * k && s.ny > -0.75 ? 0.9 : 0), couleur: (s) => mele(mele(base, clair, 0.75 * borne(s.ny * 0.9 + 0.1)), fonce, 0.8 * borne(-s.ny * 1.4 - 0.1)), nomZone: 'tissu', zones: [...DOUBLURE(fonce), { nom: 'pli', champ: RIEN, couleur: mele(base, fonce, 0.7) }] }];
  if (pans) {
    const d = -0.125 * k, n = [0.02, y + 0.0, z + d + 0.015], pan = (dx, L, w, ph) => nappe((u, t) => { const x = n[0] + dx * t + (u - 0.5) * 2 * w * (0.35 + 0.65 * doux(t, 0, 0.5)); return [x, n[1] - L * t - 0.018 * Math.abs(u - 0.5) * t, n[2] - 0.022 - 0.022 * Math.sin(Math.min(t * 2.4, 1.57)) + 0.006 * Math.sin(u * 7 + ph) * t]; }, 4, 6, { epais: 0.007, dedans: [0, 0] });
    parties.push({ maillage: pan(0.035, 0.2, 0.026, 0), triangles: 90, seul: 'chest', couleur: mele(base, clair, 0.15) }, { maillage: pan(-0.03, 0.155, 0.024, 2), triangles: 80, seul: 'chest', couleur: mele(base, fonce, 0.25) },
      { champ: ellipsoide([n[0], n[1] + 0.002, n[2] - 0.018], [0.021, 0.017, 0.016]), maille: 0.006, triangles: 90, seul: 'chest', couleur: base });
  }
  return parties;
}
def['epaules/depart'] = (c) => {   // une seule épaule protégée, tenue par une sangle en travers du torse
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.86, sur = drape(c).gonfle(0.02);
  const pad = lamesEpaule(M, k, [{ t0: -112, t1: 0.044, r0: 0.093, e: 0.0085, rangs: 5 }, { t0: 0.018, t1: 0.104, r0: 0.087, r1: 0.098, e: 0.0085, large: 70, rangs: 2 }], { galon: 0.011 });
  const n = [0.62, 1, 0], h = v3.scal(v3.unite(n), [0.03, r.yT + 0.13, 0]), s = sangle(sur, n, h, 0.0145, 0.0075, garder(0, cote(M, 0.012), haut(M, { bas: r.yC - 0.1, manche: -0.02, col: r.H ? 0.097 : 0.08 })));
  const b = cadre(s, [-0.045, r.yT + 0.17, 0.14], { l: 0.023, h: 0.025, e: 0.006, angle: -32 });
  const cl = reunir([-46, 0, 46].map((a) => tete(...pad[1].point(a, 0.074), 0.0085)));
  return [
    ...pad.map((v, i) => ({ maillage: v.maillage, seul: 'padL', aretes: 45, contour: traitLame(M, k, i, [0.046, 0.1][i]), couleur: lameP(i ? 0x60402b : T.cuir, T.cuirClair, T.cuirNoir), nomZone: 'cuir', zones: [...DOUBLURE(T.cuirNoir), { nom: 'cuirBord', champ: RIEN, couleur: T.cuirSombre }] })),
    { champ: s, maille: 0.006, triangles: 360, couleur: cuirP(s, { base: T.cuirSombre }), nomZone: 'cuir' },
    { maillage: b, couleur: T.laiton, nomZone: 'laiton' },
    { maillage: cl, seul: 'padL', couleur: T.laitonC, nomZone: 'laiton' },
  ];
};
const auBras = (M, v) => v.tourne(0, 0, 45, [0, 0, 0]).bouge(...M.epaule);
/** Cuir ou métal d'une lame : plus clair sur le ventre, plus sombre vers le haut, sous la lame d'avant. */
const lameP = (base, clair, fonce) => (s) => mele(mele(base, clair, 0.45 * borne(s.ny * 0.8 + 0.25)), fonce, 0.5 * borne(-s.ny * 0.9 - 0.1));
/** Force du trait noir d'une lame : presque rien là où la lame précédente la recouvre. */
const fond = (q) => doux(q.ao, 0.3, 0.72);
const traitLame = (M, k, i, t1) => (i ? (q) => { const x = Math.abs(q.x) - M.epaule[0], t = (x - (q.y - M.epaule[1])) * RAC / k; return lerp(0.12, 0.9, doux(t, t1 - 0.05, t1 - 0.026)) * fond(q); } : (q) => { const x = Math.abs(q.x) - M.epaule[0]; return (x < -0.05 * k ? 0.5 : 1) * fond(q); });
/** Trait des cuirasses : très fin sur l'épaule, que les plaques recouvrent. */
const traitCuirasse = (M) => (q) => fond(q) * lerp(0.15, 1, doux(Math.max(Math.abs(q.x) < M.epaule[0] * 0.55 ? 1 : 0, Math.hypot(Math.abs(q.x) - M.epaule[0], q.y - M.epaule[1], q.z - M.epaule[2])), 0.09, 0.125));

def['dos/depart'] = (c) => {   // couverture roulée et petit sac, tenus par deux bretelles
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.9, z0 = -rayon(c.habillable, Math.PI, r.yT + 0.13) - 0.022, y0 = r.yT + 0.06;
  const sac = fondre(0.02, boite([0, y0 + 0.055, z0 - 0.042], [0.098 * k, 0.1, 0.044], 0.036), ellipsoide([0, y0 + 0.01, z0 - 0.052], [0.105 * k, 0.07, 0.05]));
  const rabat = habit(sac, { region: champ((x, y, z) => Math.max(y0 + 0.058 + 0.35 * Math.abs(x) * 0.3 - y, z - (z0 - 0.02))), epaisseur: 0.0075, bord: 0.0035 });
  const rl = 0.165 * k, yr = y0 - 0.082, zr = z0 - 0.052, rr = 0.05;
  const rouleau = champ((x, y, z) => { const q = Math.hypot(y - yr, z - zr), R = rr + 0.0035 * Math.cos(Math.abs(x) * 40) - 0.004 * (Math.abs(x) / rl) ** 4; return Math.max(q - R, Math.abs(x) - rl) * 0.9; }, { boite: [-0.2, yr - 0.07, zr - 0.07, 0.2, yr + 0.07, zr + 0.07], pente: 1.2 });
  const spirale = champ((x, y, z) => { const a = Math.atan2(y - yr, z - zr), q = Math.hypot(y - yr, z - zr), t = ((q / 0.0165 - a / (2 * Math.PI)) % 1 + 1) % 1; return Math.abs(x) < rl - 0.004 ? 1 : (Math.abs(t - 0.5) - 0.2) * 0.0165; });
  const liens = [-0.085 * k, 0.085 * k].map((x) => habit(rouleau, { region: champ((X) => Math.abs(X - x) - 0.0105), epaisseur: 0.0055, bord: 0.0025 }));
  const bret = miroir(sangle(drape(c).gonfle(r.H ? 0.021 : 0.027), [1, 0, 0.0], r.H ? 0.106 : 0.104, 0.0125, 0.0065, garder(0, plan([0, -1, 0], -(r.yC - 0.005)), champ((x, y, z) => Math.max(Math.abs(x) - 0.15, y > M.neck[1] - 0.03 ? (r.H ? 0.09 : 0.075) - Math.hypot(x, z - M.neck[2]) : -1)))));
  const btn = clous(rabat, [-1, 1].map((q) => [q * 0.045 * k, y0 + 0.078, z0 - 0.12]), 0.0105);
  return [
    { champ: sac, maille: 0.0076, triangles: 420, seul: 'chest', couleur: peinture(sac, 0x665b40, { clair: 0x8c7f5c, fonce: 0x363023 }), caches: [rabat], nomZone: 'tissu' },
    { champ: rabat, maille: 0.006, triangles: 420, seul: 'chest', couleur: cuirP(rabat, { base: 0x5c3b26 }), nomZone: 'cuir' },
    { champ: rouleau, maille: 0.007, triangles: 560, seul: 'chest', aretes: 50, couleur: (s) => { const x = Math.abs(s.x) / rl; return mele(mele(T.rouge, T.rougeS, borne(1 - s.ao)), T.rougeS, 0.25 * borne(-s.ny)); }, nomZone: 'tissu', zones: [{ nom: 'raie', champ: champ((x) => Math.min(Math.abs(Math.abs(x) - 0.128 * k) - 0.011, Math.abs(Math.abs(x) - 0.04 * k) - 0.0075)), couleur: T.creme }, { nom: 'spire', champ: spirale, couleur: 0x4a1616 }] },
    { champ: union(...liens), maille: 0.0055, triangles: 420, seul: 'chest', couleur: T.cuirSombre, nomZone: 'cuir' },
    { champ: bret, maille: 0.006, triangles: 460, symetrie: true, seul: r.H ? null : 'chest', couleur: cuirP(bret, { base: T.cuirSombre }), nomZone: 'cuir' },
    { maillage: btn, seul: 'chest', couleur: T.laitonC, nomZone: 'laiton' },
  ];
};
def['mains/depart'] = (c) => {   // bandes de toile autour du poignet et de la paume
  const M = c.M, r = reperes(c), axe = v3.unite(v3.moins(c.B(1), c.B(0)));
  const v = habit(c.habillable, { region: manchon(M, r.L - 0.125, r.L - 0.006), epaisseur: (x, y, z) => { const t = ((Math.abs(x) - M.epaule[0]) - (y - M.epaule[1])) * RAC; return 0.0052 + lames(-t + 0.28 * (z - M.epaule[2]), 0, 0.03, 0.0046); }, bord: 0.0025, pente: 0.9 });
  return [{ champ: v, maille: 0.0048, triangles: 420, symetrie: true, couleur: peinture(v, 0x9f947e, { clair: T.ecru, fonce: 0x5a4f3d, creux: 0.9, h: 0.004 }), nomZone: 'tissu', lisse: 0.004 }];
};
const doubleCeinture = (c, large, epais, incline = 0.1, base = T.cuir, gonfle = 0.018) => { const r = reperes(c); return sangle(c.habillable.gonfle(gonfle), [0, 1, incline], r.yC, large, epais, cote(c.M, 0.06)); };
def['taille/depart'] = (c) => {
  const M = c.M, r = reperes(c), v = doubleCeinture(c, 0.0185, 0.009, 0.08), z = rayon(v, 0, r.yC), b = cadre(v, [0, r.yC, 0.25], { l: 0.028, h: 0.031, e: 0.0068 }), s = sacoche(v, [-0.11, r.yC - 0.018, 0.12], { l: 0.034, h: 0.04, e: 0.02 });
  const bout = nappe((u, t) => [0.032 + 0.012 * t + (u - 0.5) * 0.026 * (1 - 0.35 * doux(t, 0.8, 1)), r.yC - 0.004 - 0.15 * t, z + 0.012 + 0.012 * Math.sin(t * 1.5) + 0.004 * (1 - t)], 1, 5, { epais: 0.006, dedans: [0, 0] });
  return [
    { champ: v, maille: 0.006, triangles: 420, couleur: cuirP(v, { base: T.cuirSombre, clair: T.cuir }), nomZone: 'cuir' },
    { maillage: b, couleur: T.laitonC, nomZone: 'laiton' },
    { maillage: bout, lisse: 0.03, couleur: T.cuirSombre, nomZone: 'cuir' },
    { champ: s.corps, maille: 0.006, triangles: 220, couleur: cuirP(s.corps, { base: 0x60402b }), nomZone: 'cuir' }, { champ: s.rabat, maille: 0.0055, triangles: 200, couleur: cuirP(s.rabat, { base: T.cuirSombre, clair: T.cuirClair }), nomZone: 'cuir' }, { maillage: s.bouton, couleur: T.laitonC, nomZone: 'laiton' },
  ];
};
/** Pantalon : ample ou ajusté, avec des plis au genou et au-dessus de la botte. */
const pantalon = (c, { bas, ample = 0.008, plis = 0.005 }) => {
  const M = c.M, r = reperes(c), g = M.genou;
  const f = plis, k = r.yH - g[1], ax = [g[0], r.yH, 0], bx = [g[0], g[1] - 0.12, 0];
  const p1 = plisMembre(ax, bx, [[k - 0.055, 1.4, 185, f, 0.016], [k + 0.008, -1.4, 160, f * 1.15, 0.015], [k + 0.045, 1.2, 20, f, 0.015], [0.09, 2.5, 30, f * 0.7, 0.02]], 0.15);
  return habit(c.habillable, { region: tranche(bas, r.yC + 0.012), epaisseur: (x, y) => 0.006 + (0.002 + ample) * doux(y, r.yH - 0.06, r.yG + 0.06) * doux(y, r.yG - 0.115, r.yG - 0.06), plis: p1, bord: 0.004 });
};
def['jambes/depart'] = (c) => {
  const M = c.M, r = reperes(c), v = pantalon(c, { bas: 0.2, ample: 0.012, plis: 0.006 }), g = M.genou;
  const piece = garder(0, v.gonfle(0.0036), boite([g[0], g[1] + 0.012, 0.1], [0.036, 0.042, 0.07], 0.007, [0, 0, -7]));
  return [{ champ: v, maille: 0.0076, triangles: 1300, symetrie: true, couleur: peinture(v, T.ardoise, { clair: T.ardoiseC, fonce: T.ardoiseS }), nomZone: 'tissu' },
    { champ: piece, maille: 0.0052, triangles: 130, couleur: T.moutarde, nomZone: 'tissu' }];
};
/** Cuir ou acier d'une botte : plus clair dessus, plus sombre dessous et vers le bas. */
const botteP = (base, clair, fonce) => (s) => mele(mele(base, clair, 0.5 * borne(s.ny * 0.9 + 0.12)), fonce, borne(0.4 * borne(-s.ny) + 0.3 * doux(s.y, 0.05, 0.0)));
def['pieds/depart'] = (c) => {   // bottines, et bandes de toile croisées jusqu'au genou
  const r = reperes(c), y1 = r.yG - 0.085, b = botteNette(c, [[0.18, 0.017], [0.165, 0.0175], [0.135, 0.0125]], { cols: 10 }), nb = 4, y0 = 0.155, pas = (y1 - y0) / nb;
  const bandes = fourreau(c, Array.from({ length: nb }, (_, i) => [[y1 - i * pas, 0.0145], [y1 - (i + 1) * pas + 0.001, 0.0205]]).flat(), { biais: (a, y, j) => (((j - 1) >> 1) % 2 ? 1 : -1) * 0.0075 * Math.sin(a + 0.4), cols: 10, fermeBas: false });
  const lien = (y, e) => fourreau(c, [[y + 0.0075, e], [y - 0.0075, e]], { bord: 0.006, cols: 10, fermeBas: false });
  return [
    { maillage: b.cuir, symetrie: true, couleur: botteP(0x6a432e, 0x99694a, T.cuirNoir), nomZone: 'cuir' }, { maillage: b.semelle, symetrie: true, contour: 0.6, couleur: 0x2e211b, nomZone: 'semelle' },
    { maillage: bandes, symetrie: true, aretes: 50, couleur: (s) => mele(mele(0x9c8f74, T.ecru, 0.5 * borne(s.ny + 0.5)), 0x5a4c38, 0.7 * borne(-s.ny * 1.2)), nomZone: 'tissu' },
    { maillage: reunir([lien(y1 - 0.016, 0.0195), lien(0.165, 0.0235)]), symetrie: true, aretes: 50, couleur: T.cuirSombre, nomZone: 'cuir' },
  ];
};

// ═════════ CUIR ═════════
def['torse/cuir'] = (c) => {
  const M = c.M, r = reperes(c), H = r.H;
  const plM = plisMembre(c.B(0), c.B(r.L), [[r.T * 0.5, 1.2, 10, 0.006], [r.T * 0.78, -1.4, 170, 0.0065], [r.T * 1.0, 1.3, 190, 0.0065], [r.T + r.F * 0.2, -1, 20, 0.007], [r.T * 0.62, 1, 230, 0.004]]);
  const chemise = habit(c.habillable, { region: haut(M, { bas: r.yC + 0.02, manche: r.L - 0.075, col: H ? 0.07 : 0.057 }), epaisseur: (x, y) => 0.008 + 0.009 * doux(Math.abs(x), M.epaule[0] + 0.03, M.epaule[0] + 0.14), plis: plM, bord: 0.004 });
  const yL = r.yT + 0.085;   // haut des lames du ventre
  const cuirasse = habit(drape(c), {
    region: haut(M, { bas: r.yC - 0.02, manche: 0.012, col: H ? 0.083 : 0.069, vCol: 0, marge: 0.012 }), pente: 2.2,
    epaisseur: (x, y) => (y > yL ? 0.0185 - 0.0035 * doux(y, yL + 0.03, yL) : 0.0115 + lames(y, yL, 0.047, 0.007)), ourlet: { large: 0.012, epais: 0.0035 }, bord: 0.004,
  });
  const surD = (x, y) => poser(cuirasse, [x, y, 0.16], 0);
  // laçage et boucles sur le devant, plaque de poitrine cousue
  const fente = tube([[0, M.neck[1] - 0.075, 0.13], [0, r.yT + 0.14, 0.14], [0, yL + 0.004, 0.12]].map((p) => poser(cuirasse, p, 0)), [0.002, 0.0035, 0.002]);
  const avant = creuser(0.003, cuirasse, fente);
  const pattes = [0, 1].map((i) => { const y = yL + 0.048 + i * 0.052 * (H ? 1 : 0.9); return garder(0, sangle(cuirasse, [0, 1, 0], y, 0.0105, 0.0055), boite([0.004, y, 0.12], [0.047, 0.03, 0.1])); });
  const boucles = reunir([0, 1].map((i) => cadre(pattes[i], [0.0, yL + 0.048 + i * 0.052 * (H ? 1 : 0.9), 0.2], { l: 0.0185, h: 0.02, e: 0.0052 })));
  const couture = champ((x, y, z) => { return Math.max(Math.abs(y - (yL + 0.016)) - 0.0028, Math.abs(x) - 0.17); });
  const jC = { yH: r.yC + 0.004, ep: 0.0215, plis: 2, force: 0.002 };
  const pans = [[4, 62], [66, 114], [118, 178], [-62, -4], [-114, -66], [-178, -118]].map(([a0, a1], i) => { const cot = Math.abs((a0 + a1) / 2), f = jupe(c.habillable, { ...jC, yB: r.yOurlet + (cot > 60 && cot < 120 ? 0.06 : 0.03), a0, a1, large: [0.046, 0.06, 0.05], ourlet: (a) => 0.022 * (Math.abs(a - (a0 + a1) / 2) / ((a1 - a0) / 2)) ** 2 }); return { f, a0, a1, yB: r.yOurlet + (cot > 60 && cot < 120 ? 0.06 : 0.03) }; });
  const j = jupe(c.habillable, { yH: r.yC, yB: r.yOurlet - 0.004, ep: 0.0105, large: [0.006, 0.014, 0.008], plis: 8, force: 0.008, phase: 0.6 });
  const R180 = 180 / Math.PI, panP = (s) => { const f = doux(s.y, r.yC, r.yOurlet), g = relAng(Math.atan2(s.x, s.z) * R180, pans); return mele(mele(T.cuir, T.cuirClair, 0.45 * g), T.cuirNoir, 0.45 * f * (1 - g)); };
  const bordes = (deg) => { const g = 3.4 / deg; return [0, g, 0.36, 0.64, 1 - g, 1]; };
  return [
    { champ: chemise, maille: 0.0066, triangles: 1500, caches: [cuirasse], contour: traitCuirasse(M), couleur: peinture(chemise, 0xa59b86, { clair: T.ecru, fonce: 0x5d5240, creux: 0.85 }), nomZone: 'tissu', symetrie: false },
    { champ: avant, maille: 0.0062, triangles: 1900, symetrie: true, contour: traitCuirasse(M), couleur: cuirP(cuirasse, { base: 0x613c28, clair: 0x9a6b43, creux: 0.9, haut: M.neck[1], bas: r.yC - 0.1, degrade: 0.25 }), nomZone: 'cuir', zones: [{ nom: 'cuirBord', champ: cuirasse.lisiere(0.012), couleur: cuirP(cuirasse, { base: T.cuirSombre, clair: T.cuir }) }, { nom: 'fil', champ: couture, couleur: 0xa98556, dans: ['cuir'] }] },
    { champ: union(...pattes), maille: 0.0045, triangles: 180, couleur: cuirP(cuirasse, { base: T.cuirSombre }), nomZone: 'cuir' },
    { maillage: boucles, couleur: T.laitonC, nomZone: 'laiton' },
    ...pans.map((p) => ({ maillage: nappe(p.f, bordes(p.a1 - p.a0), [0, 0.45, 0.94, 1], { epais: 0.0095, envers: 2, zones: TOUR }), jupe: true, couleur: panP, nomZone: 'cuir', zones: [...DOUBLURE(0x33231a), { nom: 'cuirBord', champ: RIEN, couleur: T.cuirSombre }] })),
    { maillage: nappe(j, j.colonnes([0, 0.3, 0.68]), [0, 0.5, 1], { ferme: true, epais: 0.008, envers: 1 }), jupe: true, couleur: nappeP(T.rouge, T.rougeC, T.rougeS, j.pli, r.yC, r.yOurlet), nomZone: 'tissu', zones: DOUBLURE(T.rougeS) },
  ];
};
const relAng = (a, pans) => { for (const p of pans) if (a >= p.a0 && a <= p.a1) return Math.cos(((a - (p.a0 + p.a1) / 2) / (p.a1 - p.a0)) * 2.6); return 0; };
def['cou/cuir'] = (c) => foulard(c, { base: T.rouge, clair: T.rougeC, fonce: T.rougeS, gros: 1.18 });
def['epaules/cuir'] = (c) => {
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.86;
  const p = lamesEpaule(M, k, [{ t0: -108, t1: 0.03, r0: 0.0975, e: 0.0085, rangs: 5 }, { t0: 0.006, t1: 0.078, r0: 0.0905, r1: 0.101, e: 0.0085, large: 70, rangs: 2 }, { t0: 0.052, t1: 0.126, r0: 0.0915, r1: 0.1035, e: 0.0085, large: 74, rangs: 2 }]);
  const cl = reunir(p.flatMap((v, i) => [-44, 44].map((a) => tete(...v.point(a, [0.006, 0.052, 0.1][i]), 0.0095))));
  return p.map((v, i) => ({ maillage: v.maillage, symetrie: true, seul: ['padL', 'padR'], aretes: 45, contour: traitLame(M, k, i, [0.034, 0.076, 0.12][i]), couleur: lameP([0x7a4c30, 0x6c432c, 0x5e3a27][i], 0xb08350, T.cuirNoir), nomZone: 'cuir', zones: [...DOUBLURE(T.cuirNoir), { nom: 'cuirBord', champ: RIEN, couleur: T.cuirSombre }] }))
    .concat({ maillage: cl, symetrie: true, seul: ['padL', 'padR'], couleur: T.laitonC, nomZone: 'laiton' });
};
/**
 * Cape : posée sur les épaules, elle tombe derrière en grands plis. ourlet(q) : écart de hauteur du bas, q de −1 à 1.
 * large : ampleur du bas ; col : distance au corps. Maillage fin, simplifié ensuite : les plis et les dessins restent nets.
 */
function cape(c, { yBas, ourlet = () => 0, large = 1, plis = 0.03, col = 0.032, nombre = 6, galon = 0.036 }) {
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.86, y0 = M.neck[1] + 0.004, zc = M.neck[2] + 0.004, corps = union(c.habillable, drape(c), coqueAcier(c)).gonfle(col), A = 108 * (Math.PI / 180), yS = r.yE - 0.03;
  const env = (a, y) => { const s = Math.sin(a), co = -Math.cos(a); let R = 0.42; for (let i = 0; i < 60; i++) { const d = corps.d(s * R, y, zc + co * R); if (d < 5e-4) break; R -= d * 0.7; if (R < 0.05) break; } return R; };
  const phase = (a) => a * nombre + 0.7 * Math.sin(a * 2 + 0.8) + 0.4, pli = (a) => crete(phase(a)) * (0.78 + 0.22 * Math.sin(a * 3 + 1));
  const f = (u, v) => {
    const q = u * 2 - 1, a = q * A * lerp(1, 0.8, doux(v, 0.08, 0.7)), s = Math.sin(a), co = -Math.cos(a), y = lerp(y0 + 0.022 * co, yBas + ourlet(q), v ** 1.06), chute = doux(y, yS, yBas);
    const drape = 1 / Math.hypot(s / (0.226 * k), co / (0.158 * k)) + (0.05 + 0.075 * Math.abs(co)) * large * chute ** 0.7;
    const R = Math.max(lerp(Math.min(env(a, Math.max(y, yS - 0.05)), 0.205 * k) + 0.004 * borne(-co * 2), drape, doux(y, yS + 0.035, yS - 0.075)), 0.06) + plis * (0.2 + 0.8 * doux(y, yS - 0.06, yBas + 0.12)) * doux(y, yS, yS - 0.09) * pli(a) * lerp(1, 0.12, doux(Math.abs(a), 1.2, 0.78) * doux(y, yBas + 0.16, r.yT - 0.13));   // presque lisse derrière l'emblème
    // jamais plus près que cela des omoplates, même entre deux plis
    const R1 = co > 0.3 && y > yS - 0.26 ? Math.max(R, Math.min(env(a, y) - 0.002, drape + 0.034 * doux(co, 0.3, 0.6))) : R;
    return [s * R1 + 0.012 * chute, y, zc + co * R1];
  };
  f.pli = (x, z) => pli(Math.atan2(x, -(z - zc)));
  const couvre = champ((x, y, z) => Math.max(z - (zc - 0.03), Math.abs(x) - 0.178 * k, y - (y0 - 0.02), yS - 0.15 - y));
  const cols = calees(phase, -A * 0.8, A * 0.8, [0, 0.22, 0.5, 0.78]), rangs = [0, 0.06, 0.14, 0.25, 0.4, 0.58, 0.78, 1 - galon / (y0 - yBas), 1];
  return { couvre, m: nappe(f, cols, rangs, { epais: 0.0105, dedans: [0, zc], zones: BAS }), f, y0, zc, k, q: (x, z) => Math.atan2(x, -(z - zc)) / A / 0.8 };
}
/** Agrafes rondes qui tiennent la cape devant, une de chaque côté. */
const agrafes = (c) => { const M = c.M, k = reperes(c).H ? 1 : 0.86, s = c.habillable.gonfle(0.03), q = poser(s, [M.epaule[0] * 0.62, M.neck[1] - 0.055, 0.12], -0.004); return rond(q, normale(s, q), [[0.0235, 0], [0.0225, 0.0085], [0.0165, 0.0095], [0.0145, 0.006], [0.0085, 0.0105], [0, 0.012]].map((p) => p.map((v) => v * k)), 12); };
const AGRAFE = (c) => ({ maillage: agrafes(c), symetrie: true, seul: 'chest', aretes: 50, couleur: T.laitonC, nomZone: 'laiton' });
def['dos/cuir'] = (c) => {
  const r = reperes(c), yb = r.H ? 0.47 : 0.46, bord = (q) => { const a = Math.min(Math.abs(q), 1.05); return 0.13 * a ** 1.8; }, cp = cape(c, { yBas: yb, ourlet: bord, plis: 0.04 }), yF = r.yT + 0.055;
  const em = broder(cp.m, dessinFeuille(0.002, yF, 0.125));
  const clair = (s) => mele(T.creme, 0x9a8458, 0.42 - 0.42 * cp.f.pli(s.x, s.z));
  return [
    { maillage: cp.m, cape: true, couvre: cp.couvre, contour: (s) => lerp(0.35, 1, doux(cp.f.pli(s.x, s.z), -0.7, -0.1)), ao: false, couleur: nappeP(T.rouge, T.rougeC, T.rougeS, cp.f.pli, r.yE + 0.02, yb + 0.05), nomZone: 'tissu', zones: [...DOUBLURE(0x4e181c), { nom: 'galon', champ: RIEN, couleur: clair }] },
    { maillage: em, cape: em, couvre: false, contour: 0, ao: false, couleur: T.creme, nomZone: 'embleme' },
    AGRAFE(c),
  ];
};
def['mains/cuir'] = (c) => gants(c, { cuir: 0x4a3225, manchette: 0x67412b });
function gants(c, { cuir, manchette }) {
  const M = c.M, r = reperes(c);
  const gant = mailleMain(c, { g: 0.0036, fin: r.H ? 1 : 0.92 });
  const man = habit(c.habillable, { region: manchon(M, r.T + r.F * 0.3, r.L - 0.004), epaisseur: (x, y) => { const t = ((Math.abs(x) - M.epaule[0]) - (y - M.epaule[1])) * RAC; return 0.0185 + 0.0085 * doux(t, r.T + r.F * 0.5, r.T + r.F * 0.3) + 0.004 * doux(t, r.L - 0.03, r.L); }, ourlet: { large: 0.011, epais: 0.003 }, bord: 0.004 });
  const axe = v3.moins(c.B(1), c.B(0)), st = (t) => { const p = c.B(t); return sangle(man, axe, v3.scal(v3.unite(axe), p), 0.0078, 0.005, champ((x) => 0.12 - x)); }, s = [r.T + r.F * 0.66].map(st), bl = reunir([r.T + r.F * 0.66].map((t, i) => cadre(s[i], c.B(t, 0.06, 0.03), { l: 0.0155, h: 0.0155, e: 0.0046, angle: 45 })));
  return [
    { maillage: gant, symetrie: true, lisse: 0, main: gant, ao: c.habillable, couleur: (s) => mele(mele(cuir, T.cuirClair, 0.4 * borne((s.nx * Math.sign(s.x) + s.ny) * 0.7)), T.cuirNoir, 0.6 * (1 - s.ao)), nomZone: 'cuir' },
    { champ: man, maille: 0.0058, triangles: 660, symetrie: true, lisse: 0.006, couleur: cuirP(man, { base: manchette }), nomZone: 'cuir', zones: [{ nom: 'cuirBord', champ: man.lisiere(0.011), couleur: T.cuirSombre }] },
    { champ: miroir(union(...s)), maille: 0.0046, triangles: 280, symetrie: true, lisse: 0.006, couleur: T.cuirSombre, nomZone: 'cuir' },
    { maillage: bl, symetrie: true, lisse: 0.006, couleur: T.laitonC, nomZone: 'laiton' },
  ];
}
def['taille/cuir'] = (c) => {
  const M = c.M, r = reperes(c), v = doubleCeinture(c, 0.024, 0.0105, 0.05, T.cuir, 0.0195), b = cadre(v, [0, r.yC, 0.25], { l: 0.035, h: 0.036, e: 0.0075 });
  const w = sangle(union(c.habillable.gonfle(0.031)), [0.24, 1, 0.05], (0.24 * 0 + r.yC - 0.034) / Math.hypot(0.24, 1, 0.05), 0.0125, 0.007, cote(M, 0.08)), s1 = sacoche(w, [-0.12, r.yC - 0.035, -0.09], { l: 0.036, h: 0.044, e: 0.022 }), s2 = sacoche(v, [0.13, r.yC - 0.02, -0.075], { l: 0.028, h: 0.034, e: 0.018 }), cl = clous(v, [-28, 28, -48, 48].map((a) => [Math.sin(a * Math.PI / 180) * 0.25, r.yC, Math.cos(a * Math.PI / 180) * 0.25]), 0.0095);
  const sacs = union(s1.corps, s2.corps), rab = union(s1.rabat, s2.rabat);
  return [
    { champ: v, maille: 0.006, triangles: 420, couleur: cuirP(v, { base: T.cuirSombre, clair: T.cuirClair }), nomZone: 'cuir' }, { champ: w, maille: 0.006, triangles: 380, lisse: 0.02, couleur: cuirP(w, { base: 0x62402a }), nomZone: 'cuir' },
    { maillage: reunir([b, cl, s1.bouton, s2.bouton]), couleur: T.laitonC, nomZone: 'laiton' },
    { champ: sacs, maille: 0.006, triangles: 320, lisse: 0.02, couleur: cuirP(sacs, { base: 0x60402b }), nomZone: 'cuir' }, { champ: rab, maille: 0.0055, triangles: 320, lisse: 0.02, couleur: cuirP(rab, { base: T.cuirSombre, clair: T.cuirClair }), nomZone: 'cuir' },
  ];
};
def['jambes/cuir'] = (c) => {
  const M = c.M, r = reperes(c), v = pantalon(c, { bas: 0.3, ample: 0.004, plis: 0.0045 }), h = M.hanche, g = M.genou;
  const st = miroir(sangle(v, [0, 1, 0.12], lerp(g[1], h[1], 0.42), 0.0105, 0.0065, champ((x) => 0.02 - x)));
  return [{ champ: v, maille: 0.0076, triangles: 1150, symetrie: true, couleur: peinture(v, T.nuit, { clair: T.nuitC, fonce: T.nuitS }), nomZone: 'tissu' },
    { champ: st, maille: 0.0052, triangles: 260, symetrie: true, couleur: T.cuir, nomZone: 'cuir' }];
};
def['pieds/cuir'] = (c) => {   // hautes bottes à revers
  const r = reperes(c), y1 = r.yG - 0.05, yb = 0.225, b = botteNette(c, [[y1 - 0.03, 0.018], [lerp(y1, 0.14, 0.38), 0.0165], [lerp(y1, 0.14, 0.72), 0.0155], [0.14, 0.0145]], { cols: 11 });
  const rev = fourreau(c, [[y1 + 0.006, 0.0275], [y1 - 0.043, 0.0245], [y1 - 0.055, 0.0235, 2]], { biais: (a) => -0.012 * Math.cos(a) }), st = (y) => fourreau(c, [[y + 0.0105, 0.021], [y - 0.0105, 0.021]], { bord: 0.006, cols: 11 }), T0 = tourJambe(c), q = T0(yb, 1.15, 0.022);
  const bl = cadre(champ((x, y, z) => c.jambe.d(x, y, z) - 0.0205), q, { l: 0.018, h: 0.018, e: 0.0052, haut: 0.003 });
  return [
    { maillage: b.cuir, symetrie: true, couleur: botteP(0x5c3b2a, 0x8f6644, T.cuirNoir), nomZone: 'cuir' }, { maillage: b.semelle, symetrie: true, contour: 0.6, couleur: 0x2c1f1a, nomZone: 'semelle' },
    { maillage: rev, symetrie: true, aretes: 50, couleur: 0x8f6040, nomZone: 'cuir', zones: [...DOUBLURE(T.cuirNoir), { nom: 'cuirBord', champ: RIEN, couleur: T.cuirSombre }] },
    { maillage: st(yb), symetrie: true, aretes: 50, couleur: T.cuirNoir, nomZone: 'cuir' }, { maillage: bl, symetrie: true, couleur: T.laitonC, nomZone: 'laiton' },
  ];
};

// ═════════ PLAQUES ═════════
def['torse/plaques'] = (c) => {
  const M = c.M, r = reperes(c), H = r.H, k = H ? 1 : 0.86;
  const pq = plisAnneaux({ a: c.B(r.T * 0.3), b: c.B(r.L - 0.08), pas: 0.037, force: 0.0026, biais: 0.1 });
  const gambison = habit(c.habillable, { region: union(manchon(M, -0.03, r.L - 0.07), garder(0, haut(M, { bas: r.yT + 0.2, manche: 0, col: H ? 0.07 : 0.057 }))), epaisseur: 0.0135, plis: (x, y, z) => pq(Math.abs(x), y, z), bord: 0.004 });
  const yL = r.yT + 0.075, zP = H ? 0.112 : 0.108;
  // plastron : corps lissé, poitrine bombée avec une arête au milieu
  const coque = coqueAcier(c);
  const arete = (x, y, z) => (z > 0.03 ? 0.0095 * Math.max(0, 1 - Math.abs(x) / 0.055) * doux(y, yL - 0.02, yL + 0.05) * doux(y, M.neck[1] - 0.05, M.neck[1] - 0.13) : 0);
  const plastron = habit(coque, { region: haut(M, { bas: r.yC - 0.018, manche: 0.0, col: H ? 0.088 : 0.074, marge: 0.004 }), pente: 2.4, epaisseur: (x, y) => (y > yL ? 0.018 : 0.0105 + lames(y, yL, 0.041, 0.0075)), plis: arete, ourlet: { large: 0.0125, epais: 0.0045 }, bord: 0.003 });
  const tassettes = [[8, 70], [74, 122], [-70, -8], [-122, -74], [128, 176], [-176, -128]].flatMap(([a0, a1], i) => [0, 1, 2].slice(0, i < 4 ? 3 : 2).map((n) => {
    const h = 0.066, y0 = r.yC + 0.006 - n * 0.052, f0 = jupe(c.habillable, { yH: r.yC + 0.006, yB: r.yOurlet + 0.02, a0, a1, ep: 0.026, large: [0.044, 0.056, 0.046], plis: 0, force: 0, forme: 0.9 }), tot = r.yC + 0.006 - (r.yOurlet + 0.02);
    return { a0, a1, n, y0, h, f: (u, v) => { const t = (n * 0.052 + v * h) / tot, p = f0(u, borne(t)), g = 1 + (0.008 * v + 0.0035 * n) / Math.hypot(p[0], p[2]); return [p[0] * g, p[1] - (n === (i < 4 ? 2 : 1) ? 0.016 * v * (1 - (2 * u - 1) ** 2) : 0), p[2] * g]; } };
  }));
  const j = jupe(c.habillable, { yH: r.yC, yB: r.yOurlet - 0.03, ep: 0.0165, large: [0.034, 0.038, 0.032], plis: 8, force: 0.011, phase: 0.3 });
  const pan = (s) => nappe((u, v) => { const w = (0.052 + 0.02 * v) * k, x = (u - 0.5) * 2 * w, z = s * (rayon(c.habillable, s > 0 ? 0 : Math.PI, r.yC) + 0.034 + (s > 0 ? 0.03 : 0.045) * doux(v, 0, 0.35) + 0.03 * v) - s * 0.25 * x * x / w * 0.35; return [x, r.yC + 0.004 - (r.yC - r.yOurlet + 0.075) * v - 0.03 * v * (1 - Math.abs(2 * u - 1)), z]; }, [0, 0.09, 0.3, 0.5, 0.7, 0.91, 1], [0, 0.18, 0.5, 0.95, 1], { epais: 0.0085, dedans: [0, 0], envers: 3, zones: TOUR });
  const cl = clous(plastron, [[0.105 * k, yL + 0.014], [0.055 * k, yL + 0.006]].map(([x, y]) => [x, y, 0.2]), 0.009);
  return [
    { champ: gambison, maille: 0.0066, triangles: 1300, caches: [plastron], symetrie: true, contour: traitCuirasse(M), couleur: peinture(gambison, T.bleu, { clair: T.bleuC, fonce: T.bleuS, creux: 1, force: 0.75 }), nomZone: 'tissu' },
    { champ: plastron, maille: 0.0062, triangles: 2100, symetrie: true, contour: traitCuirasse(M), aretes: 40, couleur: acierP(plastron, { haut: M.neck[1], bas: r.yC - 0.15, degrade: 0.2 }), nomZone: 'acier', zones: [{ nom: 'or', champ: plastron.lisiere(0.0125), couleur: orP(plastron) }] },
    ...tassettes.map((t) => ({ maillage: nappe(t.f, 4, 1, { epais: 0.0065, envers: 1 }), jupe: true, aretes: 40, couleur: (s) => mele(T.acier, T.acierS, 0.55 * doux(s.y, t.y0 - t.h * 0.75, t.y0 - t.h * 0.1)), nomZone: 'acier', zones: [...DOUBLURE(0x2c343b)] })),
    { maillage: nappe(j, j.colonnes([0, 0.3, 0.68]), [0, 0.5, 1], { ferme: true, epais: 0.008, envers: 1 }), jupe: true, couleur: nappeP(T.bleu, T.bleuC, T.bleuS, j.pli, r.yC, r.yOurlet), nomZone: 'tissu', zones: DOUBLURE(T.bleuS) },
    ...[1, -1].map((s) => ({ maillage: pan(s), jupe: true, couleur: (q) => mele(T.bleuC, T.bleuS, 0.25 + 0.5 * doux(q.y, r.yC, r.yOurlet - 0.05)), nomZone: 'tissu', zones: [...DOUBLURE(T.bleuS), { nom: 'galon', champ: RIEN, couleur: T.laitonC }] })),
    { maillage: cl, symetrie: true, couleur: T.laitonC, nomZone: 'or' },
  ];
};
def['cou/plaques'] = (c) => {   // gorgerin d'acier à deux lames
  const M = c.M, r = reperes(c), k = r.H ? 1 : 0.84, y = M.neck[1], z = M.neck[2] + 0.008;
  const col = (y0, y1, r0, r1, inc, e = 0.0085) => champ((X, Y, Z) => { const yy = Y - inc * (Z - z), t = borne((yy - y0) / (y1 - y0)), R = lerp(r0, r1, t) * k, q = Math.hypot(X, (Z - z) * 0.98) - R; return Math.max(Math.abs(q) - e / 2, y0 - yy, yy - y1) * 0.9; }, { boite: [-0.16, y - 0.12, z - 0.16, 0.16, y + 0.14, z + 0.16], pente: 1.3 });
  const a = col(y - 0.012, y + 0.052, 0.083, 0.08, -0.28), b = habit(c.habillable.gonfle(0.022), { region: champ((X, Y, Z) => Math.max((y - 0.05 - 0.052 * (1 - Math.abs(X) / (0.125 * k)) - Y) * 0.8, Math.abs(X) - 0.122 * k, Y - (y + 0.012))), epaisseur: 0.0075, ourlet: { large: 0.0115, epais: 0.004 }, bord: 0.003 });
  return [{ champ: b, maille: 0.0058, triangles: 620, symetrie: true, aretes: 45, lisse: 0.03, seul: 'chest', couleur: acierP(b), nomZone: 'acier', caches: [c.tronc.gonfle(0.012)], zones: [{ nom: 'or', champ: b.lisiere(0.0115), couleur: orP(b) }] },
    { champ: a, maille: 0.0052, triangles: 480, symetrie: true, aretes: 45, seul: 'chest', couleur: acierP(a), nomZone: 'acier', zones: [{ nom: 'or', champ: champ((X, Y, Z) => y + 0.052 - 0.0125 - (Y + 0.28 * (Z - z))), couleur: orP(a) }] }];
};
def['epaules/plaques'] = (c) => {
  const M = c.M, r = reperes(c), k = r.H ? 1.02 : 0.85;
  const l = lamesEpaule(M, k, [{ t0: -112, t1: 0.03, r0: 0.114, e: 0.0095, large: 76, rangs: 5, aplat: 0.95, bombe: 0.004 }, { t0: 0.0, t1: 0.08, r0: 0.105, r1: 0.117, e: 0.0095, large: 78, rangs: 2 }, { t0: 0.052, t1: 0.132, r0: 0.105, r1: 0.118, e: 0.0095, large: 80, rangs: 2 }], { galon: 0.0125, cols: 7 });
  // arête relevée côté cou et nervure au sommet
  const crete = auBras(M, tube([[-0.05, 0.075, 0.065], [-0.062, 0.115, 0.0], [-0.05, 0.075, -0.075]].map((p) => p.map((v) => v * k)), [0.006, 0.0085, 0.006], { aplat: 3.2, haut: [0.35, 1, 0] }));
  const cl = reunir([[1, -46, 0.05], [1, 46, 0.05], [2, -46, 0.102], [2, 46, 0.102]].map(([i, a, t]) => tete(...l[i].point(a, t), 0.0095)));
  return l.map((v, i) => ({ maillage: v.maillage, symetrie: true, seul: ['padL', 'padR'], aretes: 45, contour: traitLame(M, k, i, [0.03, 0.078, 0.126][i]), couleur: lameP(T.acier, T.acierC, T.acierS), nomZone: 'acier', zones: [...DOUBLURE(0x2c343b), { nom: 'or', champ: RIEN, couleur: T.laitonC }] }))
    .concat({ champ: miroir(crete), maille: 0.0055, triangles: 130, symetrie: true, seul: ['padL', 'padR'], couleur: orP(miroir(crete)), nomZone: 'or' }, { maillage: cl, symetrie: true, seul: ['padL', 'padR'], couleur: T.laitonC, nomZone: 'or' });
};
def['dos/plaques'] = (c) => {
  const r = reperes(c), yb = 0.27, bord = (q) => 0.05 * Math.min(Math.abs(q), 1.05) ** 2, cp = cape(c, { yBas: yb, large: 1.2, col: 0.038, plis: 0.045, nombre: 7, ourlet: bord, galon: 0.042 }), yF = r.yT + 0.06;
  const em = broder(cp.m, dessinSoleil(0.002, yF, 1.15));
  const clair = (s) => mele(T.laitonC, T.laiton, 0.5 - 0.45 * cp.f.pli(s.x, s.z));
  return [{ maillage: cp.m, cape: true, couvre: cp.couvre, contour: (s) => lerp(0.35, 1, doux(cp.f.pli(s.x, s.z), -0.7, -0.1)), ao: false, couleur: nappeP(T.bleu, T.bleuC, T.bleuS, cp.f.pli, r.yE + 0.02, yb + 0.05), nomZone: 'tissu', zones: [...DOUBLURE(0x14243d), { nom: 'galon', champ: RIEN, couleur: clair }] },
    { maillage: em, cape: em, couvre: false, contour: 0, ao: false, couleur: T.laitonC, nomZone: 'embleme' },
    AGRAFE(c)];
};
def['mains/plaques'] = (c) => {
  const M = c.M, r = reperes(c), axe = v3.unite(v3.moins(c.B(1), c.B(0))), tt = (x, y) => ((Math.abs(x) - M.epaule[0]) - (y - M.epaule[1])) * RAC;
  const gant = mailleMain(c, { g: 0.0042, fin: r.H ? 1 : 0.92 });
  const cloche = habit(c.habillable, { region: manchon(M, r.T + r.F * 0.34, r.L + 0.012), epaisseur: (x, y) => { const t = tt(x, y); return 0.0165 + 0.03 * doux(t, r.L - 0.04, r.T + r.F * 0.32) ** 1.5; }, ourlet: { large: 0.012, epais: 0.0035 }, bord: 0.003, creux: 0.03, paroi: 0.012 });
  // plaque du dos de la main, en deux lames
  const dosL = [0, 1].map((n) => nappe((u, v) => { const z = (u - 0.5) * 2 * (0.0455 - 0.002 * n), y = 0.006 - n * 0.046 - v * 0.052; return c.B(r.L - y * M.main, (0.0265 + 0.0022 * v - 0.0012 * n - 7 * z * z) * M.main, z * M.main); }, 4, 1, { epais: 0.0055, envers: 1, dehors: () => [1, 1, 0] }));
  return [
    { maillage: gant, symetrie: true, lisse: 0, main: gant, ao: c.habillable, couleur: (s) => mele(mele(0x6c7782, T.acierC, 0.5 * borne((s.nx * Math.sign(s.x) + s.ny) * 0.7)), T.acierS, 0.7 * (1 - s.ao)), nomZone: 'acier' },
    ...dosL.map((m) => ({ maillage: m, symetrie: true, lisse: 0, aretes: 45, couleur: T.acierC, nomZone: 'acier' })),
    { champ: cloche, maille: 0.0055, triangles: 700, symetrie: true, lisse: 0.006, aretes: 45, couleur: acierP(cloche), nomZone: 'acier', zones: [{ nom: 'or', champ: champ((x, y) => tt(x, y) - (r.T + r.F * 0.34) - 0.0125), couleur: orP(cloche) }] },
  ];
};
def['taille/plaques'] = (c) => {
  const M = c.M, r = reperes(c), v = doubleCeinture(c, 0.0215, 0.0115, 0.03, T.cuir, 0.0275), z = rayon(v, 0, r.yC);
  const med = rond([0, r.yC, z - 0.004], [0, 0, 1], [[0.036, 0], [0.036, 0.011], [0.029, 0.014], [0.025, 0.0095], [0.013, 0.0095], [0.009, 0.015], [0, 0.017]], 14), pl = clous(v, [38, 68, 98, 128, 158].flatMap((a) => [a, -a]).map((a) => { const g = a * Math.PI / 180; return [Math.sin(g) * 0.3, r.yC, Math.cos(g) * 0.3]; }), 0.0105);
  return [{ champ: v, maille: 0.006, triangles: 400, couleur: cuirP(v, { base: T.cuirNoir, clair: T.cuir }), nomZone: 'cuir' }, { maillage: med, aretes: 40, couleur: T.laitonC, nomZone: 'or' }, { maillage: pl, couleur: T.laitonC, nomZone: 'or' }];
};
def['jambes/plaques'] = (c) => {
  const M = c.M, r = reperes(c), v = pantalon(c, { bas: 0.3, ample: 0.004, plis: 0.0035 }), h = M.hanche, g = M.genou;
  const cuisse = fourreau(c, [[h[1] - 0.1, 0.0215], [lerp(g[1], h[1], 0.5), 0.0225], [g[1] + 0.085, 0.0225], [g[1] + 0.07, 0.0235, 2]], { arete: 0.006, biais: (a) => 0.012 * Math.cos(a) });
  const k = r.H ? 1 : 0.92, genou = rond([g[0] + 0.005, g[1] + 0.004, g[2] + 0.064 * k], [0.12, 0.02, 1], [[0.074, -0.058], [0.067, -0.002], [0.055, 0.012], [0.046, 0.0265], [0.024, 0.037], [0, 0.0405]].map((p) => p.map((q) => q * k)), 12, { aplat: 1.06, zones: (i) => (i === 1 ? 2 : 0) });
  return [{ champ: v, maille: 0.0076, triangles: 450, symetrie: true, couleur: peinture(v, T.bleuS, { clair: T.bleu, fonce: 0x0e1b30 }), nomZone: 'tissu', caches: [garder(0, c.habillable.gonfle(0.018), tranche(g[1] + 0.09, h[1] - 0.12))] },
    { maillage: cuisse, symetrie: true, aretes: 50, couleur: lameP(T.acier, T.acierC, T.acierS), nomZone: 'acier', zones: [...DOUBLURE(0x2c343b), { nom: 'or', champ: RIEN, couleur: T.laitonC }] },
    { maillage: genou, symetrie: true, aretes: 50, os: 'genou', couleur: T.acierC, nomZone: 'acier', zones: [...DOUBLURE(0x2c343b), { nom: 'or', champ: RIEN, couleur: T.laitonC }] }];
};
def['pieds/plaques'] = (c) => {   // grèves et chaussures d'acier
  const r = reperes(c), y1 = r.yG - 0.045, b = botteNette(c, [[0.2, 0.0115], [0.14, 0.0125]], { lames: true });
  const greve = fourreau(c, [[y1, 0.0265, 2], [y1 - 0.013, 0.0255, 2], [lerp(y1, 0.13, 0.4), 0.0225], [lerp(y1, 0.13, 0.78), 0.0195], [0.128, 0.0245]], { arete: 0.007, biais: (a, y) => 0.014 * Math.cos(a) * doux(y, 0.3, 0.42) + 0.01 * Math.cos(a) * doux(y, 0.2, 0.13) });
  return [
    { maillage: greve, symetrie: true, aretes: 50, couleur: lameP(T.acier, T.acierC, T.acierS), nomZone: 'acier', zones: [...DOUBLURE(0x2c343b), { nom: 'or', champ: RIEN, couleur: T.laitonC }] },
    { maillage: b.cuir, symetrie: true, aretes: 40, couleur: botteP(T.acier, T.acierC, T.acierS), nomZone: 'acier' }, { maillage: b.semelle, symetrie: true, contour: 0.6, couleur: 0x2b2623, nomZone: 'semelle' },
  ];
};

/** Triangles accordés aux volumes de chaque pièce, qui se les partagent (les maillages directs viennent en plus). */
export const BUDGETS = {
  linge: { torse: 1840, jambes: 860 },
  depart: { tete: 330, cou: 100, epaules: 190, dos: 840, torse: 1840, mains: 300, taille: 460, jambes: 660, pieds: 940, arme: 250, bouclier: 60 },
  cuir: { tete: 280, cou: 300, epaules: 830, dos: 1050, torse: 1700, mains: 330, taille: 500, jambes: 640, pieds: 860, arme: 300, bouclier: 60 },
  plaques: { tete: 820, cou: 420, epaules: 130, dos: 1090, torse: 1640, mains: 240, taille: 280, jambes: 640, pieds: 880, arme: 320, bouclier: 600 },
};
