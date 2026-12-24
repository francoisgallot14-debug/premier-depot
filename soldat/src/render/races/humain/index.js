// La race humaine telle que la page l'utilise. Une autre race = un dossier comme celui-ci, avec les mêmes noms, et une ligne dans ../index.js.
import texte from './banque.js';
import { MESURES, squeletteDe } from './squelette.js';
import { deformation, deformer } from './carrure.js';
import { teintesDe, codee, traduire } from './couleurs.js';
import { piecesDeTete, retouche } from './traits.js';
import { exprime } from './expressions.js';
import { COUVRE_TETE, CAPES } from '../garde-robe.js';

const doux = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sous un casque, les cheveux longs sont serrés contre la nuque, puis reprennent leur volume. */
const SERRE = { cle: 'casque', fait: (p, pos, M) => {
  const k = M.tete, z0 = M.zTete - 0.012 * k;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], z = pos[i + 2] - z0, r = Math.hypot(x, z) / k, f = doux((pos[i + 1] - M.yeux) / k, -0.23, -0.1), but = r > 0.11 ? 0.11 + (r - 0.11) * 0.2 : r, q = (r + (but - r) * f) / (r || 1);
    pos[i] = x * q; pos[i + 2] = z0 + z * q;
  }
} };
/** Sous une cape, le dos de l'habit se tasse un peu : il ne perce pas le tissu. */
const TASSE = { cle: 'cape', fait: (p, pos, M) => { const h = M.neck[1]; for (let i = 0; i < pos.length; i += 3) pos[i + 2] += 0.018 * doux(pos[i + 2], -0.045, -0.085) * doux(pos[i + 1], h - 0.03, h - 0.06) * doux(pos[i + 1], h - 0.36, h - 0.26); } };
/** La barbe a son propre trait : celui de la mâchoire, dessous, la percerait. */
const RASE = { cle: 'barbe', trait: (p, lis, M) => { for (let i = 0; i < lis.length; i += 3) { const y = p.pos[i + 1] - M.yeux, z = p.pos[i + 2] - M.zTete; if (y < 0.012 && y > -0.17 && z > -0.03) for (let q = 0; q < 3; q++) lis[i + q] *= 0.1; } } };
/** Dans un gant, la manche et la peau sont serrées autour du bras : elles ne percent pas le poignet quand le bras tourne. */
const debuts = new Map();
function serreGant(gant, genre) {
  const [ex, ey, ez] = MESURES[genre].epaule, q = Math.SQRT1_2, long = (P, i) => ((Math.abs(P[i]) - ex) - (P[i + 1] - ey)) * q;
  if (!debuts.has(gant.id)) { let t = 9; for (let i = 0; i < gant.pos.length; i += 3) t = Math.min(t, long(gant.pos, i)); debuts.set(gant.id, t); }
  const t0 = debuts.get(gant.id);
  return { cle: gant.id, fait: (p, pos) => {
    for (let i = 0; i < pos.length; i += 3) {
      let f = 0.3 * doux(long(pos, i), t0 + 0.008, t0 + 0.035); if (!f || Math.abs(pos[i]) < ex) continue;
      let u = ((Math.abs(pos[i]) - ex) + (pos[i + 1] - ey)) * q;   // écart à l'axe du bras, dans le plan du corps
      if (Math.abs(u) > 0.1) f = 0;                                // le bas de la tunique, pas la manche
      const s = pos[i] < 0 ? -1 : 1; u *= f;
      pos[i] -= s * u * q; pos[i + 1] -= u * q; pos[i + 2] -= (pos[i + 2] - ez) * f;
    }
  } };
}
/** Casque tenu sous le bras gauche. */
const SOUS_BRAS = { cle: 'bras', os: 'helmet', fait: (p, pos, M) => { for (let i = 0; i < pos.length; i += 3) { pos[i + 1] += M.epaule[1] - M.yeux - 0.03; pos[i + 2] += 0.01; } } };
const VISAGE = 0.35;   // le visage ignore l'ombre de ce qui le touche, sur cette distance (m)

/**
 * Tous les morceaux d'un personnage : [{ id, caches, retouches, recul, tenu }].
 * porte : { emplacement: modèle } ; caches : ce qui peut masquer des triangles de ce morceau (noms des masques, « torse/cuir »).
 */
function morceaux({ perso, porte, existe, piece, places, casque }) {
  const g = perso.genre, T = piecesDeTete(existe, perso), dessus = Object.entries(porte).filter(([e]) => e !== 'arme' && e !== 'bouclier').map(([e, m]) => `${places[e]}/${m}`), l = [];
  const met = (id, plus = {}) => { if (id && existe(id)) l.push({ id, caches: dessus, retouches: [], recul: 0, ...plus, ...(plus.retouches && { retouches: plus.retouches.filter(Boolean) }) }); };
  const gant = porte.mains && piece(`${g}/${places.mains}/${porte.mains}`), nu = piece(`${g}/bras`).masques[`${places.mains}/${porte.mains}`], serre = gant && serreGant(gant, g);
  const mainCachee = nu && nu.reduce((a, b) => a + b, 0) > nu.length / 2;   // vrai gant, et non simple bande au poignet
  met(`${g}/bras`, { retouches: [mainCachee && serre] }); if (!porte.pieds) met(`${g}/jambes`);   // toutes les chaussures montent plus haut que le bas des pantalons
  met(T.tete, { caches: T.nomBarbe ? [...dessus, `barbe/${T.nomBarbe}`] : dessus, retouches: [retouche('tete', perso), T.barbe && RASE], recul: VISAGE });
  met(T.yeux, { recul: VISAGE }); met(T.cils, { recul: VISAGE }); met(T.sourcils, { recul: VISAGE, retouches: [retouche('sourcils', perso)] });
  const couvre = porte.tete && casque === 'tete' && COUVRE_TETE.has(`coiffe/${porte.tete}`);
  met(T.cheveux, couvre ? { caches: ['casque'], retouches: [SERRE] } : { caches: [] });
  met(T.barbe, { recul: VISAGE });
  for (const e in porte) {
    if (e === 'arme' || e === 'bouclier') { met(`${places[e]}/${porte[e]}`, { tenu: e }); continue; }
    met(`${g}/${places[e]}/${porte[e]}`, { retouches: [e === 'torse' && serre, e === 'torse' && CAPES.has(`dos/${porte.dos}`) && TASSE, e === 'tete' && casque === 'bras' && SOUS_BRAS] });
  }
  return l;
}

export const HUMAIN = { id: 'humain', texte, squeletteDe, deformation, deformer, teintesDe, codee, traduire, morceaux, exprime, tenus: 1 /* taille des objets tenus */ };
