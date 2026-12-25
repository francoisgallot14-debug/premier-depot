// Prépare la carte graphique : une image cachée avec TOUS les objets et effets, pour que rien ne bloque en plein jeu.
export async function chauffe({ renderer, scene, camera, render }) {
  if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);  // sans bloquer la page
  else renderer.compile(scene, camera);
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
  render();
  renderer.setScissorTest(false);
  for (let i = 0; i < avant.length; i += 5) {
    const o = avant[i], g = o.geometry;
    o.visible = avant[i + 1]; o.frustumCulled = avant[i + 4];
    if (o.isInstancedMesh) o.count = avant[i + 2];
    if (g?.isInstancedBufferGeometry) g.instanceCount = avant[i + 3];
  }
  garde(renderer);
}

const gardes = new WeakSet();
/**
 * Les programmes de la carte graphique servent d'une région à l'autre : on les retient, sinon chaque voyage les refabrique, à l'identique.
 * Sauf ceux des matières écrites en entier à la main (leur clé commence par un nombre) : three.js leur donne un nouveau numéro à chaque fois.
 */
function garde(renderer) {
  for (const p of renderer.info.programs) if (!gardes.has(p) && !/^\d/.test(p.cacheKey)) { gardes.add(p); p.usedTimes++; }
}
