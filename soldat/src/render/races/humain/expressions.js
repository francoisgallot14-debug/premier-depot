// Les expressions du visage : sourcils, paupières et coins de la bouche, par leurs os.
// sourcil [hauteur en mm, angle en degrés (positif : froncé)], paupiere : degrés de fermeture (40 : œil fermé),
// bouche [écart, hauteur] des coins en mm. Suffixe D ou G : un seul côté.
export const EXPRESSIONS = {
  calme: {},
  sourire: { sourcil: [1.6, -3], paupiere: 5, bouche: [2.6, 3.4] },
  effort: { sourcil: [-3.2, 12], paupiere: 9, bouche: [1.8, -1.2] },
  colere: { sourcil: [-3.8, 17], paupiere: 6, bouche: [-0.8, -2.6] },
  douleur: { sourcil: [1.2, -14], paupiere: 17, bouche: [2.4, -2.4] },
  surprise: { sourcil: [4.4, -5], paupiere: -7, bouche: [-2.4, 0.6] },
  ferme: { sourcil: [-0.6, 0], paupiere: 40, bouche: [0, 0] },
  // présentations
  decide: { sourcil: [-2.2, 9], paupiere: 5, bouche: [0, -0.8] },
  farouche: { sourcil: [-3.6, 15], paupiere: 6, bouche: [-0.5, -2.2] },
  malice: { sourcilD: [2.6, -4], sourcilG: [-1.6, 6], paupiere: 7, boucheG: [2.4, 3.6], boucheD: [0.6, 0.4] },
  sage: { sourcil: [0.6, -4], paupiere: 3, bouche: [1, 1.2] },
  inquiet: { sourcil: [2.6, -13], paupiere: -2, bouche: [-0.6, -1.8] },
};
/** Forme des yeux : [paupière en degrés, penchant de la paupière (positif : tombe vers la tempe), sourcil en mm]. */
const FORMES = { calmes: [0, 0, 0], ronds: [-4, 0, 0.6], amande: [2.5, -5, 0], tombants: [3.5, 7, 0], plisses: [5, -3, 0] };
const R = Math.PI / 180, NUL = [0, 0];

/** Pose l'expression (n'ajoute rien à la précédente). force : de 0 (calme) à 1. cligne : 0 (rien) à 1 (yeux fermés), en plus. */
export function exprime(rig, nom, force = 1, yeux = 'calmes', cligne = 0) {
  const e = EXPRESSIONS[nom] || EXPRESSIONS.calme, b = rig.bones, r = rig.rest, f = FORMES[yeux] || FORMES.calmes;
  for (let i = 0; i < 2; i++) {
    const c = i ? 'L' : 'R', k = i ? 1 : -1, so = (i ? e.sourcilG : e.sourcilD) || e.sourcil || NUL, bo = (i ? e.boucheG : e.boucheD) || e.bouche || NUL, pa = f[0] + (e.paupiere || 0) * force;
    const S = b[`brow${c}`], P = b[`lid${c}`], B = b[`mouth${c}`];
    S.position.copy(r[`brow${c}`].pos); S.position.y += (so[0] * force + f[2]) / 1000; S.rotation.set(0, 0, k * so[1] * force * R);
    P.rotation.set((pa + (40 - pa) * cligne) * R, 0, -k * f[1] * (1 - cligne) * R);
    B.position.copy(r[`mouth${c}`].pos); B.position.x += (k * bo[0] * force) / 1000; B.position.y += (bo[1] * force) / 1000;
  }
}
