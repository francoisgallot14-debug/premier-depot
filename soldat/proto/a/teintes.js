// Couleurs au choix du joueur. Les pièces de peau, de cheveux et d'yeux sont fabriquées une seule fois avec des DOSAGES à la
// place des couleurs ; teindre() les transforme en vraies couleurs. Changer de teint ou de cheveux est donc immédiat.
import { versRgb } from '../../src/render/sculpt.js';

/** Teints : base, rougeur (joues, nez), lèvres, ombre, lumière. Du plus clair au plus foncé. */
export const PEAUX = {
  claire: { base: 0xe6bfa6, rouge: 0xd47f69, levre: 0xbf6a62, ombre: 0xa07062, clair: 0xffeadb },
  doree: { base: 0xc79f86, rouge: 0xb5674f, levre: 0x9c5145, ombre: 0x7b4d3a, clair: 0xe6c8ae },
  brune: { base: 0x84604f, rouge: 0x7f4236, levre: 0x733c35, ombre: 0x47291f, clair: 0xad8a74 },
  foncee: { base: 0x563a31, rouge: 0x6a2f25, levre: 0x6b352d, ombre: 0x281512, clair: 0x7f5c4b },
};
export const CHEVEUX = {
  noir: { fond: 0x17141a, clair: 0x47424f }, brun: { fond: 0x3a1f14, clair: 0x85502f }, roux: { fond: 0x5f2412, clair: 0xb9602f }, blond: { fond: 0x7d5a33, clair: 0xdcbd80 }, gris: { fond: 0x5d6067, clair: 0xc9cbcd },
};
/** Yeux : haut de l'iris, bas de l'iris. */
export const YEUX = { brun: [0x4a2412, 0xa8622c], vert: [0x1f4a34, 0x7fb463], bleu: [0x1d4470, 0x74b4dc], gris: [0x3c4a55, 0xa3b6be], ambre: [0x6e3a0c, 0xe0a13a] };

const L = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, versRgb(v)]));
const m3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Rend une copie de la pièce aux couleurs demandées : { peau, cheveux, yeux } (noms des palettes ci-dessus, ou palettes). */
export function teindre(piece, { peau = 'claire', cheveux = 'brun', yeux = 'brun' } = {}) {
  const P = L(PEAUX[peau] || peau), C = L(CHEVEUX[cheveux] || cheveux), [h, b] = (YEUX[yeux] || yeux).map(versRgb), noir = versRgb(0x100a0c);
  const f = {
    peau: (r, g, l) => m3(m3(m3(P.base, P.ombre, g), P.rouge, r), P.clair, l),
    levres: (r, g, l) => m3(m3(P.levre, P.base, r), P.ombre, g).map((v) => v * (1 + l)),
    bouche: () => m3(P.levre, noir, 0.72),
    cils: () => m3(C.fond, versRgb(0x1c0f0c), 0.7),
    cheveux: (r, g) => m3(C.fond, C.clair, r).map((v) => v * (0.38 + 0.62 * g)),
    boucles: (r, g) => m3(C.fond, C.clair, r * 0.85).map((v) => v * (0.42 + 0.58 * g)),
    iris: () => m3(h, noir, 0.62), iris2: (r) => m3(h, b, r),
    crane: (r, g, l) => m3(m3(m3(P.base, P.ombre, g), m3(C.fond, C.clair, 0.12), 0.66), P.clair, l * 0.35),
  };
  const F = piece.zones.map((z) => f[z]);
  if (!F.some(Boolean)) return piece;
  const col = Float32Array.from(piece.col);
  for (let i = 0; i < piece.zone.length; i++) {
    const g = F[piece.zone[i]];
    if (g) { const c = g(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  }
  return { ...piece, col };
}
