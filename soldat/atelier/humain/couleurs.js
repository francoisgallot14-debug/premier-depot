// Les couleurs au choix du joueur, et la traduction des pièces « codées » (peau, cheveux, iris) vers ces couleurs.
import { versRgb, mele } from '../../src/render/sculpt.js';

export const PEAUX = {
  clair: { nom: 'Clair', peau: 0xeebca8, rose: 0xd96a66, clair: 0xffe6d6, ombre: 0xa0586a, levre: 0xc46a64, bouche: 0x6a2c30 },
  dore: { nom: 'Doré', peau: 0xbf8a74, rose: 0xa54d47, clair: 0xf0c19c, ombre: 0x7e4248, levre: 0xa55650, bouche: 0x552428 },
  brun: { nom: 'Brun', peau: 0x7b4f43, rose: 0x6c2f2e, clair: 0xbc8462, ombre: 0x4c2834, levre: 0x7a3e36, bouche: 0x361618 },
  ebene: { nom: 'Ébène', peau: 0x48312d, rose: 0x461e24, clair: 0x8c5e48, ombre: 0x2e1a2c, levre: 0x582b2c, bouche: 0x1e0c0e },
};
export const CHEVEUX = {   // base, pointe claire, creux
  noir: { nom: 'Noir', base: 0x262021, clair: 0x57494e, creux: 0x0e0a0d },
  brun: { nom: 'Brun', base: 0x5a3220, clair: 0x9c6238, creux: 0x28130f },
  chatain: { nom: 'Châtain clair', base: 0x94602f, clair: 0xcf974f, creux: 0x4c2a18 },
  blond: { nom: 'Blond', base: 0xc99a52, clair: 0xf3d897, creux: 0x7c4c2a },
  roux: { nom: 'Roux', base: 0x9c4024, clair: 0xe08244, creux: 0x4e1a14 },
  gris: { nom: 'Gris', base: 0x8f9096, clair: 0xd6d8dc, creux: 0x4a4852 },
};
export const YEUX = { brun: 0x7a4522, vert: 0x5a9a4a, bleu: 0x3f86c4, gris: 0x8598a4, ambre: 0xc58a2c };

/** Copie d'une pièce, repeinte : p codée → couleurs choisies. */
export function traduire(p, { peau, cheveux, yeux, melange = 0.4 }) {
  const col = Float32Array.from(p.col), n = p.zones, P = {}, C = {};
  for (const k in peau) if (typeof peau[k] === 'number') P[k] = versRgb(peau[k]);
  for (const k in cheveux) if (typeof cheveux[k] === 'number') C[k] = versRgb(cheveux[k]);
  const Y = versRgb(yeux), PC = mele(P.peau, C.base, melange), UN = [1, 1, 1], OMBRE = P.ombre.map((v, i) => Math.min(1, v / Math.max(P.peau[i], 0.01)) * 0.9);
  for (let i = 0; i < col.length; i += 3) {
    const z = n[p.zone[i / 3]], a = col[i], b = col[i + 1], c = col[i + 2];
    let o = null;
    if (z === 'peau' || z === 'cuirChevelu' || z === 'levres') {
      o = mele(z === 'levres' ? P.levre : z === 'cuirChevelu' ? PC : P.peau, P.rose, b * 0.5); o = mele(o, P.clair, c * 0.5);
      const m = mele(OMBRE, UN, a); o = o.map((v, k) => v * m[k]);
    } else if (z === 'bouche') o = P.bouche;
    else if (z === 'cheveux') { o = mele(C.base, C.clair, b); o = mele(o, C.creux, c); o = o.map((v) => v * (0.5 + a)); }   // rouge : 0,5 = tel quel
    else if (z === 'iris') o = Y.map((v) => Math.min(1, v * a * 1.25 + (a > 0.7 ? (a - 0.7) * 0.25 : 0)));
    if (o) { col[i] = o[0]; col[i + 1] = o[1]; col[i + 2] = o[2]; }
  }
  return { ...p, col };
}
