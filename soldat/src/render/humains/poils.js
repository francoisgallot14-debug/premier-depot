// Coiffures et barbes : quelles pièces, et comment une coiffure taillée pour un genre va à l'autre.

const AFFINE = {};
/** Ajuste une pièce taillée pour la tête d'un genre à celle de l'autre : [ex, ey, ez, px, py, pz], d'après le crâne (coiffure « ras », la même pour les deux). */
function ajuste(banque, de, vers) {
  if (de === vers) return null; const cle = de + vers; if (AFFINE[cle]) return AFFINE[cle]; const B = (g) => { const P = banque.pieces[g]['cheveux/ras'].pos, r = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < P.length; i++) { r[i % 3] = Math.min(r[i % 3], P[i]); r[i % 3 + 3] = Math.max(r[i % 3 + 3], P[i]); } return r; }, a = B(de), b = B(vers), e = [0, 1, 2].map((k) => (b[k + 3] - b[k]) / (a[k + 3] - a[k]));
  return (AFFINE[cle] = [...e, ...[0, 1, 2].map((k) => b[k] - a[k] * e[k])]);
}
// Hauteurs : yeux de l'homme à 1,699 m, de la femme à 1,6565 m. coude [y, k] : sous cette hauteur, la pièce est raccourcie (k < 1) ou allongée.
const RAS = ['homme', 'ras', { gonfle: 0.0015 }], FOND = ['homme', 'ras', { gonfle: 0.0015, leger: true }];
const COIFFURES = {
  courts: [RAS], raie: [['homme', 'raie']], ebouriffes: [FOND, ['homme', 'ebouriffes']], boucles: [FOND, ['homme', 'boucles']],
  mi_longs: [['femme', 'longs', { coude: [1.645, 0.56] }]], longs: [['femme', 'longs', { coude: [1.6, 1.22] }]], macarons: [['femme', 'tire'], ['femme', 'boules']],
  queue: [['femme', 'tire'], ['femme', 'queue']], tresse: [['femme', 'tire'], ['femme', 'tresse']], chignon: [['femme', 'tire'], ['femme', 'boules', { sans: (P, i) => P[i] > 0, avance: [0.1, 0.012, -0.052] }]],
};
const SOUS_CASQUE = new Set(['longs', 'mi_longs']);   // ce qui pend sous un bord reste visible
const barbeSeule = (f) => ({ sans: (P, i) => !f(Math.abs(P[i]), P[i + 1] - 1.699, P[i + 2]) });
const BARBES = {
  courte: { coude: [1.612, 0.62] }, longue: { coude: [1.607, 2.5], effile: 0.35 },
  moustache: barbeSeule((x, y) => y > -0.077 && y < -0.045 && x < 0.036), bouc: { ...barbeSeule((x, y) => x < 0.03 && y < -0.045), coude: [1.6, 1.35] },
};
/** Pièces d'une coiffure. coiffe : ce qui est porté sur la tête ('casque', 'capuche', 'chapeau' ou null). */
export function coiffure(banque, genre, nom, coiffe) {
  if (coiffe === 'capuche' || !COIFFURES[nom]) return []; const L = coiffe ? (SOUS_CASQUE.has(nom) ? COIFFURES[nom] : coiffe === 'chapeau' && nom !== 'rase' ? [RAS] : []) : COIFFURES[nom];
  return L.map(([g, n, o]) => ({ p: banque.pieces[g][`cheveux/${n}`], cheveux: ajuste(banque, g, genre), ...o, ...(coiffe && n === 'longs' ? { sans: (P, i) => P[i + 1] > 1.692 } : null) }));
}
export function barbe(banque, genre, nom) { return BARBES[nom] ? [{ p: banque.pieces.homme['cheveux/barbe'], cheveux: ajuste(banque, 'homme', genre), ...BARBES[nom] }] : []; }
