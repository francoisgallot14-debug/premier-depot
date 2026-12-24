// Les couleurs au choix du joueur (mêmes identifiants que src/core/perso.js), et la traduction des pièces « codées »
// (peau, cheveux, iris) vers ces couleurs. Ici ce sont les couleurs dans la lumière du jeu : elles diffèrent des pastilles de l'écran.

export const PEAUX = {
  porcelaine: { peau: 0xf6d0c0, rose: 0xe07f7c, clair: 0xfff1e8, ombre: 0xb0687a, levre: 0xd07a76, bouche: 0x743438 },
  clair: { peau: 0xeebca8, rose: 0xd96a66, clair: 0xffe6d6, ombre: 0xa0586a, levre: 0xc46a64, bouche: 0x6a2c30 },
  peche: { peau: 0xd9a48c, rose: 0xc05c56, clair: 0xf9d5b8, ombre: 0x905059, levre: 0xb66058, bouche: 0x602830 },
  dore: { peau: 0xbf8a74, rose: 0xa54d47, clair: 0xf0c19c, ombre: 0x7e4248, levre: 0xa55650, bouche: 0x552428 },
  hale: { peau: 0xa7745f, rose: 0x90433d, clair: 0xdca981, ombre: 0x6b3840, levre: 0x964c45, bouche: 0x4a2022 },
  ambre: { peau: 0x906050, rose: 0x7d3835, clair: 0xcd9670, ombre: 0x5b303a, levre: 0x87453d, bouche: 0x401b1d },
  brun: { peau: 0x7b4f43, rose: 0x6c2f2e, clair: 0xbc8462, ombre: 0x4c2834, levre: 0x7a3e36, bouche: 0x361618 },
  ebene: { peau: 0x48312d, rose: 0x461e24, clair: 0x8c5e48, ombre: 0x2e1a2c, levre: 0x582b2c, bouche: 0x1e0c0e },
};
export const CHEVEUX = {   // base, pointe claire, creux
  noir: { base: 0x262021, clair: 0x57494e, creux: 0x0e0a0d },
  brun_fonce: { base: 0x3c2219, clair: 0x74482f, creux: 0x1a0c0b },
  brun: { base: 0x5a3220, clair: 0x9c6238, creux: 0x28130f },
  chatain: { base: 0x774826, clair: 0xb57b42, creux: 0x3a1f14 },
  chatain_clair: { base: 0x94602f, clair: 0xcf974f, creux: 0x4c2a18 },
  blond_fonce: { base: 0xab7b3c, clair: 0xdfb56a, creux: 0x643a1f },
  blond: { base: 0xc99a52, clair: 0xf3d897, creux: 0x7c4c2a },
  blond_pale: { base: 0xdcc08a, clair: 0xfff0c6, creux: 0x957048 },
  auburn: { base: 0x70291c, clair: 0xb0563a, creux: 0x340f0f },
  roux: { base: 0x9c4024, clair: 0xe08244, creux: 0x4e1a14 },
  gris: { base: 0x8f9096, clair: 0xd6d8dc, creux: 0x4a4852 },
  blanc: { base: 0xcfcfcf, clair: 0xffffff, creux: 0x84828e },
};
export const YEUX = { noir: 0x3a2a26, brun: 0x7a4522, noisette: 0x9c6a34, miel: 0xc58a2c, vert: 0x5a9a4a, gris: 0x8598a4, bleu: 0x3f7cc4, bleu_clair: 0x74bce0 };

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (h) => [lin((h >> 16) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
const tous = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)])), borne = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const CODEES = { peau: 1, cuirChevelu: 1, levres: 1, bouche: 2, cheveux: 3, iris: 4 };

/** Les couleurs d'un personnage, prêtes pour traduire(). melange : part des cheveux dans le cuir chevelu. */
export function teintesDe({ peau, couleurCheveux, couleurYeux }, melange = 0.4) {
  const P = tous(PEAUX[peau] || PEAUX.clair), C = tous(CHEVEUX[couleurCheveux] || CHEVEUX.brun);
  return { cle: `${peau} ${couleurCheveux} ${couleurYeux} ${melange}`, P, C, Y: rgb(YEUX[couleurYeux] || YEUX.brun),
    fond: { peau: P.peau, levres: P.levre, cuirChevelu: P.peau.map((v, i) => v + (C.base[i] - v) * melange) }, ombre: P.ombre.map((v, i) => Math.min(1, v / Math.max(P.peau[i], 0.01)) * 0.9) };
}
/** Vrai si la pièce contient des couleurs codées. zones : noms des zones de la banque. */
export const codee = (p, zones) => { for (let i = 0; i < p.zone.length; i++) if (CODEES[zones[p.zone[i]]]) return true; return false; };
/** Couleurs d'une pièce une fois traduites (nouveau tableau). */
export function traduire(p, zones, t) {
  const col = new Float32Array(p.col), Z = zones.map((n) => CODEES[n] || 0), F = zones.map((n) => t.fond[n] || null), { P, C, Y, ombre } = t;
  for (let v = 0, i = 0; i < col.length; v++, i += 3) {
    const z = Z[p.zone[v]]; if (!z) continue;
    const a = col[i], b = borne(col[i + 1]), c = borne(col[i + 2]);
    for (let k = 0; k < 3; k++) {
      let o;
      if (z === 1) { const f = F[p.zone[v]][k]; o = f + (P.rose[k] - f) * b * 0.5; o += (P.clair[k] - o) * c * 0.5; o *= ombre[k] + (1 - ombre[k]) * a; }
      else if (z === 2) o = P.bouche[k];
      else if (z === 3) { o = C.base[k] + (C.clair[k] - C.base[k]) * b; o += (C.creux[k] - o) * c; o *= 0.5 + a; }   // rouge : 0,5 = tel quel
      else o = Math.min(1, Y[k] * a * 1.25 + (a > 0.7 ? (a - 0.7) * 0.25 : 0));
      col[i + k] = o;
    }
  }
  return col;
}
