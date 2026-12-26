// Le monde : cartes, chemins, coffres, portes, Veilleuses, sauvegarde. « node --test tests/monde.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ACCESSOIRES, ORDRE_ZONES, ZONES } from '../src/core/zones.js';
import { collide, createMap, facteurSol, EAU } from '../src/core/map.js';
import { BESTIAIRE, GRADES, agitRelais, charge, createGame, sauve, update } from '../src/core/index.js';
import { MONDE, changeZone, dialogue, exporteMonde, interactionProche, interagit, lieuSur } from '../src/core/monde.js';
import { abandonneQuete, prendQuete, rendQuete, QUETES, ORDRE_QUETES } from '../src/core/quetes.js';
import { PAGES } from '../src/core/dialogues.js';
import { navDe } from './histoire.mjs';
import { vide } from './balance.mjs';

/** Le temps de calcul, en ms : le plus petit de l'horloge et du processeur. Une machine chargée fait mentir la première. */
const chrono = () => { const t = performance.now(), u = process.cpuUsage(); return () => { const d = process.cpuUsage(u); return Math.min(performance.now() - t, (d.user + d.system) / 1000); }; };

const zones = Object.values(ZONES);
const loin = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Une partie sans monstres. La forêt d'une partie neuve est presque toute dans la Blême : `ouvert` l'enlève. */
const partie = (o = {}) => vide(createGame({ seed: 7, ...o }));
/** Tout ce qu'il faut avoir rendu avant cette quête. */
const avant = (id) => [...new Set(QUETES[id].requiert.flatMap((k) => [...avant(k), k]))];
/** Pose le personnage à un endroit et laisse passer un instant. */
const va = (s, p, t = 0.3) => { s.hero.x = p.x; s.hero.z = p.z; const l = []; for (let k = 0; k < t * 60; k++) l.push(...update(s, {}, 1 / 60)); return l; };
const attend = (s, secondes) => { for (let k = 0; k < secondes * 4; k++) update(s, {}, 0.25); };
const devant = (s, p, type) => { va(s, p, 0.02); const i = interactionProche(s); assert.equal(i?.type, type, `${type} attendu en ${p.x}, ${p.z}`); return i; };
/** Un endroit à pied près d'un point qui prend de la place (coffre, tour…). */
const pres = (s, p) => { const n = navDe(s.map), c = n.pres(p.x, p.z, 5); return { x: n.x(c), z: n.z(c) }; };

/** À quelle distance d'une personne il faut pouvoir se tenir : tout près, ou de l'autre côté des barreaux de sa cage. */
const aPortee = (z, p) => ([...z.accessoires, ...(z.evolutions || []).flatMap((e) => e.props || [])].some((a) => a.type === 'cage' && loin(a, p) < 0.5) ? MONDE.portee.pnj - 0.4 : 1.2);

describe('les trois zones', () => {
  test('se dessinent vite, toujours pareil pour la même graine', () => {
    for (const z of zones) {
      let mieux = Infinity;
      for (let g = 100; g < 104; g++) { const fin = chrono(); createMap(z.id, g); mieux = Math.min(mieux, fin()); }
      assert.ok(mieux < 150, `${z.id} : ${mieux.toFixed(0)} ms`);
      assert.equal(createMap(z.id, 7), createMap(z.id, 7));
    }
    assert.equal(createMap(7), createMap('foret', 7));      // l'ancienne façon d'appeler
  });

  test('tout ce qui compte se rejoint à pied, depuis l’arrivée', () => {
    for (const z of zones) for (const graine of [7, 8, 21]) {
      const map = createMap(z.id, graine), nav = navDe(map), d = nav.vers(z.depart.x, z.depart.z, 3);
      const la = (p, quoi, r = 2.4) => { const c = nav.pres(p.x, p.z, r); assert.ok(c >= 0 && d[c] < Infinity, `${z.id} (graine ${graine}) : ${quoi} hors d’atteinte en ${p.x}, ${p.z}`); };
      for (const p of z.pnj) la(p, p.id, aPortee(z, p));
      for (const p of z.relais || []) la(p, p.id, 1.8);
      la(z.tableau, 'le tableau');
      for (const c of [...z.coffres, ...z.caches]) la(c, `coffre ${c.id}`, 1.8);
      for (const o of z.objets) la(o, o.objet, 1.5);
      for (const p of z.points) la(p, p.id, 2.2);
      for (const m of z.meutes) la(m, m.espece, 3);
      for (const l of z.lieux) la(l, l.id, Math.min(l.r - 1, 5));
      for (const p of z.passages) la(p, `porte vers ${p.vers}`, 2);
      la(z.veilleuse, 'la Veilleuse', MONDE.portee.veilleuse - 0.5);
    }
  });

  test('à chaque étape de l’histoire de la forêt, on va à pied partout où il y a à faire : ni la Blême, ni ce qu’on bâtit ne ferme le passage', () => {
    let etapes = 0;
    for (const id of ORDRE_QUETES.filter((q) => QUETES[q].zone === 'foret')) for (let k = 0; k <= QUETES[id].buts.length; k++) {
      // la quête est prise, et ses k premiers buts sont faits
      const { buts } = QUETES[id], faits = buts.map((b, i) => (i < k ? b.n || 1 : 0)), vus = buts.slice(0, k).flatMap((b) => b.lieux || []);
      const s = createGame({ seed: 7, niveau: 5, quetes: { faites: avant(id), encours: { [id]: { compte: faits, vus } } } });
      update(s, {}, 0.3);
      const nav = navDe(s.map), d = nav.vers(s.map.refuge.x, s.map.refuge.z, 3), Z = ZONES.foret;
      const la = (p, quoi, r) => { const c = nav.pres(p.x, p.z, r); assert.ok(c >= 0 && d[c] < Infinity, `${id}, ${k} but(s) fait(s) : ${quoi} hors d’atteinte en ${p.x}, ${p.z}`); };
      for (const p of s.pnj) la(p, p.id, aPortee(Z, p));
      assert.equal(new Set(s.pnj.map((p) => p.id)).size, s.pnj.length, `${id} : quelqu’un est à deux endroits`);
      for (const p of s.monde.points) la(p, p.id, 2.2);
      for (const o of s.objetsSol) if (!o.page) la(o, o.objet, 1.5);
      for (const m of s.mobs) la({ x: m.homeX, z: m.homeZ }, m.nom, 3);
      const { ou } = s.monde.suivi[0];
      la(ou, `le repère « ${ou.nom} »`, Math.max(3, ou.r - 1));
      // ce que la Blême découvre est vraiment à nous
      for (const [l, r] of [[[...Z.coffres, ...Z.caches], 1.8], [Z.objets, 1.5], [Z.relais, 1.8], [Z.passages, 2]]) for (const p of l) if (s.map.ouvert(p.x, p.z)) la(p, p.id || p.objet || p.vers, r);
      etapes++;
    }
    assert.ok(etapes > 50, `${etapes}`);
  });

  test('aucun arbre, rocher, objet ni rempart ne barre un sentier', () => {
    for (const z of zones) for (const bati of [false, true]) {
      const map = bati ? createGame({ seed: 7, zone: z.id, veilleuses: ORDRE_ZONES, quetes: { faites: ORDRE_QUETES } }).map : createMap(z.id, 7), nav = navDe(map);
      if (bati) assert.ok(map.constructions.length > 3 && !map.brume, z.id);
      for (const t of map.trails) for (const p of t) {
        if (Math.hypot(p.x, p.z) > map.radius - 1.5) continue;
        assert.ok(nav.pres(p.x, p.z, 1.3) >= 0, `${z.id} : sentier barré en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      }
    }
  });

  test('aucun monstre ne vit dans un refuge, ni assez près pour y voir quelqu’un', () => {
    for (const z of zones) for (const m of z.meutes) {
      const d = loin(m, z.refuge) - m.r - Math.max(z.refuge.r, ...(z.evolutions || []).map((e) => e.rayon || 0));      // le refuge, à sa plus grande taille
      assert.ok(d > 0, `${z.id} : ${m.espece} en ${m.x}, ${m.z} touche le refuge (${d.toFixed(1)} m)`);
      const [a, b] = m.niveaux;
      assert.ok(a <= b && a >= z.niveaux[0] && b <= z.niveaux[1], `${m.espece} : niveaux ${a} à ${b} hors de la zone`);
      assert.ok(BESTIAIRE[m.espece], `espèce inconnue : ${m.espece}`);
    }
  });

  test('un chef se bat seul : aucun groupe à moins de 28 m, car les autres reviennent plus vite qu’il ne tombe', () => {
    for (const Z of Object.values(ZONES)) for (const c of Z.meutes) if (c.rang === 'chef') for (const m of Z.meutes) if (m !== c) assert.ok(loin(m, c) >= 28, `${c.espece} : ${m.espece} à ${loin(m, c).toFixed(0)} m`);
  });

  test('des bêtes qui ont un nom dans chaque zone : seules, jamais deux fois le même nom, avec un vrai détour pour les trouver', () => {
    const noms = zones.flatMap((z) => z.meutes.filter((m) => m.nom).map((m) => {
      assert.equal(m.rang, 'elite', m.nom); assert.equal(m.n, 1, m.nom);
      assert.ok(loin(m, z.refuge) > 30, `${m.nom} : trop près du refuge`);
      return m.nom;
    }));
    assert.equal(new Set(noms).size, noms.length);
    for (const z of zones) assert.ok(z.meutes.filter((m) => m.nom).length >= 2, z.id);
  });

  test('sept coffres par zone, dont deux au moins loin de tout sentier', () => {
    for (const z of zones) {
      assert.equal(z.coffres.length, 7, z.id);
      const map = createMap(z.id, 7);
      assert.ok(z.coffres.filter((c) => map.trailDistance(c.x, c.z) > 10).length >= 2, z.id);
    }
  });

  test('plus on s’éloigne du refuge, plus c’est dur', () => {
    for (const z of zones) {
      const l = z.meutes.map((m) => ({ d: loin(m, z.refuge), n: m.niveaux[1] })).sort((a, b) => a.d - b.d), k = Math.floor(l.length / 3), moy = (t) => t.reduce((a, m) => a + m.n, 0) / t.length;
      assert.ok(moy(l.slice(-k)) > moy(l.slice(0, k)) + 0.7, z.id);
    }
  });

  test('l’eau ralentit, sans jamais arrêter', () => {
    const map = createMap('marais', 7);
    let mouille = 0;
    for (let x = -84; x <= 84; x += 2) for (let z = -84; z <= 84; z += 2) if (Math.hypot(x, z) < 84) {
      const f = facteurSol(map, x, z);
      assert.ok(f >= EAU.ralenti - 1e-6 && f <= 1);
      if (f < 0.9) mouille++;
    }
    assert.ok(mouille > 200, 'un marais sans eau ?');
  });

  test('chaque accessoire est connu, chaque identifiant est unique', () => {
    const vus = new Set();
    for (const z of zones) {
      for (const a of [...z.accessoires, ...(z.evolutions || []).flatMap((e) => e.props || [])]) assert.ok(ACCESSOIRES[a.type], `accessoire inconnu : ${a.type}`);
      assert.equal(z.caches.length, 8, `${z.id} : huit caches`);
      for (const { id } of [...z.pnj.filter((p, i) => z.pnj.findIndex((o) => o.id === p.id) === i), ...z.lieux, ...z.points, ...z.coffres, ...z.caches, ...(z.relais || [])]) { assert.ok(!vus.has(id), `en double : ${id}`); vus.add(id); }
      for (const p of z.passages) assert.ok(ZONES[p.vers].passages.some((q) => q.vers === z.id), 'une porte se passe dans les deux sens');
    }
    assert.deepEqual(ORDRE_ZONES, Object.keys(ZONES));
  });
});

describe('le bouton d’action', () => {
  test('rien au milieu de nulle part, les gens au refuge, le même objet à chaque fois', () => {
    const s = partie(), t = s.pnj.find((p) => p.id === 'tancrede');
    const i = devant(s, { x: t.x + 1.2, z: t.z }, 'pnj');
    assert.deepEqual([i.id, i.action, i.nom], ['tancrede', 'Parler', t.nom]);
    assert.equal(interactionProche(s), i);
    const r = interagit(s);
    assert.ok(r.ok && r.dialogue.proposees.includes('f1') && r.dialogue.repliques[0]);
    va(s, { x: 20, z: 12 });
    assert.equal(interactionProche(s), null);
    assert.equal(interagit(s).code, 'rien');
  });

  test('le tableau n’est là qu’une fois Garde', () => {
    const s = partie(), t = ZONES.foret.tableau;
    va(s, t);
    assert.equal(interactionProche(s), null, 'une recrue ne le voit pas');
    s.camp.grade = 1; s.monde.change = true;
    assert.equal(devant(s, t, 'pnj').id, 'tableau_foret');
    for (const zone of ['marais', 'cols']) assert.equal(devant(partie({ zone }), ZONES[zone].tableau, 'pnj').id, `tableau_${zone}`, 'ailleurs, il est toujours là');
  });

  test('on ne marche pas sur les gens, et ils se tournent vers toi', () => {
    const s = partie(), t = s.pnj[0];
    va(s, { x: t.x + 0.2, z: t.z }, 1.5);
    assert.ok(loin(s.hero, t) > 0.9);
    assert.ok(Math.abs(Math.atan2(s.hero.x - t.x, s.hero.z - t.z) - t.yaw) < 0.1);
  });

  test('un petit coffre : un objet, un peu d’expérience, puis il se remplit loin des yeux', () => {
    const s = partie({ ouvert: true }), c = s.coffres.find((o) => !o.rare), n = s.sac.length;
    devant(s, pres(s, c), 'coffre');
    const r = interagit(s), ev = update(s, {}, 1 / 60);
    assert.ok(r.ok && c.ouvert);
    const e = ev.find((x) => x.type === 'coffre_ouvert');
    assert.equal(e.rare, false);
    assert.equal(e.objets.length, 1, 'le coffre est vide : tireObjet() ne rend rien');
    assert.equal(s.sac.length, n + 1);
    assert.ok(ev.some((x) => x.type === 'xp' && x.source === 'coffre'));
    assert.equal(interactionProche(s), null);
    attend(s, MONDE.coffre.retour + 5);
    assert.ok(c.ouvert, 'il ne se remplit pas sous nos yeux');
    va(s, { x: 0, z: 0 });
    assert.ok(!c.ouvert);
  });

  test('un seul coffre rare, dans une des huit caches ; ouvert, il change de cache', () => {
    const vus = new Set();
    for (let g = 0; g < 40; g++) { const l = partie({ graineButin: g }).coffres.filter((c) => c.rare); assert.equal(l.length, 1); vus.add(l[0].id); }
    assert.ok(vus.size >= 6, 'toutes les caches servent');
    const s = partie({ graineButin: 3, ouvert: true }), c = s.coffres.find((o) => o.rare);
    devant(s, pres(s, c), 'coffre');
    const r = interagit(s);
    assert.equal(r.objets.length, 2);
    assert.ok(r.objets.every((o) => ['rare', 'legendaire'].includes(o.rarete)));
    va(s, { x: 0, z: 0 });
    attend(s, 60);
    assert.equal(s.coffres.filter((o) => o.rare).length, 0);
    attend(s, MONDE.coffreRare.retour);
    const neuf = s.coffres.find((o) => o.rare);
    assert.ok(neuf && neuf.id !== c.id, 'il est revenu, ailleurs');
  });

  test('un lieu découvert donne un peu d’expérience, une seule fois', () => {
    const s = partie({ ouvert: true }), l = ZONES.foret.lieux.find((x) => x.id === 'mare');
    const ev = va(s, pres(s, l));
    assert.equal(ev.filter((e) => e.type === 'decouverte').length, 1);
    assert.ok(ev.some((e) => e.type === 'xp' && e.source === 'decouverte'));
    va(s, { x: 0, z: 0 });
    assert.equal(va(s, pres(s, l)).filter((e) => e.type === 'decouverte').length, 0);
  });

  test('une bête unique s’annonce une fois, et de nouveau quand elle revient', () => {
    const s = createGame({ seed: 7, ouvert: true }), b = s.mobs.find((m) => m.nom === 'La Borgne'), l = { x: b.x - 24, z: b.z };
    s.mobs = s.mobs.filter((m) => m === b);
    const n = (t) => va(s, l, t).filter((e) => e.type === 'rare').length;
    assert.equal(n(0.5), 1); assert.equal(n(2), 0);
    b.mode = 'dead'; n(0.5); b.mode = 'idle';
    assert.equal(n(0.5), 1);
  });

  test('une page du carnet attend toujours, un objet de quête seulement si on l’a demandé', () => {
    const s = partie({ ouvert: true }), page = s.objetsSol.find((o) => o.page);
    assert.ok(!s.objetsSol.some((o) => o.objet === 'buche'));
    prendQuete(s, 'f1'); va(s, { x: 0, z: 0 });
    assert.ok(s.objetsSol.filter((o) => o.objet === 'buche').length >= 4);
    assert.equal(devant(s, page, 'objet').nom, PAGES[page.page].titre);
    interagit(s);
    const ev = update(s, {}, 1 / 60);
    assert.ok(ev.some((e) => e.type === 'lecture' && e.page && e.texte));
    assert.deepEqual(s.quetes.pages, [page.page]);
    assert.ok(!s.objetsSol.includes(page));
  });
});

describe('les portes et les Veilleuses', () => {
  const porte = (s, vers) => pres(s, ZONES[s.zone].passages.find((p) => p.vers === vers));

  test('la Blême ferme la route tant que la Veilleuse est éteinte, et on le dit', () => {
    // d'abord on ne peut même pas s'en approcher ; puis les vieux sentiers se dégagent, et la porte refuse
    const neuve = partie(), p = ZONES.foret.passages[0];
    assert.ok(neuve.map.brume.dist(p.x, p.z) > 10 && !neuve.map.ouvert(p.x, p.z));
    const s = partie({ quetes: { faites: avant('g4') } });
    devant(s, porte(s, 'marais'), 'passage');
    const r = interagit(s);
    assert.equal(r.code, 'bleme');
    assert.match(r.reason, /la Veilleuse de Chênebrume/);
    s.veilleuses.push('foret');
    const ok = interagit(s), ev = update(s, {}, 1 / 60);
    assert.ok(ok.ok);
    assert.equal(s.zone, 'marais');
    assert.equal(s.map.zone.id, 'marais');
    assert.ok(ev.some((e) => e.type === 'zone_entree' && e.zone === 'marais'));
    assert.ok(s.mobs.length > 10 && s.mobs.every((m) => BESTIAIRE[m.espece].zone === 'marais'));
    // on arrive devant la porte, à l'abri, tourné vers l'intérieur
    const q = ZONES.marais.passages.find((p) => p.vers === 'foret');
    assert.ok(loin(s.hero, q) < 12 && Math.hypot(s.hero.x, s.hero.z) < Math.hypot(q.x, q.z));
    assert.ok(navDe(s.map).pres(s.hero.x, s.hero.z, 1) >= 0);
  });

  test('l’aller ouvre le retour : jamais enfermé', () => {
    const s = partie({ zone: 'cols', quetes: { faites: avant('c1') } });
    for (const vers of ['marais', 'foret']) { devant(s, porte(s, vers), 'passage'); assert.ok(interagit(s).ok, vers); vide(s); }
    // la Veilleuse brûle, mais on file au marais sans l'avoir dit à personne : au retour, la Blême n'est pas retombée sur la porte
    const t = partie({ niveau: 5, veilleuses: ['foret'], quetes: { faites: avant('f9'), encours: { f9: { compte: [6, 1, 1] } } } });
    for (const vers of ['marais', 'foret']) { devant(t, porte(t, vers), 'passage'); assert.ok(interagit(t).ok, vers); vide(t); }
    assert.ok(t.map.brume && t.map.ouvert(t.hero.x, t.hero.z));
    assert.ok(navDe(t.map).vers(t.hero.x, t.hero.z, 2)[navDe(t.map).pres(0, 0, 3)] < Infinity, 'et le chemin du camp est libre');
  });

  test('rallumer une Veilleuse : le moment fort, puis un endroit où l’on se repose', () => {
    const s = partie({ niveau: 5, quetes: { faites: avant('f9') } });
    const tour = pres(s, ZONES.foret.veilleuse);
    va(s, tour);
    assert.equal(interactionProche(s), null, 'pas avant que Tancrède l’ait demandé');
    assert.ok(prendQuete(s, 'f9').ok);
    s.quetes.encours.f9.compte = [6, 1, 0]; s.monde.change = true;
    s.hero.hp = 20;
    devant(s, tour, 'veilleuse');
    interagit(s);
    const ev = update(s, {}, 1 / 60);
    assert.deepEqual(ev.filter((e) => e.type === 'veilleuse').map((e) => e.zone), ['foret']);
    assert.ok(ev.some((e) => e.type === 'lecture' && e.veilleuse && e.texte));
    assert.deepEqual(s.veilleuses, ['foret']);
    assert.equal(s.hero.hp, s.hero.maxHp);
    assert.ok(lieuSur(s, tour.x, tour.z));
    assert.equal(interactionProche(s), null);
    s.hero.hp = 20;
    assert.equal(devant(s, tour, 'veilleuse').action, 'Se réchauffer');
    interagit(s);
    assert.equal(s.hero.hp, s.hero.maxHp);
    // on le raconte : il n'y a plus de Blême du tout
    assert.ok(s.map.brume && rendQuete(s, 'f9', 0).ok);
    assert.ok(update(s, {}, 1 / 60).some((e) => e.type === 'brume_levee' && e.zone === 'foret'));
    assert.equal(s.map.brume, null);
  });

  test('derrière une barrière des cols, on est ramené : personne ne reste enfermé', () => {
    const s = partie({ zone: 'cols' }), nav = navDe(s.map), d = nav.vers(s.hero.x, s.hero.z, 3);
    let fermes = 0, injustes = 0, oublis = 0;
    for (let x = -80; x <= 80; x += 2) for (let z = -80; z <= 80; z += 2) {
      const c = nav.pres(x, z, 0.8);
      if (c < 0 || Math.hypot(x, z) > 82) continue;
      if (d[c] === Infinity && !s.map.ouvert(x, z)) fermes++;
      if (d[c] < Infinity && !s.map.ouvert(x, z)) injustes++;       // on y va à pied : y ramener le héros serait un bug
      if (d[c] === Infinity && s.map.ouvert(x, z)) oublis++;
    }
    assert.ok(fermes > 20 && oublis < 4, `${fermes} endroits fermés, ${oublis} oubliés`);
    assert.equal(injustes, 0);
    va(s, { x: -56, z: 14 });
    const poche = { x: 30, z: 20 };
    assert.ok(!s.map.ouvert(poche.x, poche.z));
    assert.ok(va(s, poche).some((e) => e.type === 'ramene'));
    assert.ok(loin(s.hero, { x: -56, z: 14 }) < 1);
  });

  test('un monstre qui rentre chez lui finit toujours par y arriver, même arrêté par un mur, ou par la Blême', () => {
    for (const [zone, o, combien] of [...ORDRE_ZONES.map((z) => [z, { ouvert: true }, 15]), ['foret', { quetes: { faites: avant('f5') } }, 10]]) {
      const s = createGame({ seed: 7, zone, veilleuses: ORDRE_ZONES, ...o });
      assert.ok(s.mobs.length > combien, `${s.mobs.length}`);
      for (const w of s.mobs) {
        const p = collide(s.map, { x: w.homeX + w.trace.laisse * 0.8, z: w.homeZ + 8 }, w.rayon);
        Object.assign(w, { x: p.x, z: p.z, mode: 'return' });
      }
      va(s, ZONES[zone].refuge, 32);
      assert.deepEqual(s.mobs.filter((w) => w.mode === 'return').map((w) => w.nom), [], zone);
    }
  });

  test('un chef vaincu avant qu’on nous le demande revient dès que la quête est prise', () => {
    // il n'est là qu'une fois la quête prise : on la prend, on y renonce, on le bat, on la reprend
    const s = createGame({ seed: 7, niveau: 5, quetes: { faites: avant('f5') } }), la = () => s.mobs.find((w) => w.espece === 'chef_brigand');
    assert.ok(!la() && prendQuete(s, 'f5').ok);
    va(s, ZONES.foret.refuge, 0.3);
    assert.ok(abandonneQuete(s, 'f5').ok);
    va(s, ZONES.foret.refuge, 0.3);
    const chef = la();
    Object.assign(chef, { mode: 'dead', hp: 0, deadT: 3 });
    va(s, ZONES.foret.refuge, 1);
    assert.equal(chef.mode, 'dead');
    assert.ok(prendQuete(s, 'f5').ok);
    va(s, ZONES.foret.refuge, 1);
    assert.notEqual(chef.mode, 'dead');
  });

  test('changer de zone n’emporte ni monstre, ni flèche ; le butin laissé attend', () => {
    const s = partie();
    s.butins.push({ id: 99, x: 1, z: 1, objets: [], t: 0 });
    s.tirs.push({}); s.hero.targetId = 3;
    assert.ok(changeZone(s, 'cols').ok);
    assert.equal(s.butins.length + s.tirs.length + s.zonesSol.length, 0);
    assert.equal(s.hero.targetId, null);
    changeZone(s, 'foret');
    assert.equal(s.butins[0]?.id, 99);
    assert.equal(changeZone(s, 'lune').ok, false);
  });
});

describe('la sauvegarde du monde', () => {
  test('aller et retour', () => {
    const s = partie({ quetes: { faites: avant('g4') }, camp: { grade: 3, contrats: 2, ouverts: ['pierres'] } });
    prendQuete(s, 'g4');
    dialogue(s, 'perrine');
    s.decouvertes.push('mare'); s.veilleuses.push('foret');
    assert.ok(agitRelais(s, 'relais_sud', 'planter').ok && agitRelais(s, 'relais_coupes', 'planter').ok && agitRelais(s, 'relais_coupes', 'poster:odon').ok);
    const c = s.coffres.find((o) => !o.rare && s.map.ouvert(o.x, o.z));
    va(s, pres(s, c)); assert.ok(interagit(s).ok);
    const t = createGame({ seed: 7, ...charge(sauve(s)) });
    for (const x of [s, t]) x.camp.ouverts.sort();                      // l'ordre où les coins se sont ouverts n'a pas d'importance
    assert.deepEqual(t.camp, s.camp);
    assert.deepEqual(t.map.evolutions, s.map.evolutions);
    assert.equal(t.map.brume.cle, s.map.brume.cle);
    assert.deepEqual(t.pnj.map((p) => [p.id, p.x0, p.z0]), s.pnj.map((p) => [p.id, p.x0, p.z0]));
    assert.deepEqual(exporteMonde(t), exporteMonde(s));
    assert.ok(t.coffres.find((o) => o.id === c.id).ouvert);
    assert.equal(t.coffres.find((o) => o.rare).id, s.coffres.find((o) => o.rare).id, 'recharger ne fait pas bouger le coffre rare');
    assert.ok(t.quetes.encours.g4);
  });

  test('n’importe quoi en entrée donne quand même une partie saine', () => {
    for (const x of [null, 3, 'a', [], {}, { encours: 5 }, { encours: { f1: null, zz: {}, f2: { compte: 'x' } }, faites: 'f1', pages: [99, 'a'], epingles: {} }]) {
      const s = createGame({ seed: 7, zone: 'x', quetes: x, coffres: x, caches: x, decouvertes: x, veilleuses: x, camp: x });
      update(s, {}, 1 / 60);
      assert.equal(s.zone, 'foret');
      assert.deepEqual(s.decouvertes, []);
      assert.ok(GRADES[s.camp.grade] && s.map.brume && s.map.ouvert(s.hero.x, s.hero.z));
      assert.equal(s.coffres.filter((c) => c.rare).length, 1);
      assert.doesNotThrow(() => JSON.stringify(exporteMonde(s)));
    }
  });
});
