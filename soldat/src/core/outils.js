// Petits outils partagés par les règles : distances, angles, événements.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Écart entre deux angles, dans [-π, π]. */
export const angleDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
/** Tourne vers un but, sans dépasser maxStep. */
export const turn = (yaw, goal, maxStep) => yaw + clamp(angleDiff(yaw, goal), -maxStep, maxStep);
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Raconte ce qui vient de se passer à l'affichage et aux quêtes. */
export const emit = (state, type, data) => { state.events.push({ type, ...data }); };
/** Tire un nombre entre a et b avec les dés du combat. */
export const entre = (state, [a, b]) => state.rng.range(a, b);
/** Typographie française : espaces insécables avant : ; ! ? % » et après « ou un nombre. Tous les textes des règles passent par là. */
export const fr = (t) => t.replace(/ ([:;!?%»×])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=(?:s|m|mètres|secondes|fois)(?![\p{L}]))/gu, '$1\u00a0');
