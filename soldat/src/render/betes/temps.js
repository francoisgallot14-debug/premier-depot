// Le moment des coups : ce que core/techniques.js fait dans le temps, vu depuis l'image.

/** Un bond quitte le sol 0,55 s avant de retomber, sauf si la technique dit autre chose (envol). */
export const VOL = 0.55;
export const envolDe = (def) => (def.bondit ? def.envol || VOL : 0);

const r = { avant: false, reste: 0, long: 1, coups: 0 };
/**
 * Où en est une technique ? → { avant : un coup est encore à venir, reste : dans combien de secondes, long : durée de la préparation, coups : combien sont déjà partis }
 * (toujours le même objet : à lire tout de suite)
 */
export function prochainCoup(q) {
  const d = q.def, n = d.fois || 1, pause = d.pause || 0;
  let k = 0; while (k < n && k * pause + d.delai <= q.t) k++;
  r.coups = k; r.avant = k < n; r.reste = r.avant ? k * pause + d.delai - q.t : 0; r.long = k ? Math.min(d.delai, pause) : d.delai;
  return r;
}
