// Attendre que la carte graphique ait fini de fabriquer ses programmes, sans jamais rester bloqué.
const PATIENCE = 15000;           // jamais plus longtemps que ça (ms)

/** Le téléphone fabrique-t-il les programmes sans arrêter la page ? Presque tous les Android, oui. */
export const enParallele = (renderer) => renderer.extensions.has('KHR_parallel_shader_compile');

const releves = new WeakSet();
/**
 * Relève la fiche (réglages, attributs) des programmes finis ; rend true quand ils le sont tous. three.js ne la demande sinon qu'au premier dessin :
 * chaque question attend alors que la carte graphique ait vidé toute sa file, et la page avec elle.
 */
function releve(renderer) {
  let tous = true;
  for (const p of [...renderer.info.programs]) {
    if (releves.has(p)) continue;
    if (p.isReady()) { p.getUniforms(); p.getAttributes(); releves.add(p); } else tous = false;
  }
  return tous;
}

/**
 * À la place de renderer.compileAsync : si le téléphone reprend l'image pendant l'attente, celui-là n'a jamais de réponse et n'en rend jamais.
 * Appeler renderer.compile() d'abord. Rend false si l'image est perdue.
 */
export async function programmesPrets(renderer) {
  const gl = renderer.getContext();
  if (enParallele(renderer)) {
    const t = performance.now();
    while (performance.now() - t < PATIENCE && !gl.isContextLost() && !releve(renderer)) await new Promise((f) => setTimeout(f, 12));
  }
  return !gl.isContextLost();
}
