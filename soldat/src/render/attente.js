// Attendre que la carte graphique ait fini de fabriquer ses programmes, sans jamais rester bloqué.
const PATIENCE = 15000;           // jamais plus longtemps que ça (ms)

/** Le téléphone fabrique-t-il les programmes sans arrêter la page ? Presque tous les Android, oui. */
export const enParallele = (renderer) => renderer.extensions.has('KHR_parallel_shader_compile');

/**
 * À la place de renderer.compileAsync : si le téléphone reprend l'image pendant l'attente, celui-là n'a jamais de réponse et n'en rend jamais.
 * Appeler renderer.compile() d'abord. Rend false si l'image est perdue.
 */
export async function programmesPrets(renderer) {
  const gl = renderer.getContext();
  if (enParallele(renderer)) {
    const t = performance.now();
    while (performance.now() - t < PATIENCE && !gl.isContextLost() && renderer.info.programs.some((p) => !p.isReady())) await new Promise((f) => setTimeout(f, 12));
  }
  return !gl.isContextLost();
}
