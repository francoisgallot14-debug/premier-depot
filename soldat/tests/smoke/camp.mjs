// Le camp qui grandit (docs/CAMP.md), joué par la page : la première minute en suivant les braises, la forêt qui s'ouvre, les peaux, la palissade,
// les grades donnés par Brune, une lanterne plantée et quelqu'un à côté, la tour, les remparts en pierre et leurs couleurs, la carte voilée puis levée.
// Entre deux moments, l'histoire est avancée à la main ; ce qui se prend, se bâtit, se rend et se choisit passe par les boutons.
import assert from 'node:assert/strict';
import { GRADES, ZONES } from '../../src/core/index.js';

/** Ce que la page a le droit de coûter : au départ, puis au pire, camp entier (docs/CAMP.md). */
const APPELS = 120, TRIANGLES_DEPART = 220000, TRIANGLES = 255000;
/** Ce qui est à l'écran en jeu et ne doit jamais se marcher dessus (les grandes annonces, elles, passent par-dessus tout un instant, sans prendre le doigt). */
const PIECES = '.cadre.soldat, .boussole, .btn-menu, .btn-sac, .btn-carte, .suivi-quete.la, .attaque, .action.la, .manger.la, .sort[data-sort], .manche, .aide.visible, .echange, .annonce.la:not(.grande)';

export default async function camp(o) {
  const { appuie, voit, texte, ev, attends, avance, jusque, jusquEcran, capture, dit, devant, converse, debout } = o;
  const releves = [];
  /** Une image de plus, et ce qu'elle a coûté. */
  const mesure = async (nom, plafond = TRIANGLES) => {
    const [a, t] = await ev(() => { __jeu.step(1 / 60, true); const r = __jeu.stage.renderer.info.render; return [r.calls, r.triangles]; });
    releves.push([nom, a, t]);
    assert.ok(a <= APPELS && t <= plafond, `${nom} : ${a} appels, ${t} triangles`);
  };
  /** Tout ce qui se touche est assez grand, dans l'écran, pas couvert, et rien n'en recouvre un autre. */
  const net = async (nom) => {
    const fautes = await ev((pieces) => {
      const out = [], vu = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('[inert]'); };
      const nomme = (e) => `${e.className.baseVal ?? e.className}${e.dataset.sort ? `:${e.dataset.sort}` : ''}`;
      for (const b of document.querySelectorAll('#ui button, #ecrans button')) {
        if (!vu(b) || getComputedStyle(b).pointerEvents === 'none') continue;
        const r = b.getBoundingClientRect(), defile = b.closest('.defile, .menu, .journal-liste, .parole-corps, .carte-legende');
        if (r.width < 43.5 || r.height < 43.5) out.push(`petit : ${nomme(b)} ${Math.round(r.width)}×${Math.round(r.height)}`);
        if (r.left < -0.5 || r.right > innerWidth + 0.5 || (!defile && (r.top < -0.5 || r.bottom > innerHeight + 0.5))) out.push(`dehors : ${nomme(b)}`);
        const x = r.left + r.width / 2, y = r.top + r.height / 2, d = document.elementFromPoint(x, y);
        if (!defile && d && !b.contains(d) && !d.contains(b)) out.push(`couvert : ${nomme(b)} par ${nomme(d)}`);
      }
      if (__jeu.ui.screen === 'jeu') {
        const l = [...document.querySelectorAll(pieces)].filter(vu);
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
          if (l[i].contains(l[j]) || l[j].contains(l[i])) continue;
          const a = l[i].getBoundingClientRect(), b = l[j].getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (w > 2 && h > 2) out.push(`${nomme(l[i])} sur ${nomme(l[j])} (${Math.round(w)}×${Math.round(h)})`);
        }
      }
      if (document.documentElement.scrollWidth > innerWidth) out.push('la page déborde');
      return out;
    }, PIECES);
    assert.deepEqual(fautes, [], nom);
  };
  /** Laisse vivre l'image pendant s secondes, à cinq images par seconde : ce qui se bâtit n'avance que si l'on dessine. */
  const vit = (s) => ev((n) => { for (let i = 0; i < n; i++) __jeu.step(0.2, true); }, Math.ceil(s * 5));
  /** Les annonces qui restent ne passeront pas : les attendre toutes prendrait des minutes. */
  const calme = async () => { await vit(0.5); await ev(() => __jeu.ui.annonces.vide()); await attends(500); await avance(0.1); };
  const photo = async (nom, plafond) => { await mesure(nom, plafond); await net(nom); await capture(nom); };

  // ───── une vraie partie neuve ─────
  await o.ouvre(); await avance(1); await attends(400);
  await appuie('.pe-titre .p-gros', 'Commencer', { x: -45 }); await attends(500); await avance(0.5);
  await appuie('.pe-creation .p-gros', 'Continuer'); await attends(400);
  await appuie('.pe-creation input'); await o.page.keyboard.type('Aubert'); await o.page.keyboard.press('Enter'); await attends(300); await avance(0.3);
  await appuie('.pe-creation .p-gros', 'Rejoindre');
  await o.page.waitForFunction(() => __jeu.ui.screen === 'fin', null, { timeout: 8000 }); await attends(4500);
  await appuie('.fin .gros'); await jusquEcran('jeu'); await avance(0.6); await attends(500);

  // ───── la première minute : rien à combattre, la Blême autour, un feu froid, et des braises qui montrent où aller ─────
  const feu = () => ev(() => { const f = __jeu.monde.decor.feux.filter((l) => l.genre === 'feu').sort((a, b) => Math.hypot(a.x + 5, a.z - 4.6) - Math.hypot(b.x + 5, b.z - 4.6))[0]; return f.force; });
  const braises = () => ev(() => { const m = __jeu.stage.scene.getObjectByName('braises'); return m.visible ? m.geometry.instanceCount : 0; });
  const bati = () => ev(() => __jeu.state.map.evolutions.slice());
  /** Ce que l'image montre de ce que l'histoire a bâti ; et ce qu'en savent les règles, qui n'attendent pas (jeu/regie.js). */
  const montre = (type) => ev((type) => __jeu.monde.regie.carte.constructions.filter((c) => c.type === type).length, type);
  const regles = (type) => ev((type) => __jeu.state.map.constructions.filter((c) => c.type === type).length, type);
  /** Le camp rattrape son retard : on va voir ce qui attend, et tout se bâtit. */
  const toutBati = async () => {
    for (let i = 0; i < 60; i++) {
      const [l, occupe] = await ev(() => [__jeu.monde.regie.restes.filter(Array.isArray), __jeu.monde.decor.occupe]);      // la Blême, elle, attend qu'on aille vers elle
      if (!occupe) { if (!l.length) return; const [, x, z] = l[0][0].split(' ').map(Number); await regarde(x, z, 6); }
      await vit(0.8);
    }
    assert.fail(`on est allé voir partout, et le camp attend encore : ${JSON.stringify(await ev(() => __jeu.monde.regie.restes))}`);
  };
  /** Se tient devant la Blême, et la regarde : elle ne recule que sous nos yeux. */
  const versLaBleme = async () => { await ev(() => { const s = __jeu.state, h = s.hero, b = __jeu.monde.regie.carte.brume; let m = null; for (let a = 0; a < 6.28; a += 0.1) for (let r = 4; r < 60; r += 1) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (b.dist(x, z) > -9) { if (s.map.brume.dist(x, z) < -9 && (!m || r < m.r)) m = { r, x, z, a }; break; } } Object.assign(h, { x: m.x, z: m.z, yaw: m.a, vx: 0, vz: 0 }); __jeu.cam.snap(s); }); };
  const ouverts = () => ev(() => __jeu.state.camp.ouverts.slice()), grade = () => ev(() => __jeu.state.camp.grade);
  assert.deepEqual(await ev(() => { const s = __jeu.state; return [s.mobs.length, s.pnj.map((p) => p.id).sort(), !!s.map.brume, s.map.constructions.length]; }), [0, ['brune', 'tancrede'], true, 0], 'le tout début');
  assert.deepEqual([await ouverts(), await feu(), await grade()], [['clairiere'], 0, 0]);
  assert.ok(await braises() >= 3, 'les braises montrent le chemin');
  assert.match(await texte('.suivi-quete.la'), /Un petit feu.*Tancrède/s);
  await photo('depart', TRIANGLES_DEPART);
  const [mx, my] = await o.milieu('.manche.gauche');
  /** Marche au joystick là où mènent les braises, sans se tourner, jusqu'à ce que le bouton propose ce mot. */
  const suis = async (mot, max = 25) => {
    let vues = 0;
    await o.pose(1, mx, my);
    for (let t = 0; t < max; t += 0.2) {
      const d = await ev(() => {
        const s = __jeu.state, h = s.hero, g = s.guide, i = g?.n ? Math.min(1, g.n - 1) : -1, c = i < 0 ? g?.cap : { x: g.x[i], z: g.z[i] };
        if (!c) return null;
        const dx = c.x - h.x, dz = c.z - h.z, l = Math.hypot(dx, dz) || 1;
        return [(dz * Math.sin(h.yaw) - dx * Math.cos(h.yaw)) / l, (dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw)) / l, i >= 0];
      });
      assert.ok(d, `rien ne dit où aller (${mot})`);
      if (d[2]) vues++;
      await o.glisse(1, mx + d[0] * 60, my - d[1] * 60, 1); await avance(0.2);
      if (await voit('.action.la', mot)) { await o.leve(1); await avance(0.3); return vues; }
    }
    assert.fail(`les braises ne mènent pas à « ${mot} » — ${JSON.stringify(await ev(() => __lis()))}`);
  };
  assert.ok(await suis('Parler') > 3, 'elles mènent à Tancrède');
  await appuie('.action', 'Parler'); await attends(500); await avance(0.6);
  assert.equal(await braises(), 0, 'pas de braises pendant qu’on parle');
  await converse('J’accepte');
  for (let i = 0; i < 4; i++) { await suis('Ramasser'); if (i === 1) { await attends(300); await photo('braises', TRIANGLES_DEPART); } await appuie('.action', 'Ramasser'); await avance(0.4); }
  assert.ok(await o.compte('quete_prete') > 0, 'quatre bûches');
  assert.deepEqual([await ev(() => __jeu.state.mobs.length), await o.compte('hit')], [0, 0], 'toujours rien à combattre');
  await suis('Parler'); await appuie('.action', 'Parler'); await attends(500); await avance(0.4); await converse('Plus tard', 'Au revoir');
  await vit(5); assert.equal(await feu(), 1, 'le feu a pris, même si l’on n’avait pas les yeux dessus'); assert.deepEqual(await bati(), ['feu', 'banniere']);
  const [rx, ry] = await o.milieu('.manche.droite'); await o.pose(2, rx, ry); await o.glisse(2, rx + 55, ry); await avance(1.2); await o.leve(2);
  // la Blême arrête, et dit pourquoi
  await o.videVus(); await devant({ x: 0, z: -21, yaw: Math.PI }, 0.1);
  await ev(() => { __jeu.state.hero.yaw = Math.PI; __jeu.cam.snap(__jeu.state); });
  await o.pose(1, mx, my); await o.glisse(1, mx, my - 60); await avance(3); await attends(250); await capture('bleme'); await o.leve(1);
  assert.equal(await o.compte('brume'), 1, 'elle dit pourquoi, une fois');
  assert.ok(await ev(() => { const s = __jeu.state; return s.map.brume.dist(s.hero.x, s.hero.z) < 0; }), 'on n’y entre pas');
  dit('première minute, au joystick derrière les braises : ok');

  // ───── les écrans et l'histoire ─────
  const qui = (id) => ev((id) => { const p = __jeu.state.pnj.find((q) => q.id === id); return p && { x: p.x, z: p.z, yaw: p.yaw }; }, id);
  const parle = async (id) => { const p = await qui(id); assert.ok(p, `${id} est là`); await avance(0.2); await devant(p, 1.9); await attends(300); await appuie('.action', 'Parler'); await attends(500); await avance(0.8); await attends(200); };
  /** L'histoire avance sans nous : ces quêtes sont faites. */
  const passe = async (...ids) => { await ev((ids) => { const q = __jeu.state.quetes; for (const id of ids) { delete q.encours[id]; if (!q.faites.includes(id)) q.faites.push(id); } __jeu.state.monde.change = true; }, ids); await avance(0.5); };
  /** Une quête en cours en est là. */
  const enEst = async (id, compte, vus) => { await ev(([id, compte, vus]) => { const e = __jeu.state.quetes.encours[id]; e.compte = compte; if (vus) e.vus = vus; __jeu.state.monde.change = true; }, [id, compte, vus]); await avance(0.5); };
  /** Reçoit un grade : ses répliques, le brevet, « Merci ». */
  const recoit = async (rang, nom) => {
    if (await voit('.choix-quete.prete')) { await appuie('.choix-quete.prete'); await attends(300); }
    for (let i = 0; i < 14 && !(await o.cherche('.dialogue .brevet')); i++) {
      if (await voit('.dialogue .lot') && !(await voit('.dialogue .lot.choisi'))) { await appuie('.dialogue .lot'); await attends(150); }
      await appuie('.dialogue .papier-btn', await voit('.dialogue .papier-btn', 'Prendre') ? 'Prendre' : 'Continuer'); await attends(280); await avance(0.1);
    }
    const g = GRADES[rang];
    assert.equal(await grade(), rang - 1, 'rien n’est donné avant le merci');
    const mot = (await texte('.dialogue .brevet')).replace(/\s/g, ' ');
    for (const t of [g.nom, g.charge, g.avantage]) assert.ok(mot.includes(t.replace(/\s/g, ' ')), `${t} — ${mot}`);
    await attends(600); await photo(nom);
    await appuie('.dialogue .papier-btn', 'Merci'); await attends(300);
    assert.equal(await grade(), rang);
    await converse('Plus tard', 'Au revoir');
  };
  /** Va prendre cette quête. */
  const prends = async (pnj, titre) => { await parle(pnj); if (await voit('.choix-quete', titre)) { await appuie('.choix-quete', titre); await attends(300); } await converse('J’accepte', 'Au revoir'); assert.ok(await ev((t) => __jeu.state.monde.suivi.some((q) => q.titre === t), titre), titre); };
  const rends = async (pnj) => { await parle(pnj); if (await voit('.choix-quete.prete')) { await appuie('.choix-quete.prete'); await attends(300); } await converse('Plus tard', 'Au revoir'); };
  const ouvre = async (id) => { if (id === 'carte' || id === 'sac') await appuie(`.btn-${id}`); else { await appuie('.btn-menu'); await attends(300); await appuie(`.tiroir [data-id="${id}"]`); } await attends(600); };
  const ferme = async () => { await appuie('.carnet-fermer'); await attends(300); await avance(0.2); };
  /** L'annonce qui passe en ce moment contient-elle ce mot, avant max secondes ? */
  const annonce = async (mot, max = 16) => { for (let t = 0; t < max; t += 0.25) { if (await o.cherche('.annonce.la', mot)) return; await avance(0.25); await attends(120); } assert.fail(`annonce attendue : ${mot}`); };

  // la carte : presque tout est sous la Blême
  await ouvre('carte'); await attends(400);
  assert.match(await texte('.carte-compte'), /La Blême cache le reste/);
  await net('carte voilée'); await capture('carte-voilee'); await ferme();

  // ───── les peaux ─────
  await prends('brune', 'Des loups, forcément');
  assert.deepEqual(await ouverts(), ['clairiere', 'sous_bois'], 'les règles, elles, n’attendent pas');
  await versLaBleme(); await avance(1.2); await attends(200); await capture('bleme-recule');
  assert.equal(await ev(() => __jeu.state.mobs.filter((m) => m.espece === 'loup').length), 3);
  await annonce('sous-bois');
  await enEst('f2', [3]); await rends('brune');
  assert.ok((await bati()).includes('peaux'), 'les peaux sont là'); assert.equal(await regles('tas_peaux'), 1);
  await regarde(-4.6, -5.8, 5.2); await vit(1.6); assert.equal(await montre('tas_peaux'), 1); await annonce('Brune'); await photo('peaux');
  dit('le sous-bois s’ouvre, les peaux à côté de Brune : ok');

  // ───── la palissade, puis le premier grade ─────
  await passe('f3'); await prends('brune', 'Une palissade');
  await enEst('g1', [1, 1, 5, 4], ['pieu_1', 'pieu_2', 'pieu_3', 'pieu_4']); await vit(4);
  const lieu = (id) => ZONES.foret.points.find((p) => p.id === id);
  /** Va à ce chantier, le dos au camp ou presque, et fait ce que dit le bouton. */
  const batis = async (id, mot) => { const p = lieu(id); await devant({ ...p, yaw: Math.atan2(-p.x, -p.z) }, 1.7); await attends(300); await appuie('.action', mot); await avance(0.4); };
  await batis('pieu_5', 'Planter'); await vit(2);
  assert.equal(await regles('palissade'), 20); assert.ok(await montre('palissade') >= 2, 'le pan qu’on vient de planter est debout'); await toutBati();
  assert.equal(await montre('palissade'), 20, 'la palissade est debout'); assert.equal(await montre('piquet'), 0);
  await parle('brune'); await recoit(1, 'brevet-garde');
  await avance(1); assert.ok((await bati()).includes('tableau'), 'le tableau est à nous');
  await calme(); await vueDuCamp(9, 9); await vit(1); await photo('palissade');
  dit('la palissade plantée, Garde : ok');

  // ───── Vigie : une lanterne à un relais ─────
  await passe('f4', 'g2'); await parle('brune'); await recoit(2, 'brevet-vigie');
  const relais = ZONES.foret.relais.find((r) => r.id === 'relais_coupes');
  const auRelais = async (mot) => { await devant({ x: relais.x, z: relais.z, yaw: Math.atan2(-relais.x, -relais.z) }, 1.9); await attends(300); await appuie('.action', mot); await avance(0.1); await attends(500); };
  await calme(); await vit(1.5);
  await auRelais('Planter');
  assert.equal(await ev(() => __jeu.ui.screen), 'relais'); await net('relais'); await capture('relais');
  await appuie('.relais .choix-quete', 'Planter une lanterne'); await attends(300); await vit(2.6); await calme();
  assert.deepEqual(await ev(() => __jeu.state.camp.relais), { relais_coupes: 'lanterne' });
  await attends(300); await photo('lanterne');
  dit('Vigie, une lanterne plantée : ok');

  // ───── Chef de ronde : quelqu'un y veille ─────
  await passe('g3'); await avance(3); await parle('brune'); await recoit(3, 'brevet-ronde');
  await calme(); await vit(1.5); await auRelais('Changer');
  await net('relais allumé'); await capture('relais-poster');
  await appuie('.relais .choix-quete', 'Poster Odon'); await attends(300); await vit(2.5); await calme();
  assert.deepEqual(await ev(() => __jeu.state.camp.relais), { relais_coupes: 'odon' });
  const od = await qui('odon'); assert.ok(Math.hypot(od.x - relais.x, od.z - relais.z) < 2, 'Odon est à son poste');
  await attends(300); await photo('odon-veille');
  await ouvre('carte'); await attends(400); await net('carte, camp'); await capture('carte-relais'); await ferme();
  dit('Chef de ronde, Odon à son relais : ok');

  // ───── la tour, puis Bras droit : pierre et bleu ─────
  const col = await qui('colin'); assert.ok(col, 'Colin est au camp');
  await prends('colin', 'Voir plus loin');
  await enEst('g4', [4, 1, 0]); await batis('chantier_tour', 'Bâtir'); await converse('Fermer');
  for (let t = 0; t < 5 && !(await montre('tour_guet')); t += 0.5) await vit(0.5);      // un chantier commencé finit d'abord
  assert.equal(await montre('tour_guet'), 1, `la tour monte sous nos yeux : ${JSON.stringify(await ev(() => [__jeu.ui.screen, __jeu.monde.decor.occupe, __jeu.monde.regie.restes]))}`); await vit(2);
  await calme(); await vueDuCamp(1.6, -15.8); await photo('tour');
  await parle('brune'); await recoit(4, 'brevet-bras-droit');
  await calme(); await ouvre('journal'); await appuie('.journal .bascule button', 'Le Guet'); await attends(500);
  const choisi = () => ev(() => [...document.querySelectorAll('.guet-choix [aria-checked="true"]')].map((b) => b.getAttribute('aria-label')));
  assert.deepEqual(await choisi(), ['Or', 'En chêne']);
  await deroule('.couleurs'); await appuie('.guet-choix .couleurs button', 'Bleu'); await attends(250);
  await deroule('.remparts'); await appuie('.guet-choix .remparts button', 'En pierre'); await attends(250);
  assert.deepEqual(await choisi(), ['Bleu', 'En pierre']);
  await net('le Guet'); await capture('guet-choix'); await ferme(); await avance(1);
  assert.deepEqual(await ev(() => [__jeu.state.camp.couleur, __jeu.state.camp.rempart]), ['bleu', 'pierre']);
  dit('la tour, Bras droit, bleu et pierre : ok');

  // ───── les grands remparts ─────
  await passe('f5'); await avance(3); await prends('brune', 'On déborde');
  await enEst('g5', [4, 4], ['mur_1', 'mur_2', 'mur_3', 'mur_4']); await vit(5);
  await batis('mur_5', 'Bâtir'); await converse('Fermer'); await vit(2.5);
  await toutBati();
  assert.deepEqual([await montre('rempart_pierre'), await montre('rempart')], [29, 0], 'en pierre, comme on l’a choisi'); assert.equal(await montre('palissade'), 0);
  await rends('brune'); await vit(3);
  assert.equal(await ev(() => __jeu.state.map.refuge.r), 18.6);
  await calme(); await vueDuCamp(17, 2); await photo('remparts');
  dit('les remparts de pierre, le camp doublé : ok');

  // ───── la Blême levée, Émissaire ─────
  await o.videVus(); await passe('f8', 'f9'); await jusque((s, vus) => vus.some((e) => e.type === 'brume_levee'), 12, 'la Blême se lève'); await vit(1.5); await attends(200); await capture('bleme-levee');
  assert.equal(await o.compte('brume_levee'), 1); assert.equal(await ev(() => __jeu.state.map.brume), null);
  await vit(2); await parle('brune'); await recoit(5, 'brevet-emissaire');
  await calme();
  await ouvre('carte'); await attends(400);
  assert.doesNotMatch(await texte('.carte-compte'), /Blême/); await net('carte levée'); await capture('carte-levee'); await ferme();
  // le camp entier, de partout : le pire de ce que le téléphone aura à dessiner. Ce qui attendait d'être vu se bâtit d'abord
  await toutBati();
  let pire = [0, 0];
  for (const [x, z] of [[0, 2], [0, 17], [14, -9]]) for (let k = 0; k < 8; k++) {
    const [a, t] = await ev(([x, z, k]) => { const s = __jeu.state, h = s.hero; Object.assign(h, { x, z, yaw: k * Math.PI / 4, vx: 0, vz: 0 }); __jeu.cam.snap(s); for (let i = 0; i < 6; i++) __jeu.step(1 / 60, i === 5); const r = __jeu.stage.renderer.info.render; return [r.calls, r.triangles]; }, [x, z, k]);
    pire = [Math.max(pire[0], a), Math.max(pire[1], t)];
  }
  releves.push(['camp entier, au pire', ...pire]);
  assert.ok(pire[0] <= APPELS && pire[1] <= TRIANGLES, `camp entier : ${pire}`);
  await vueDuCamp(); await photo('camp-entier');
  dit('la Blême levée, Émissaire, le camp entier : ok');

  // ───── le chemin de braises, éteint ─────
  await attends(200); assert.ok(await braises() >= 3, 'elles mènent à la suite');
  await ouvre('pause'); await appuie('.menu .braises button', 'Non'); await attends(200); await net('pause'); await capture('pause');
  await appuie('.menu .gros'); await attends(300); await avance(1.2);
  assert.equal(await braises(), 0, 'plus une braise');
  await avance(1.5); const garde = await ev(() => ({ ...__jeu.state.camp, ouverts: __jeu.state.camp.ouverts.length }));
  await o.recharge(); await avance(0.4); await attends(500); assert.match(await texte('.pe-titre'), /Émissaire/); await capture('titre');
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(1.5);
  assert.equal(await braises(), 0, 'le téléphone s’en souvient');
  assert.deepEqual(await ev(() => ({ ...__jeu.state.camp, ouverts: __jeu.state.camp.ouverts.length })), garde, 'le camp revient tel quel');
  assert.equal(await montre('rempart_pierre'), 29); assert.equal(await ev(() => __jeu.monde.regie.attend), false, 'on ouvre la partie : tout est déjà là');
  await photo('rouvert');
  dit(`braises éteintes, partie rouverte : ok · ${releves.map(([n, a, t]) => `${n} ${a}/${Math.round(t / 1000)}k`).join(', ')}`);

  /** Se tient à d mètres de ce point, du côté du feu, et le regarde. */
  async function regarde(x, z, d) { await ev(([x, z, d]) => { const s = __jeu.state, h = s.hero, a = Math.atan2(-x, -z); Object.assign(h, { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, yaw: a + Math.PI, vx: 0, vz: 0, targetId: null, amiId: null }); __jeu.cam.snap(s); }, [x, z, d]); await avance(0.4); }
  /** Au milieu du camp, tourné vers ce point. */
  async function vueDuCamp(x = -6, z = 8) { await ev(([x, z]) => { const s = __jeu.state; Object.assign(s.hero, { x: 0, z: -1, yaw: Math.atan2(x, z + 1), vx: 0, vz: 0, targetId: null, amiId: null }); __jeu.cam.snap(s); }, [x, z]); await avance(0.6); await attends(300); }
  async function deroule(sel) { await ev((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await attends(150); }
}
