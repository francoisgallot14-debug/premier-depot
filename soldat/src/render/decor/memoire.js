// Ce qui est long à peindre et ne change jamais (lumière du sol, grains, horizon) : gardé d'un voyage à l'autre.
// La carte graphique, elle, rend tout à chaque voyage : une texture qu'on ressort d'ici y remonte toute seule.
const tiroirs = new Map();

/** Rend ce qui a déjà été fait sous ce nom, ou le fait. max : combien on en garde de ce genre ; le plus ancien laisse sa place. */
export function souvenir(genre, nom, fait, max = 2) {
  let t = tiroirs.get(genre);
  if (!t) tiroirs.set(genre, t = new Map());
  const v = t.has(nom) ? t.get(nom) : fait();
  t.delete(nom); t.set(nom, v);                          // le dernier servi passe en queue
  if (t.size > max) t.delete(t.keys().next().value);
  return v;
}
