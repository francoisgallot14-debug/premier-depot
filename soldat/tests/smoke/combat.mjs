// Le combat aux vrais doigts, dans les deux sens de l'écran : les deux joysticks, la caméra (que le joueur seul dirige),
// deux doigts à la fois, prendre et changer de cible, chaque sort, l'écran qu'on tourne en plein combat, la qualité.
import assert from 'node:assert/strict';
import { MILIEU, partie } from './parties.mjs';

const ecart = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export default async function combat(o) {
  const { appuie, ev, attends, avance, jusque, jusquEcran, capture, dit, touche, pose, glisse, leve, W, H, page } = o;
  await o.range([partie({ niveau: 12, faites: MILIEU })]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu');
  // une clairière dégagée, un loup docile à dix mètres, les autres au loin
  await ev(() => {
    const s = __jeu.state, l = s.mobs.filter((m) => m.espece === 'loup');
    window.__loup = l[0].id;
    window.__place = (d, a = 0) => {
      const h = s.hero, w = s.mobs.find((m) => m.id === __loup);
      Object.assign(w, { x: h.x + Math.sin(h.yaw + a) * d, z: h.z + Math.cos(h.yaw + a) * d, homeX: h.x, homeZ: h.z, mode: 'idle', modeT: 60, hp: w.maxHp, threat: 0 });
      __jeu.cam.snap(s);
    };
    for (const m of s.mobs) if (m.id !== __loup) { m.x *= 3; m.z *= 3; m.homeX *= 3; m.homeZ *= 3; }
    Object.assign(s.hero, { x: 0, z: 20, yaw: 0, hp: s.hero.maxHp, targetId: null });
    __place(10);
  });
  let e = await avance(0.5);
  const gauche = await o.milieu('.manche.gauche'), droit = await o.milieu('.manche.droite');
  const avant = (a, b, yaw) => (b.x - a.x) * Math.sin(yaw) + (b.z - a.z) * Math.cos(yaw), cote = (a, b, yaw) => (b.x - a.x) * -Math.cos(yaw) + (b.z - a.z) * Math.sin(yaw);

  // ───── joystick gauche ─────
  await pose(1, ...gauche); await glisse(1, gauche[0], gauche[1] - 60);
  let d = e; e = await avance(0.5);
  assert.ok(avant(d, e, d.yaw) > 1.5, 'gauche en haut : il avance'); assert.ok(Math.abs(cote(d, e, d.yaw)) < 0.3);
  assert.ok(Math.abs(ecart(e.yaw, d.yaw)) < 0.02, 'marcher ne tourne pas le personnage');
  await glisse(1, gauche[0] + 60, gauche[1]); d = e; e = await avance(0.5);
  assert.ok(cote(d, e, d.yaw) > 1, 'gauche à droite : pas de côté'); assert.ok(Math.abs(ecart(e.yaw, d.yaw)) < 0.02);
  await glisse(1, gauche[0], gauche[1] + 60); d = e; e = await avance(0.5);
  assert.ok(avant(d, e, d.yaw) < -0.8, 'gauche en bas : il recule, sans se retourner');

  // ───── joystick droit, les deux à la fois ─────
  await glisse(1, gauche[0], gauche[1] - 60);
  await pose(2, ...droit); await glisse(2, droit[0] + 55, droit[1]);
  d = e; e = await avance(0.6);
  assert.ok(ecart(e.yaw, d.yaw) < -0.5, 'droit à droite : il tourne à droite'); assert.ok(Math.hypot(e.x - d.x, e.z - d.z) > 1.4, 'tout en marchant');
  await capture('deux-pouces');
  await glisse(2, droit[0], droit[1] - 55); d = e; e = await avance(0.4);
  assert.ok(Math.abs(e.haut - d.haut) > 0.05, 'droit en haut : le regard monte');
  await leve(2); await leve(1); e = await avance(0.3);
  assert.deepEqual([e.axes.x, e.axes.y], [0, 0], 'les manches reviennent au milieu');
  dit('deux joysticks : ok');

  // ───── la caméra n'obéit qu'au joueur ─────
  const vide = [W * 0.5, H * 0.4];
  await pose(3, ...vide); await glisse(3, vide[0] - Math.min(130, W * 0.3), vide[1], 6); await leve(3);
  e = await avance(0.3);
  assert.ok(e.dos > 0.4, 'un doigt dans l’image tourne la caméra seule'); const pris = e.cam;
  e = await avance(3);
  assert.ok(Math.abs(ecart(e.cam, pris)) < 0.03, 'à l’arrêt, elle reste où on l’a mise');
  const dist = await ev(() => __jeu.cam.dist);
  await pose(3, vide[0] - 30, vide[1]); await pose(4, vide[0] + 30, vide[1]);
  await glisse(3, vide[0] - 70, vide[1]); await glisse(4, vide[0] + 70, vide[1]); await leve(3); await leve(4);
  await avance(0.8);
  assert.ok(await ev(() => __jeu.cam.dist) < dist - 0.5, 'écarter deux doigts approche');
  await pose(1, ...gauche); await glisse(1, gauche[0], gauche[1] - 60); e = await avance(2.5); await leve(1);
  assert.ok(e.dos < 0.1, 'elle revient dans le dos quand il marche');
  dit('caméra libre, pincée, revenue en marchant : ok');

  // ───── la cible ─────
  await ev(() => __place(9)); await avance(0.4);
  const ecranDe = () => ev(() => { const w = __jeu.state.mobs.find((l) => l.id === __loup), v = __jeu.stage.camera.position.clone().set(w.x, __jeu.state.map.height(w.x, w.z) + 0.6, w.z).project(__jeu.stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; });
  const ou = await ecranDe();
  await touche(...ou); e = await avance(0.2);
  assert.equal(e.cible, await ev(() => __loup), `toucher un loup le cible (${await ev(() => JSON.stringify({ cam: [__jeu.cam.dist, __jeu.cam.pitch], ...__jeu.cam.reglages }))}, touché ${ou})`);
  await appuie('.lacher'); e = await avance(0.1);
  assert.equal(e.cible, null, 'la croix lâche la cible');

  // ───── les sorts, un par un ─────
  const sort = async (nom, attendu, secondes = 4) => {
    await o.videVus();
    await appuie(`.sort[data-sort="${nom}"]`);
    const t = await ev(([types, n]) => { for (let i = 0; i < n; i++) { __jeu.step(1 / 60, i % 6 === 5); if (__vus.some((x) => types.includes(x.type))) return true; } return false; }, [attendu, secondes * 60]);
    assert.ok(t, `${nom} : attendu ${attendu}, vu ${JSON.stringify(await ev(() => [...new Set(__vus.map((x) => x.type + (x.reason ? `:${x.reason}` : '')))]))}`);
  };
  const pret = () => ev(() => { const h = __jeu.state.hero; for (const k in h.cooldowns) h.cooldowns[k] = 0; h.gcd = 0; h.hp = h.maxHp; h.stunT = 0; });
  const cible = async (dist) => { await pret(); await ev((dist) => { __place(dist); __jeu.state.hero.targetId = __loup; }, dist); await avance(0.2); };
  const liste = await ev(() => [...document.querySelectorAll('.sort[data-sort]')].map((b) => b.dataset.sort));
  assert.equal(liste.length, 6, 'six sorts');
  await cible(12); await sort('charge', ['charge_start']); await avance(0.25); await capture('charge'); await jusque((s, v) => v.some((x) => x.type === 'hit'), 3, 'la charge touche');
  await cible(9); await sort('bolas', ['bolas_hit', 'entrave', 'effet', 'hit']); await avance(0.3); await capture('bolas');
  await cible(2.2); await sort('bouclier', ['shield_start']); await avance(0.4); e = await avance(0.1); assert.ok(e.bouclier > 0); await capture('bouclier');
  await cible(1.8); await sort('tourbillon', ['whirlwind_start', 'hit']); await avance(0.5); await capture('tourbillon'); await avance(3);
  for (const s of liste.filter((x) => !['charge', 'bolas', 'bouclier', 'tourbillon'].includes(x))) { await cible(1.8); await sort(s, ['hit', 'effet', 'saignement', 'marque', 'coup']); await avance(0.2); await capture(s); }
  dit(`les six sorts (${liste.join(', ')}) : ok`);

  // ───── tourner l'écran en plein combat ─────
  await cible(3); await page.setViewportSize({ width: H, height: W }); await attends(500); e = await avance(0.5);
  assert.ok(await ev(() => { const c = document.getElementById('c'); return Math.abs(c.clientWidth - innerWidth) < 2 && Math.abs(c.clientHeight - innerHeight) < 2 && document.documentElement.scrollWidth <= innerWidth; }), 'l’image remplit l’écran tourné');
  const hors = await ev(() => [...document.querySelectorAll('.sort[data-sort], .manche, .btn-menu')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((b) => b.className));
  assert.deepEqual(hors, [], 'tous les boutons restent dans l’écran');
  await capture('ecran-tourne');
  await page.setViewportSize({ width: W, height: H }); await attends(500); await avance(0.4);

  // ───── la qualité d'image ─────
  await ev(() => { __jeu.state.mobs.find((m) => m.id === __loup).x += 80; __jeu.state.hero.targetId = null; });
  await appuie('.btn-menu'); await attends(300); await appuie('.tiroir [data-id="pause"]'); await attends(300);
  for (const q of ['Économie', 'Belle', 'Auto']) { await appuie('.menu button', q); await attends(200); await avance(0.1); }
  await appuie('.menu .gros'); await attends(300); e = await avance(0.3);
  assert.equal(e.ecran, 'jeu');
  dit('écran tourné, qualité : ok');
}
