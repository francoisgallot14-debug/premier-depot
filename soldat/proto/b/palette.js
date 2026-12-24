// Couleurs des tenues, et façons de les poser : clair sur les arêtes, foncé dans les creux.
import { doux, mele } from '../../src/render/sculpt.js';
import { peinture } from './outils.js';

export const T = {
  lin: 0xb9af9b, galon: 0x9a8a6c, ardoise: 0x4d5a68, ardoiseC: 0x74848f, ardoiseS: 0x2a323e, nuit: 0x39404a, nuitC: 0x5b6671, nuitS: 0x1c2027, linSombre: 0x786c58, ecru: 0xcec5b2, moutarde: 0x96733f, moutardeC: 0xc49d63, moutardeS: 0x5c4527,
  cuir: 0x6e452d, cuirClair: 0xa0734a, cuirSombre: 0x43301f, cuirNoir: 0x2c1e19, rouge: 0x8c312c, rougeC: 0xbb5340, rougeS: 0x561b20, creme: 0xd2c29c,
  bleu: 0x30537f, bleuC: 0x5583b0, bleuS: 0x1b3050, acier: 0x7d8995, acierC: 0xb4c0c9, acierS: 0x4b5662, laiton: 0xa37a37, laitonC: 0xdcbb6a, laitonS: 0x67471f, brun: 0x4a382c,
};
export const cuirP = (v, o = {}) => peinture(v, o.base ?? T.cuir, { clair: T.cuirClair, fonce: T.cuirNoir, force: 0.8, h: 0.008, ...o });
export const acierP = (v, o = {}) => peinture(v, o.base ?? T.acier, { clair: T.acierC, fonce: T.acierS, force: 0.75, creux: 0.8, h: 0.008, ...o });
export const orP = (v, o = {}) => peinture(v, o.base ?? T.laiton, { clair: T.laitonC, fonce: T.laitonS, force: 0.7, h: 0.006, ...o });
/** Couleur d'une nappe : claire sur les crêtes des plis, foncée au fond et vers le bas. */
export const nappeP = (base, clair, fonce, pli, y0, y1) => (s) => { const p = pli(s.x, s.z), f = doux(s.y, y0, y1); const c = p > 0 ? mele(base, clair, p * 0.5 * f) : mele(base, fonce, -p * 0.62 * f); return mele(c, fonce, 0.3 * f * f); };
