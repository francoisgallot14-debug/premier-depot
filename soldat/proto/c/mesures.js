// Les mesures des deux corps (mètres) et leur squelette. Pose de repos : debout, bras écartés à 45°.
// Chaque os des bras et des jambes a son axe -y le long du membre : une rotation nulle = membre qui pend droit.
// Les noms sont ceux de src/render/hero.js ; en plus : neck, doigts, pouces, épaulières, mèches, cape, casque sous le bras.

export const MESURES = {
  homme: {
    taille: 1.8, tete: 1.035, yTete: 1.548, zTete: 0.004,
    hips: [0, 0.965, 0], spine: [0, 1.075, -0.008], chest: [0, 1.21, -0.012], neck: [0, 1.478, -0.03], head: [0, 1.57, -0.012],
    epaule: [0.18, 1.423, -0.018], bras: 0.288, avant: 0.258,
    hanche: [0.092, 0.925, 0], genou: [0.108, 0.5, 0.008], cheville: [0.116, 0.088, -0.018],
  },
  femme: {
    taille: 1.7, tete: 0.985, yTete: 1.461, zTete: 0.004,
    hips: [0, 0.915, 0], spine: [0, 1.018, -0.008], chest: [0, 1.145, -0.012], neck: [0, 1.398, -0.03], head: [0, 1.482, -0.012],
    epaule: [0.15, 1.345, -0.02], bras: 0.268, avant: 0.24,
    hanche: [0.09, 0.872, 0], genou: [0.1, 0.473, 0.008], cheville: [0.104, 0.082, -0.018],
  },
};
export const ANGLE_BRAS = 45;   // degrés, dans la pose de repos

const D = Math.PI / 180, moins = (a, b) => a.map((v, i) => v - b[i]);
/** Tourne un vecteur autour de z (degrés). */
export const tourneZ = ([x, y, z], a) => [x * Math.cos(a * D) - y * Math.sin(a * D), x * Math.sin(a * D) + y * Math.cos(a * D), z];

/** Point du bras (repère du bras qui pend, épaule à l'origine) → repère du modèle. cote : 1 gauche, -1 droite. */
export function duBras(genre, p, cote = 1) {
  const e = MESURES[genre].epaule, q = tourneZ(p, ANGLE_BRAS);
  return [(q[0] + e[0]) * cote, q[1] + e[1], q[2] + e[2]];
}

/** Liste d'os au format de buildRig. */
export function squelette(genre) {
  const M = MESURES[genre], os = [], s = M.taille / 1.8;
  const o = (name, parent, pos, plus) => os.push({ name, ...(parent && { parent }), pos, ...plus });
  o('root', null, [0, 0, 0], { poids: false });
  o('hips', 'root', M.hips);
  o('spine', 'hips', moins(M.spine, M.hips));
  o('chest', 'spine', moins(M.chest, M.spine));
  o('neck', 'chest', moins(M.neck, M.chest));
  o('head', 'neck', moins(M.head, M.neck), { bout: [0, 0.2 * s, 0.01] });
  o('meches', 'head', [0, 0.05 * s, -0.09 * s], { poids: false });          // masse de cheveux dans le dos
  o('meches2', 'meches', [0, -0.16 * s, 0], { poids: false });
  for (const [c, k] of [['L', 1], ['R', -1]]) o(`tresse${c}`, 'head', [0.08 * s * k, 0.02 * s, -0.01], { poids: false });
  o('casqueBras', 'hips', [0.3, 0.12, 0.05], { poids: false });             // le casque, tenu sous le bras gauche
  for (const [c, k] of [['L', 1], ['R', -1]]) {
    const e = moins(M.epaule, M.chest); e[0] *= k;
    const rot = [0, 0, ANGLE_BRAS * D * k];
    o(`arm${c}`, 'chest', e, { rot });
    o(`epauliere${c}`, 'chest', e, { rot, poids: false });
    o(`fore${c}`, `arm${c}`, [0, -M.bras, 0]);
    o(`hand${c}`, `fore${c}`, [0, -M.avant, 0], { bout: [0, -0.08 * s, 0] });
    o(`doigts${c}`, `hand${c}`, [0, -0.09 * s, 0], { poids: false });
    o(`phalanges${c}`, `doigts${c}`, [-0.004 * k, -0.04 * s, 0], { poids: false });
    o(`pouce${c}`, `hand${c}`, [-0.006 * k, -0.03 * s, 0.026 * s], { poids: false });
    const H = [M.hanche[0] * k, M.hanche[1], M.hanche[2]], G = [M.genou[0] * k, M.genou[1], M.genou[2]], C = [M.cheville[0] * k, M.cheville[1], M.cheville[2]];
    o(`thigh${c}`, 'hips', moins(H, M.hips));
    o(`shin${c}`, `thigh${c}`, moins(G, H));
    o(`foot${c}`, `shin${c}`, moins(C, G), { bout: [0.01 * k, -0.045, 0.1] });
    o(`toe${c}`, `foot${c}`, [0.012 * k, -0.06, 0.125], { bout: [0, 0, 0.06] });
  }
  o('sword', 'handR', [0.022, -0.085 * s, 0.002], { poids: false });         // dans le poing droit
  o('shield', 'foreL', [0, -M.avant * 0.64, 0], { poids: false });           // dans l'axe de l'avant-bras gauche : le bouclier tourne autour du bras sans s'en éloigner
  // la cape : trois colonnes, quatre rangs qui pendent (mêmes noms que hero.js)
  for (let i = 0; i < 3; i++) for (let j = 1; j < 5; j++) o(`cape${i}${j}`, j === 1 ? 'chest' : `cape${i}${j - 1}`, j === 1 ? [(i - 1) * -0.13, 0.04, -0.14] : [0, -0.2 * s, 0], { poids: false });
  return os;
}
