// Ce qui est long à calculer et ne change jamais (lumière du sol, grains, horizon, formes des arbres et des accessoires, place des plantes) : gardé d'un voyage à l'autre.
// La carte graphique, elle, rend tout à chaque voyage : une texture ou une forme qu'on ressort d'ici y remonte toute seule.
// En tout, 8 Mo environ par région : un téléphone modeste n'en garde que deux sur les trois.
const tiroirs = new Map(), COMBIEN = (globalThis.navigator?.deviceMemory || 8) <= 3 ? 2 : 3;

/** Rend ce qui a déjà été fait sous ce nom, ou le fait. max : combien on en garde de ce genre ; le plus ancien laisse sa place. */
export function souvenir(genre, nom, fait, max = COMBIEN) {
  let t = tiroirs.get(genre);
  if (!t) tiroirs.set(genre, t = new Map());
  const v = t.has(nom) ? t.get(nom) : fait();
  t.delete(nom); t.set(nom, v);                          // le dernier servi passe en queue
  if (t.size > max) t.delete(t.keys().next().value);
  return v;
}
