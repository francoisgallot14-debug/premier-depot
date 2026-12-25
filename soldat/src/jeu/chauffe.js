// Prépare la carte graphique : une image cachée avec TOUS les objets et effets, pour que rien ne bloque en plein jeu.
//   await compile(stage)            fabrique les programmes ; en parallèle quand le téléphone sait le faire, sans bloquer la page
//   await chauffe(stage, { deux })  la même chose, puis une image cachée. deux : prépare aussi l'autre qualité, pour en changer sans arrêt (derrière, si le téléphone sait le faire)
import { enParallele, programmesPrets } from '../render/attente.js';

/** Fait f avec ou sans les ombres portées (belle qualité, économie), puis remet tout comme c'était. */
function avecOmbres({ renderer, sun }, oui, f) {
  const avant = [renderer.shadowMap.enabled, sun.castShadow];
  renderer.shadowMap.enabled = sun.castShadow = oui;
  try { return f(); } finally { [renderer.shadowMap.enabled, sun.castShadow] = avant; }
}

/** Rend false si le téléphone a repris l'image entre-temps. */
export async function compile(stage, ombres = stage.renderer.shadowMap.enabled) {
  return demande(stage, [ombres]);
}
/** Demande tous les programmes d'un coup, puis attend : le téléphone les fabrique côte à côte. */
async function demande(stage, qualites) {
  const { renderer, scene, camera } = stage;
  if (renderer.getContext().isContextLost()) return false;
  for (const o of qualites) avecOmbres(stage, o, () => renderer.compile(scene, camera));
  return programmesPrets(renderer);
}

export async function chauffe(stage, { deux = false } = {}) {
  const { renderer, scene, camera } = stage, ombres = renderer.shadowMap.enabled;
  if (deux && enParallele(renderer)) {
    await chauffe(stage);
    if (renderer.getContext().isContextLost()) return;
    // l'autre qualité seulement ensuite, et sans l'attendre : elle se termine derrière, pendant qu'on joue. Demandée avant, elle ferait la queue
    // devant les programmes d'ombre, que three.js ne réclame qu'au premier dessin. Celle en cours repasse en dernier : c'est elle qui reste prête.
    for (const o of [!ombres, ombres]) avecOmbres(stage, o, () => renderer.compile(scene, camera));
    garde(stage);
    return;
  }
  const qualites = deux ? [!ombres, ombres] : [ombres];
  if (!await demande(stage, qualites)) return;
  for (const o of qualites) avecOmbres(stage, o, () => imageCachee(stage));
  garde(stage);
}

function imageCachee({ renderer, scene, render }) {
  const avant = [];
  scene.traverse((o) => {
    const g = o.geometry;
    avant.push(o, o.visible, o.count, g?.isInstancedBufferGeometry ? g.instanceCount : 0, o.frustumCulled);
    o.visible = true; o.frustumCulled = false;
    if (o.isInstancedMesh && !o.count) o.count = 1;
    if (g?.isInstancedBufferGeometry && !g.instanceCount) g.instanceCount = 1;
  });
  // quelques pixels suffisent : ce qui compte, c'est que chaque matière et chaque forme passe une fois par la carte graphique
  renderer.setScissor(0, 0, 8, 8); renderer.setScissorTest(true);
  try { render(); } finally {
    renderer.setScissorTest(false);
    for (let i = 0; i < avant.length; i += 5) {
      const o = avant[i], g = o.geometry;
      o.visible = avant[i + 1]; o.frustumCulled = avant[i + 4];
      if (o.isInstancedMesh) o.count = avant[i + 2];
      if (g?.isInstancedBufferGeometry) g.instanceCount = avant[i + 3];
    }
  }
}

const gardes = new WeakSet(), temoins = new Map();
let fiches = null;                // celles de three.js ; il en prend de neuves quand le téléphone rend une image perdue
/**
 * Les programmes de la carte graphique servent d'une région à l'autre : on les retient, sinon chaque voyage les refabrique, à l'identique.
 * Ceux des matières écrites en entier à la main (leur clé commence par un nombre) : three.js oublie leur texte avec la dernière matière
 * qui s'en sert, puis le renumérote. Un « témoin », copie sans images qui ne se dessine jamais, garde ce numéro. À faire dans chaque qualité.
 */
function garde(stage) {
  const { renderer, scene, camera } = stage, neufs = [];
  if (fiches !== renderer.properties) { fiches = renderer.properties; temoins.clear(); }
  for (const p of renderer.info.programs) if (!gardes.has(p) && !/^\d/.test(p.cacheKey)) { gardes.add(p); p.usedTimes++; }
  scene.traverse((o) => {
    const m = o.material;
    if (!m?.isShaderMaterial || temoins.size > 80) return;
    const nom = `${o.type}${o.isInstancedMesh ? 'i' : ''} ${m.side} ${m.blending} ${m.transparent} ${JSON.stringify(m.defines)} ${m.vertexShader}${m.fragmentShader}`;
    if (temoins.has(nom)) return;
    const { uniforms, onBeforeCompile } = m;
    m.uniforms = {};                                         // ni ses images, ni ses réglages : le témoin ne pèse rien
    let copie;
    try { copie = m.clone(); } catch { return; } finally { m.uniforms = uniforms; }
    copie.uniforms = {}; copie.onBeforeCompile = onBeforeCompile; copie.customProgramCacheKey = m.customProgramCacheKey;
    temoins.set(nom, copie);                                 // la matière seule : garder l'objet retiendrait toute sa région en mémoire
    neufs.push(Object.create(o, { material: { value: copie } }));
  });
  if (neufs.length) for (const oui of [true, false]) avecOmbres(stage, oui, () => renderer.compile({ traverse: (f) => neufs.forEach(f), traverseVisible() {} }, camera, scene));
  for (const { material } of neufs) delete material.onBeforeCompile;      // elle a servi, et peut tenir à sa région
}
