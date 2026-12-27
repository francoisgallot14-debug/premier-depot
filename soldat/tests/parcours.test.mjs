// Ce qu'un humain fait et qu'un robot ne fait pas : prendre l'objet trop tôt, tuer le chef trop tôt, recharger à chaque pas,
// quitter une zone au milieu, mourir en plein duel, changer d'avis, avoir le sac plein. « node --test tests/parcours.test.mjs »
// À chaque fois la même question : peut-il toujours finir l'histoire, et n'a-t-il rien perdu ?
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { hurtMob } from '../src/core/mobs.js';
import { hurtHero } from '../src/core/heros.js';
import { BUTIN, SAC } from '../src/core/data.js';
import { joueZone, navDe } from './histoire.mjs';
import { JOUEUR, MALADROIT, mesure, vide } from './balance.mjs';

const { ZONES, QUETES, ORDRE_QUETES } = R;
const PAS = 1 / 60, ZONES_TOUTES = Object.keys(ZONES), histoire = ORDRE_QUETES.filter((id) => QUETES[id].histoire);
const zoneDuPnj = (p) => ZONES_TOUTES.find((z) => ZONES[z].tableau.id === p || ZONES[z].pnj.some((o) => o.id === p));
const zoneDuBut = (q, b) => b.zone || (b.pnj ? zoneDuPnj(b.pnj) : q.zone);
const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Une quête, et tout ce qu'il faut avoir rendu avant elle. */
const avant = (id) => [...new Set(QUETES[id].requiert.flatMap((k) => [...avant(k), k]))];
/** Les Veilleuses rallumées par ces quêtes-là. */
const feux = (faites) => ['foret', 'marais', 'cols'].filter((z, i) => faites.includes(['f9', 'm9', 'c9'][i]));

/** Une partie avec ses vrais monstres. */
const partie = (o = {}) => R.createGame({ seed: 7, graineButin: 5, ...o });
/** Juste avant une quête : son niveau, sa zone, tout ce qui précède. */
const veille = (id, o = {}) => { const faites = avant(id); return partie({ niveau: QUETES[id].niveau, zone: QUETES[id].zone, veilleuses: feux(faites), quetes: { faites }, ...o }); };
/** Laisse passer le temps. `vie` : le héros ne meurt pas de ce qui passe par là. */
function attend(s, secondes, vie = true) {
  const ev = [];
  for (let t = 0; t < secondes; t += PAS) { if (vie && s.hero.alive) s.hero.hp = s.hero.maxHp; ev.push(...R.update(s, {}, PAS)); }
  return ev;
}
/** Se tient à cet endroit, ou à la place libre la plus proche. */
function va(s, p, r = 2.2) {
  const n = navDe(s.map), c = n.pres(p.x, p.z, r);
  assert.ok(c >= 0, `pas de place en ${p.x}, ${p.z}`);
  Object.assign(s.hero, { x: n.x(c), z: n.z(c), vx: 0, vz: 0 });
  return attend(s, 0.25);
}
/** Appuie sur le bouton d'action, qui doit proposer ceci. */
function appuie(s, type, id) {
  const p = R.interactionProche(s);
  assert.ok(p && p.type === type && (id == null || p.id === id), `« ${type} ${id ?? ''} » attendu, on a « ${p?.type} ${p?.id} » en ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
  const r = R.interagit(s);
  assert.ok(r.ok, r.reason);
  attend(s, PAS);
  return r;
}
const enVie = (s, b) => s.mobs.find((w) => w.mode !== 'dead' && !w.renfort && [b.espece].flat().includes(w.espece) && (!b.unique || w.nom === b.unique));
/** Abat un monstre pour de vrai (le noyé se relève une fois). */
function abat(s, w) {
  const ev = [];
  for (let k = 0; k < 600 && (w.mode !== 'dead' || w.seReleve > 0); k++) { if (w.mode !== 'dead') hurtMob(s, w, 1e7, 'auto'); ev.push(...attend(s, PAS)); }
  assert.equal(w.mode, 'dead', w.nom);
  return ev;
}
const range = (s, z) => { if (s.zone !== z) { assert.ok(R.changeZone(s, z).ok); attend(s, PAS); } };

/** Fait un seul pas d'un but : une bête, un objet, un lieu, une parole. */
function unPas(s, id, i) {
  const q = QUETES[id], b = q.buts[i], e = s.quetes.encours[id];
  range(s, zoneDuBut(q, b));
  const Z = ZONES[s.zone];
  if (b.type === 'tuer' || b.type === 'butin') {
    if (!enVie(s, b)) R.creeMobs(s, s.zone);                          // la même chose qu'attendre leur retour, en plus court
    abat(s, enVie(s, b));
  } else if (b.type === 'parler') {
    va(s, R.placePnj(s, b.pnj), 3);
    const r = appuie(s, 'pnj', b.pnj);
    assert.equal(r.dialogue.ecoute, id);
  } else if (b.type === 'atteindre') va(s, Z.lieux.find((l) => l.id === b.lieu), 6);
  else if (b.type === 'ramasser') {
    attend(s, PAS);
    const o = s.objetsSol.find((x) => x.objet === b.objet);
    assert.ok(o, `${id} : plus de ${b.objet} à ramasser`);
    va(s, o); appuie(s, 'objet', o.uid);
  } else {
    const l = b.lieu === 'veilleuse' ? { ...Z.veilleuse, id: 'veilleuse' } : Z.points.find((p) => (b.lieux || [b.lieu]).includes(p.id) && !e.vus?.includes(p.id));
    assert.ok(l, `${id} : plus de lieu à toucher`);
    va(s, l, l.id === 'veilleuse' ? 5 : 2.2); appuie(s, l.id === 'veilleuse' ? 'veilleuse' : 'point', l.id === 'veilleuse' ? s.zone : l.id);
  }
}
/** Le premier but qui peut avancer. */
const butOuvert = (s, id) => R.butsDe(s, id).findIndex((b) => !b.fait && !b.ferme);
/** Fait toute une quête. `entre(s, id)` est appelé après chaque pas, et peut rendre une autre partie (rechargée). */
function accomplit(s, id, entre = null) {
  attend(s, PAS);                                                     // le monde apprend qu'on a pris la quête : la Blême recule, les bêtes et les gens arrivent
  for (let garde = 0; !R.estPrete(s, id); garde++) {
    assert.ok(garde < 80, `${id} n’avance plus : ${JSON.stringify(s.quetes.encours[id])}`);
    const i = butOuvert(s, id);
    assert.ok(i >= 0, `${id} : plus aucun but possible`);
    unPas(s, id, i);
    if (entre) s = entre(s, id) || s;
  }
  return s;
}
function rends(s, id, choix = 0) {
  const p = R.placePnj(s, QUETES[id].rend);
  range(s, p.zone); va(s, p, 3);
  assert.ok(R.quetesDuPnj(s, QUETES[id].rend).pretes.includes(id), id);
  const r = R.rendQuete(s, id, choix);
  assert.ok(r.ok, id);
  attend(s, PAS);
  return r;
}
/** Reçoit les grades mérités, de la bouche de Brune. */
function monteEnGrade(s) {
  while (R.promotionPrete(s)) {
    const p = R.placePnj(s, 'brune');
    range(s, p.zone); va(s, p, 3);
    assert.equal(appuie(s, 'pnj', 'brune').dialogue.promotion.rang, s.camp.grade + 1);
    assert.ok(R.promeut(s).ok);
    attend(s, PAS);
  }
}
/** Ferme le jeu et le rouvre. */
const rouvre = (s) => { const t = R.reprend(R.sauvePartie(s, 1), { graineButin: 9 }); attend(t, PAS); return t; };
/** Ce qui doit être pareil avant et après avoir rouvert. */
const memoire = (s) => {
  const { hero: h } = s, m = R.exporteMonde(s), nu = (o) => ({ base: o.base, score: o.score, rarete: o.rarete });
  return { ...m, coffres: null, caches: null, butins: Object.keys(m.butins),
    camp: { ...m.camp, ouverts: [...m.camp.ouverts].sort() }, grade: R.promotionPrete(s), brume: s.map.brume?.cle, bati: s.map.evolutions.filter((id) => !ZONES[s.zone].evolutions.find((e) => e.id === id).traine), refuge: s.map.refuge.r, niveau: h.niveau, xp: h.xp, spe: h.spe, talents: h.talents, points: h.points, max: h.maxHp, sorts: h.sorts, sac: s.sac, porte: s.equipement,
    suivi: R.suivi(s).map(({ id, prete, buts }) => ({ id, prete, buts })), offres: ZONES_TOUTES.flatMap((z) => [...new Set(ZONES[z].pnj.map((p) => p.id)), ZONES[z].tableau.id]).map((p) => [p, R.marqueur(s, p), R.quetesDuPnj(s, p)]),
    gains: Object.keys(s.quetes.encours).map((id) => [id, R.recompenseDe(s, id).choix.map(nu), R.recompenseDe(s, id).objets.map(nu)]) };
};

describe('fermer le jeu et le rouvrir', () => {
  test('après chaque pas de chacune des quêtes : tout est là, et l’histoire va jusqu’au bout', () => {
    let s = partie(), fois = 0, chapitre = 0;
    const entre = (a) => { attend(a, PAS); const t = rouvre(a); assert.deepEqual(memoire(t), memoire(a)); fois++; return t; };
    for (let garde = 0; s.quetes.faites.length < ORDRE_QUETES.length; garde++) {
      assert.ok(garde < 80);
      const id = ORDRE_QUETES.find((k) => R.disponible(s, k)), p = R.placePnj(s, QUETES[id].donneur);
      if (s.hero.niveau < QUETES[id].niveau) s = R.createGame({ seed: 7, ...R.charge(R.sauve(s)), niveau: QUETES[id].niveau });   // le temps de grandir un peu
      range(s, p.zone); va(s, p, 3);
      if (s.hero.niveau >= 5 && !s.hero.spe) assert.ok(R.choisisSpe(s, 'lame').ok);
      assert.ok(R.prendQuete(s, id).ok, id);
      attend(s, PAS);
      s = accomplit(entre(s), id, entre);
      s.sac.length = Math.min(s.sac.length, 20);
      const p2 = R.placePnj(s, QUETES[id].rend);
      range(s, p2.zone); va(s, p2, 3);
      assert.ok(R.rendQuete(s, id, 1).ok, id);
      chapitre += attend(s, PAS).filter((e) => e.type === 'chapitre').length;
      s = entre(s);
      monteEnGrade(s);
    }
    assert.equal(chapitre, 1);
    assert.equal(s.camp.grade, 5);
    assert.deepEqual(s.veilleuses, ZONES_TOUTES);
    assert.ok(fois > 200, `${fois}`);
  });

  test('un coffre ouvert, un objet posé, une page trouvée : pareil en rouvrant', () => {
    let s = partie({ zone: 'marais', niveau: 6, veilleuses: ['foret'], quetes: { faites: avant('m3') } });
    const page = s.objetsSol.find((o) => o.page), c = s.coffres.find((o) => !o.rare);
    va(s, page); appuie(s, 'objet', page.uid);
    va(s, c); appuie(s, 'coffre', c.id);
    s = rouvre(s);
    assert.ok(s.coffres.find((o) => o.id === c.id).ouvert && !s.objetsSol.some((o) => o.page === page.page));
    assert.ok(R.prendQuete(s, 'm3').ok);
    assert.equal(s.quetes.encours.m3.compte[0], 1, 'la page déjà trouvée compte');
  });

  test('la malchance déjà eue compte toujours', () => {
    let s = veille('m6');
    R.prendQuete(s, 'm6');
    s.quetes.encours.m6.rate = 6;
    s = rouvre(s);
    s.rngButin = { next: () => 0.99 };
    abat(s, enVie(s, { espece: 'noye' }));
    assert.equal(s.quetes.encours.m6.compte[0], 1);
  });

  test('après une mise à jour qui a déplacé des objets, des lieux ou des récompenses, la quête se finit quand même', () => {
    const change = (id, f) => { const s = veille(id); R.prendQuete(s, id); const d = JSON.parse(R.sauvePartie(s)); f(d.quetes.encours[id], d); return R.reprend(JSON.stringify(d)); };
    // tout a l'air pris, mais il en manque encore
    accomplit(change('f1', (e) => { e.compte = [1]; e.pris = Array.from({ length: 30 }, (_, k) => `foret:${k}`); }), 'f1');
    accomplit(change('f6', (e) => { e.compte = [2]; e.vus = ['borne_nord', 'borne_est', 'borne_ouest']; }), 'f6');
    accomplit(change('c16', (e) => { e.compte = [1]; e.vus = ['pierre_1', 'pierre_2', 'pierre_3', 'une_vieille_pierre']; }), 'c16');
    // les cinq pages sont dans le carnet, la quête n'en a compté que deux
    assert.ok(R.estPrete(change('m3', (e, d) => { e.compte = [2]; d.quetes.pages = [3, 4, 5, 6, 7]; }), 'm3'));
    // des objets promis qui n'existent plus : d'autres à la place, et tous portables
    const s = change('f2', (e) => { e.choix = [{ base: 'epee_oubliee', score: 9, rarete: 'commun', uid: 3 }]; });
    assert.equal(R.recompenseDe(s, 'f2').choix.length, 3);
    // un but de moins dans la sauvegarde
    accomplit(change('f5', (e) => { e.compte = [1, 1]; }), 'f5');
  });
});

describe('une partie commencée avant le camp', () => {
  // en ce temps-là : f1, f2, f4, f5, f8, f9, puis le marais ; ni palissade, ni forge, ni grades
  const AVANT_CAMP = ['f1', 'f2', 'f4', 'f5', 'f8', 'f9'], COTES = [['f3', 'f1'], ['f6', 'f1'], ['f7', 'f3'], ['f10', 'f3'], ['f14', 'f4'], ['f11', 'f6'], ['f13', 'f5']];
  test('où qu’on en soit, elle s’ouvre, la quête en cours se finit, et l’histoire repart d’elle-même', () => {
    AVANT_CAMP.forEach((id, k) => {
      for (const cotes of [false, true]) {
        const faites = AVANT_CAMP.slice(0, k);
        if (cotes) for (const [c, r] of COTES) if (faites.includes(r)) faites.push(c);
        const d = JSON.parse(R.sauvePartie(partie({ niveau: Math.max(1, k) }), 1));
        delete d.camp;
        Object.assign(d.quetes, { faites, encours: { [id]: { compte: [] } } });
        d.decouvertes = cotes ? ['mare', 'pierres_sourdes'] : [];
        let s = R.reprend(JSON.stringify(d), { graineButin: 9 });
        attend(s, PAS);
        const quoi = `${id}, ${cotes ? 'avec' : 'sans'} les à-côtés`;
        assert.ok(s.quetes.encours[id] && faites.every((f) => s.quetes.faites.includes(f)), quoi);
        // l'histoire ne garde pas de trou ; un à-côté, lui, demandait autre chose en ce temps-là, et ne fait rien sauter
        for (const f of s.quetes.faites) if (QUETES[f].histoire) for (const r of QUETES[f].requiert) assert.ok(r === id || s.quetes.faites.includes(r), `${quoi} : ${f} sans ${r}`);
        assert.equal(R.promotionPrete(s), 0, `${quoi} : ses grades l’attendaient déjà`);
        assert.ok(s.map.ouvert(s.hero.x, s.hero.z), quoi);
        if (cotes) for (const l of ['mare', 'pierres_sourdes']) { const o = ZONES.foret.lieux.find((x) => x.id === l); assert.ok(o && s.map.ouvert(o.x, o.z), `${quoi} : un endroit connu s’est refermé`); }
        s = rouvre(s);                                                // et la deuxième fois, elle est comme les autres
        accomplit(s, id); rends(s, id); monteEnGrade(s);
        assert.ok(R.prochainPas(s), quoi);
        for (let garde = 0; !s.quetes.faites.includes('f9'); garde++) {
          assert.ok(garde < 15, quoi);
          const suite = histoire.find((q) => R.disponible(s, q));
          assert.ok(suite && R.prendQuete(s, suite).ok, `${quoi} : bloqué après ${s.quetes.faites}`);
          accomplit(s, suite); rends(s, suite); monteEnGrade(s); s.sac.length = 0;
        }
        assert.ok(R.disponible(s, 'm1'), `${quoi} : la route du marais`);
      }
    });
  });

  test('sauvée dans un coin que la Blême a coupé du camp : elle ne se rouvre jamais sur une île', () => {
    const coinces = [];
    AVANT_CAMP.forEach((id, k) => {
      for (const l of ZONES.foret.lieux) {
        const d = JSON.parse(R.sauvePartie(partie({ niveau: Math.max(1, k) }), 1));
        delete d.camp;
        Object.assign(d.quetes, { faites: AVANT_CAMP.slice(0, k), encours: { [id]: { compte: [] } } });
        d.decouvertes = [l.id]; d.lieu = { x: l.x, z: l.z + 3, yaw: 0 };
        const s = R.reprend(JSON.stringify(d), {}), n = navDe(s.map), c = n.pres(s.hero.x, s.hero.z, 2.5);
        if (!(c >= 0 && n.vers(s.map.refuge.x, s.map.refuge.z, 3)[c] < Infinity)) coinces.push(`${id}, ${l.id}`);
      }
    });
    assert.deepEqual(coinces, [], 'il ne peut plus rentrer au camp');
  });
});

describe('dans le désordre', () => {
  const chasses = ORDRE_QUETES.flatMap((id) => QUETES[id].buts.map((b, i) => [id, b, i])).filter(([, b]) => b.type === 'tuer' && b.n === 1);

  test('tuer la bête avant la quête : elle revient, même si on l’attend chez elle, et cette fois elle compte', () => {
    const jamais = [];
    assert.ok(chasses.length >= 10);
    for (const [id, b, i] of chasses) {
      const s = veille(id);
      // en forêt, la Blême cache la bête jusqu'à ce qu'on nous l'ait demandée : il faut avoir pris la quête, puis y avoir renoncé. Aux cols, le capitaine n'est là que pour c8
      if (!enVie(s, b)) { assert.ok(QUETES[id].zone === 'foret' || id === 'c8', id); R.prendQuete(s, id); attend(s, PAS); assert.ok(enVie(s, b), id); R.abandonneQuete(s, id); attend(s, PAS); }
      const w = enVie(s, b);
      if (!w) { jamais.push(id); continue; }
      va(s, { x: w.homeX, z: w.homeZ }, 4);
      abat(s, w);
      assert.ok(R.prendQuete(s, id).ok, id);
      assert.equal(s.quetes.encours[id].compte[i], 0);
      // il se tient à l'endroit exact où elle vit, sans bouger
      let t = 0;
      for (; t < 40 && !enVie(s, b); t += 0.5) attend(s, 0.5);
      assert.ok(t < 15, `${id} : ${b.unique || b.espece} ne revient pas`);
      for (let k = 0; k < i; k++) if (['activer', 'atteindre'].includes(QUETES[id].buts[k].type)) while (!R.butsDe(s, id)[k].fait) unPas(s, id, k);
      if (!R.butsDe(s, id)[i].ferme) { abat(s, enVie(s, b)); assert.equal(s.quetes.encours[id].compte[i], 1, id); }
      accomplit(s, id);
    }
    assert.deepEqual(jamais, ['g1', 'c8'], 'le cerf de Colin et le capitaine ne sont là que pendant leur quête');
  });

  test('tuer le chef pendant que la quête attend autre chose d’abord', () => {
    const s = veille('f12'), b = QUETES.f12.buts[1];
    R.prendQuete(s, 'f12'); attend(s, PAS);
    abat(s, enVie(s, b));
    assert.deepEqual(s.quetes.encours.f12.compte, [0, 0]);
    accomplit(s, 'f12');
  });

  test('rien à ramasser ni à toucher avant qu’on nous l’ait demandé, sauf les pages, qui comptent ensuite', () => {
    for (const zone of ZONES_TOUTES) {
      const s = partie({ zone, niveau: 15, veilleuses: ZONES_TOUTES, ouvert: true });
      assert.ok(s.objetsSol.every((o) => o.page));
      assert.equal(s.monde.points.length, 0);
      for (const o of s.objetsSol.slice()) { va(s, o); appuie(s, 'objet', o.uid); }
      assert.equal(s.objetsSol.length, 0);
    }
    // les neuf pages d'abord, l'histoire ensuite : les deux quêtes sont prêtes dès qu'on les prend
    for (const id of ['m3', 'c18']) {
      const s = veille(id, { quetes: { faites: avant(id), pages: [1, 2, 3, 4, 5, 6, 7, 8, 9] } });
      assert.ok(R.prendQuete(s, id).ok);
      assert.ok(R.estPrete(s, id), id);
      assert.ok(R.update(s, {}, PAS).some((e) => e.type === 'quete_prete'));
      rends(s, id);
    }
  });

  test('quitter la zone au milieu : ce qui est compté le reste, ce qui est pris ne revient pas, le reste attend', () => {
    for (const id of ORDRE_QUETES) {
      const q = QUETES[id], i = q.buts.findIndex((b) => (b.n || 1) > 1);
      if (i < 0) continue;
      let s = veille(id, { zone: zoneDuBut(q, q.buts[i]) });
      R.prendQuete(s, id); attend(s, PAS);
      for (let k = 0; k < i; k++) while (!R.butsDe(s, id)[k].fait && !R.butsDe(s, id)[i].fait && R.butsDe(s, id)[i].ferme) unPas(s, id, k);
      for (let k = 0; k < 30 && !s.quetes.encours[id].compte[i]; k++) unPas(s, id, i);
      const note = JSON.stringify(s.quetes.encours[id].compte), ici = s.zone, sol = s.objetsSol.length;
      for (const z of [...ZONES_TOUTES.filter((x) => x !== ici), ici]) { range(s, z); attend(s, 0.5); assert.ok(R.suivi(s).find((x) => x.id === id)?.ou, `${id} : plus de repère depuis ${z}`); }
      assert.equal(JSON.stringify(s.quetes.encours[id].compte), note, id);
      assert.equal(s.objetsSol.length, sol, id);
      s = accomplit(s, id);
    }
  });

  test('l’histoire seule, en refusant tout le reste : chacun est là quand il le faut, dans n’importe quel ordre', () => {
    // logique seulement : on rend des quêtes au hasard, et on vérifie que personne ne manque jamais
    const des = R.createRng(12), s = partie({ niveau: 15, veilleuses: ZONES_TOUTES });
    for (let tour = 0; tour < 60; tour++) {
      const seule = tour < 3, voulues = seule ? histoire : ORDRE_QUETES.filter((id) => QUETES[id].histoire || des.next() < 0.6);
      s.quetes.faites = []; s.camp.grade = 0;
      for (;;) {
        while (R.promotionPrete(s)) s.camp.grade++;
        const l = voulues.filter((id) => R.disponible(s, id));
        if (!l.length) break;
        for (const id of l) {
          const { donneur, rend, buts } = QUETES[id], la = (p, quand) => assert.ok(R.placePnj(s, p), `${id}, ${quand} : ${p} n’est nulle part après ${s.quetes.faites}`);
          la(donneur, 'pour la proposer');
          // chacun à son heure : celui qu'on cherche n'est là qu'une fois la quête prise, et bouge à mesure qu'elle avance
          buts.forEach((b, i) => {
            s.quetes.encours[id] = { compte: buts.map((o, k) => (k < i ? o.n || 1 : 0)) };
            if (b.pnj && b.pnj !== 'vaur') la(b.pnj, `but ${i + 1}`);
          });
          s.quetes.encours[id] = { compte: buts.map((b) => b.n || 1) };
          la(rend, 'pour la rendre');
          delete s.quetes.encours[id];
        }
        const suite = R.prochainPas(s);
        assert.ok(suite && Number.isFinite(suite.x), 'plus personne à aller voir');
        s.quetes.faites.push(des.pick(l));
      }
      assert.ok(s.quetes.faites.includes('c9'), `bloqué après ${s.quetes.faites}`);
    }
  });
});

describe('changer d’avis', () => {
  test('refuser : la quête reste proposée, aussi longtemps qu’on veut', () => {
    let s = partie();
    for (let k = 0; k < 4; k++) {
      va(s, R.placePnj(s, 'tancrede'), 3);
      const { dialogue: d } = appuie(s, 'pnj', 'tancrede');
      assert.deepEqual(d.proposees, ['f1']);
      assert.ok(d.repliques[0]);
      attend(s, 5);
      if (k === 2) s = rouvre(s);
    }
    assert.equal(R.marqueur(s, 'tancrede'), 'nouvelle');
    assert.ok(R.prendQuete(s, 'f1').ok);
  });

  test('abandonner au milieu, reprendre, finir : chacune des quêtes, même la Veilleuse déjà rallumée', () => {
    for (const id of ORDRE_QUETES) {
      const s = veille(id);
      R.prendQuete(s, id); attend(s, PAS);
      const max = QUETES[id].buts.reduce((a, b) => a + (b.n || 1), 0);
      // presque jusqu'au bout : c'est le pire moment pour changer d'avis
      for (let k = 0; k < max * 3 && !R.estPrete(s, id); k++) unPas(s, id, butOuvert(s, id));
      assert.ok(R.abandonneQuete(s, id).ok, id);
      attend(s, 0.3);
      assert.ok(!R.suivi(s).some((x) => x.id === id));
      assert.ok(R.prendQuete(s, id).ok, `${id} ne se reprend pas`);
      accomplit(s, id);
      rends(s, id);
      assert.equal(new Set(s.veilleuses).size, s.veilleuses.length, id);
    }
  });

  test('appuyer deux fois : une quête ne se prend, ne se rend et ne se paie qu’une fois', () => {
    const s = veille('f2');
    assert.ok(R.prendQuete(s, 'f2').ok && !R.prendQuete(s, 'f2').ok);
    accomplit(s, 'f2');
    s.sac.length = 0;
    const ev = [];
    range(s, 'foret'); va(s, R.placePnj(s, 'brune'), 3);
    const a = R.rendQuete(s, 'f2', 2), b = R.rendQuete(s, 'f2', 0);
    ev.push(...attend(s, PAS));
    assert.ok(a.ok && !b.ok && b.reason);
    assert.equal(ev.filter((e) => e.type === 'xp' && e.source === 'quete').length, 1);
    assert.equal(s.sac.length, 1);
    assert.equal(s.quetes.faites.filter((x) => x === 'f2').length, 1);
  });

  test('deux quêtes attendent la même personne : elle dit les deux choses, l’une après l’autre', () => {
    let vus = 0;
    for (const p of ['tancrede', 'hermance', 'brune', 'perrine']) {
      const l = ORDRE_QUETES.filter((id) => QUETES[id].buts.some((b) => b.type === 'parler' && b.pnj === p));
      if (l.length < 2) continue;
      const encours = Object.fromEntries(l.map((id) => [id, { compte: QUETES[id].buts.map((b) => (b.pnj === p ? 0 : b.n || 1)) }]));
      const faites = [...new Set(l.flatMap(avant))].filter((k) => !l.includes(k)), s = partie({ zone: zoneDuPnj(p), niveau: 15, veilleuses: ZONES_TOUTES, quetes: { faites, encours } });
      const dits = [];
      for (let k = 0; k < l.length; k++) { va(s, R.placePnj(s, p), 3); assert.equal(R.marqueur(s, p), 'prete'); const { dialogue: d } = appuie(s, 'pnj', p); dits.push(d.ecoute); vus++; }
      assert.deepEqual(dits.sort(), l.slice().sort(), p);
      const { dialogue: d } = appuie(s, 'pnj', p);
      assert.equal(d.ecoute, null, 'encore une fois : il n’a plus rien de neuf');
      assert.ok(d.repliques[0]);
    }
    assert.ok(vus >= 5);
  });

  test('changer de spécialisation, même en plein sort : les points reviennent, tout se lance encore', () => {
    for (const classe in R.CLASSES) {
      const [a, b] = R.CLASSES[classe].specialisations, sA = R.SPECIALISATIONS[a].signature, sB = R.SPECIALISATIONS[b].signature;
      const s = partie({ classe, niveau: 12, spe: a });
      R.prendQuete(s, 'f1');
      for (const t of Object.values(R.TALENTS)) while (R.prendTalent(s, t.id).ok);
      assert.equal(s.hero.points, 0);
      const w = R.poseMob(s, 'loup', s.hero.x, s.hero.z + 6, { niveau: 1 });
      for (const x of s.mobs) if (x !== w) x.mode = 'dead';
      R.selectTarget(s, w.id); R.basculeAttaque(s, true);
      R.castSpell(s, sA);
      R.update(s, {}, PAS);
      Object.assign(s.hero, { x: 0, z: 0, inCombat: false });
      vide(s);
      assert.ok(R.choisisSpe(s, b).ok, classe);
      const h = s.hero;
      assert.ok(h.sorts.includes(sB) && !h.sorts.includes(sA));
      assert.equal(h.points + R.pointsDepenses(h), 11, 'aucun point perdu');
      attend(s, 4);
      for (const id of h.sorts) {
        vide(s);
        const o = R.poseMob(s, 'cerf', h.x + Math.sin(h.yaw) * 8, h.z + Math.cos(h.yaw) * 8, { niveau: 15 });
        R.selectTarget(s, o.id); R.basculeAttaque(s, true);
        h.cds[id] = 0; h.queued = h.incante = h.blow = h.whirl = h.charge = h.bond = null;
        R.castSpell(s, id);
        attend(s, 2.5);
        assert.ok(Number.isFinite(h.hp) && Number.isFinite(h.x), id);
      }
      vide(s); attend(s, 8);
      for (const t of Object.values(R.TALENTS)) while (R.prendTalent(s, t.id).ok);
      const t = rouvre(s);
      assert.deepEqual([t.hero.spe, t.hero.talents, t.hero.points], [b, h.talents, h.points]);
      assert.ok(t.quetes.encours.f1);
    }
  });

  test('ne jamais choisir de spécialisation : on joue quand même jusqu’au niveau 15', () => {
    const s = partie({ classe: 'mage' });
    while (s.hero.niveau < 15) R.gagneXp(s, 400, 'quete');
    attend(s, PAS);
    assert.equal(s.hero.spe, null);
    assert.equal(R.barreSorts(s).length, 6);
    assert.equal(R.barreSorts(s)[5].id, null);
    assert.ok(R.choisisSpe(rouvre(s), 'givre').ok);
  });
});

describe('mourir', () => {
  const chefs = Object.values(ZONES).flatMap((z) => z.meutes.filter((m) => m.rang === 'chef' || m.espece === 'chef_brigand').map((m) => [z.id, m]));
  const demande = { chef_brigand: 'f5', croc_gris: 'f8', roi_vesse: 'm8', vouivre: 'c7', capitaine: 'c8' };

  test('en plein duel : rien n’est perdu, le chef rentre chez lui, guéri, et l’on peut y retourner', () => {
    for (const [, m] of chefs) {
      const id = demande[m.espece], s = veille(id);
      R.prendQuete(s, id); attend(s, PAS);
      const w = enVie(s, m), h = s.hero, compte = JSON.stringify(s.quetes.encours[id].compte);
      va(s, { x: w.x + 4, z: w.z }, 4);
      for (let t = 0; t < 30 && w.mode !== 'chase'; t++) attend(s, 0.5);
      assert.equal(w.mode, 'chase', w.nom);
      // presque vaincu : dernière phase, renforts appelés, formes au sol
      hurtMob(s, w, Math.round(w.maxHp * 0.8), 'auto');
      attend(s, 6);
      h.xp = 7;
      hurtHero(s, 1e6, w, 'technique');
      attend(s, 0.5, false);
      assert.ok(!h.alive && R.interactionProche(s) === null && R.interagit(s).ok === false);
      assert.ok(R.revive(s));
      assert.equal(R.revive(s), false, 'deux fois de suite : rien de plus');
      assert.ok(s.map.estRefuge(h.x, h.z) && h.hp === h.maxHp && h.xp === 7 && h.niveau === QUETES[id].niveau);
      attend(s, 30, false);
      assert.ok(h.alive && !h.inCombat && !s.duel && !s.annonces.length, w.nom);
      assert.ok(['idle', 'wander'].includes(w.mode) && w.hp === w.maxHp && w.phase === 0, `${w.nom} : ${w.mode}`);
      assert.deepEqual(s.mobs.filter((o) => o.renfort && o.mode !== 'dead').map((o) => `${o.espece} ${o.mode} ${o.modeT.toFixed(1)}`), [], `${w.nom} : les renforts sont repartis`);
      assert.equal(JSON.stringify(s.quetes.encours[id].compte), compte);
      accomplit(s, id);
    }
  });

  test('en même temps que le chef : sa mort compte', () => {
    const s = veille('f8'), h = s.hero;
    R.prendQuete(s, 'f8'); attend(s, PAS);
    const w = enVie(s, { espece: 'croc_gris' });
    va(s, { x: w.x + 3, z: w.z }, 4);
    w.effets.brule = { parSeconde: 1e7, intervalle: 0.5, nextTick: 0.1, t: 3, k: 1 };
    hurtHero(s, 1e6, w, 'morsure');
    assert.ok(!h.alive);
    // le héros tombe d'abord : le loup rentre, et ne brûle plus. L'inverse, dans la même image :
    R.revive(s); attend(s, 1);
    va(s, { x: w.x + 3, z: w.z }, 4);
    hurtMob(s, w, 1e7, 'auto'); hurtHero(s, 1e6, null, 'zone');
    attend(s, PAS, false);
    assert.ok(!h.alive);
    assert.equal(s.quetes.encours.f8.compte[1], 1);
    assert.equal(s.quetes.encours.f8.compte[2], 1);
    const niveau = h.niveau, xp = h.xp;
    R.revive(s);
    assert.deepEqual([h.niveau, h.xp], [niveau, xp]);
    accomplit(s, 'f8');
  });

  test('mort, on ferme le jeu : on se relève au refuge de la même zone', () => {
    const s = veille('c3');
    R.prendQuete(s, 'c3');
    va(s, ZONES.cols.meutes[6], 5);
    hurtHero(s, 1e6, null); attend(s, 0.2, false);
    const t = rouvre(s);
    assert.ok(t.hero.alive && t.zone === 'cols' && t.map.estRefuge(t.hero.x, t.hero.z) && t.quetes.encours.c3);
  });
});

describe('le sac plein', () => {
  /** Le temps qu'il faut au butin d'un monstre pour disparaître, au calme. */
  const dixMinutes = (s) => { vide(s); for (let t = 0; t < BUTIN.duree + 60; t += 0.5) R.update(s, {}, 0.5); };
  const remplit = (s) => { s.sac = Array.from({ length: SAC.places }, () => R.nouvelObjet(s, 'col_cuir', 3)); };

  test('une récompense attend à nos pieds : ni le temps, ni un voyage, ni fermer le jeu ne l’emportent', () => {
    for (const id of ['f1', 'f3', 'm8', 'c9']) {
      let s = veille(id);
      R.prendQuete(s, id); attend(s, PAS);
      remplit(s);                                     // les objets de quête ne prennent pas de place : on la finit quand même
      accomplit(s, id);
      const zone = zoneDuPnj(QUETES[id].rend);
      range(s, zone);
      const r = rends(s, id, 0);
      assert.equal(r.auSol, true);
      assert.equal(s.sac.length, SAC.places);
      const la = (x) => x.butins.find((b) => b.objets.some((o) => o.base === r.objets[0].base && o.score === r.objets[0].score && o.rarete === r.objets[0].rarete));
      assert.ok(la(s), id);
      dixMinutes(s);
      assert.ok(la(s), 'il attend le temps qu’il faut');
      s = rouvre(s);
      assert.ok(la(s), 'en rouvrant le jeu');
      range(s, zone === 'foret' ? 'marais' : 'foret');
      s = rouvre(s);
      range(s, zone);
      const b = la(s);
      assert.ok(b, 'en rouvrant le jeu depuis une autre zone');
      // le sac toujours plein : on le dit, et on ne perd rien
      const nav = navDe(s.map);
      let vu = 0;
      for (let a = 0; a < 16; a++) for (const d of [0.4, 1.6, 2.7]) {
        const c = nav.pres(b.x + Math.sin(a * 0.4) * d, b.z + Math.cos(a * 0.4) * d, 0.8);
        if (c < 0) continue;
        s.hero.x = nav.x(c); s.hero.z = nav.z(c); R.update(s, {}, PAS);
        if (R.interactionProche(s)?.type === 'butin') vu++;
      }
      assert.ok(vu > 0, `${id} : impossible à ramasser, quelqu’un ou quelque chose est toujours plus près`);
      for (let a = 0; a < 48; a++) {
        const c = nav.pres(b.x + Math.sin(a * 0.4) * (a % 3 + 0.5), b.z + Math.cos(a * 0.4) * (a % 3 + 0.5), 0.8);
        if (c >= 0) { s.hero.x = nav.x(c); s.hero.z = nav.z(c); R.update(s, {}, PAS); if (R.interactionProche(s)?.type === 'butin') break; }
      }
      assert.equal(R.interagit(s).code, 'sac_plein');
      R.jeter(s, s.sac[0].uid);
      assert.ok(R.interagit(s).ok);
      assert.equal(s.sac.at(-1).score, r.objets[0].score);
      const uids = [...s.sac, ...Object.values(s.equipement)].filter(Boolean).map((o) => o.uid);
      assert.equal(new Set(uids).size, uids.length);
      assert.equal(la(s), undefined, 'une seule fois');
    }
  });

  test('un coffre rare aussi ; le butin d’un monstre, lui, finit par disparaître', () => {
    let s = partie({ niveau: 4, ouvert: true });
    remplit(s);
    const c = s.coffres.find((o) => o.rare);
    va(s, c); appuie(s, 'coffre', c.id);
    s = rouvre(s);
    assert.equal(s.butins.reduce((n, b) => n + b.objets.length, 0), 2);
    s.butins.push({ id: 900, x: 0, z: 0, t: 0, objets: [R.nouvelObjet(s, 'col_cuir', 3)] });
    dixMinutes(s);
    assert.ok(!s.butins.some((b) => b.id === 900));
    assert.equal(s.butins.reduce((n, b) => n + b.objets.length, 0), 2);
  });

  test('des butins abîmés dans une sauvegarde ne gênent rien', () => {
    for (const x of [null, 3, 'a', { foret: 4 }, { foret: [null, {}, { x: 1, z: 2 }, { x: 1, z: 2, objets: [null, { base: 'zz' }, { base: 'col_cuir', score: 'a' }] }] }]) assert.equal(partie({ butins: x }).butins.length, 0);
    const bon = { x: 1, z: 2, t: 'x', objets: [{ base: 'col_cuir', score: 4, rarete: 'commun' }] };
    assert.equal(partie({ butins: { foret: [bon, { ...bon, x: 1e999 }], lune: [bon] } }).butins.length, 1);
    // la récompense posée d'abord, trente dépouilles ensuite : c'est elle qu'on garde
    const s = partie({ niveau: 3 });
    remplit(s);
    R.donneObjet(s, R.nouvelObjet(s, 'col_cuir', 99, 'legendaire'));
    for (let k = 0; k < 30; k++) s.butins.push({ id: 500 + k, x: k, z: 9, t: k, objets: [R.nouvelObjet(s, 'col_cuir', 3)] });
    const t = rouvre(s);
    assert.ok(t.butins.length === BUTIN.gardes && t.butins[0].garde && t.butins[0].objets[0].score === 99);
    assert.deepEqual(rouvre(t).butins.map((b) => [b.x, b.garde, b.objets[0].score]), t.butins.map((b) => [b.x, b.garde, b.objets[0].score]));
  });
});

describe('aller trop loin, trop tôt', () => {
  test('sans équipement et trop faible : il reste toujours à faire, à gagner, et un chemin de retour', () => {
    for (const zone of ['marais', 'cols']) for (const niveau of [1, 5]) {
      const faites = zone === 'cols' ? avant('c1') : avant('m2');
      let s = partie({ zone, niveau, veilleuses: feux(faites), quetes: { faites } });
      for (const e of R.EMPLACEMENTS) R.retirer(s, e);
      assert.ok(s.hero.maxHp > 0 && Number.isFinite(s.hero.force));
      const t = ZONES[zone].tableau;
      va(s, t, 3);
      assert.equal(R.quetesDuPnj(s, t.id).proposees.length, 2, 'le tableau propose toujours deux contrats');
      const k = R.quetesDuPnj(s, t.id).proposees[0], xp = R.recompenseDe(s, k).xp;
      assert.ok(R.prendQuete(s, k).ok && xp > 0);
      s = accomplit(s, k);
      range(s, zone); va(s, t, 3);
      const n0 = s.hero.niveau;
      assert.ok(R.rendQuete(s, k).ok && (s.hero.niveau > n0 || s.hero.xp > 0));
      attend(s, PAS);
      assert.equal(R.quetesDuPnj(s, t.id).proposees.length, 2);
      // la porte du retour n'est jamais fermée
      const p = ZONES[zone].passages.find((x) => x.vers === (zone === 'cols' ? 'marais' : 'foret'));
      vide(s); attend(s, 8);
      va(s, p, 3); appuie(s, 'passage', p.vers);
      assert.equal(s.zone, p.vers);
    }
  });

  // dans l'histoire, on rencontre chaque chef un niveau plus bas que lui, et l'équipement a un peu de retard : c'est là qu'il faut les mesurer
  test('un chef, un niveau trop tôt : dur pour un joueur maladroit, jamais un mur ; un habitué passe', () => {
    for (const [espece, niveauMob, classe, spe] of [['croc_gris', 5, 'soldat', null], ['roi_vesse', 10, 'soldat', 'rempart'], ['roi_vesse', 10, 'soldat', 'lame'], ['capitaine', 15, 'soldat', 'lame']]) {
      const o = { classe, spe, niveau: niveauMob - 1, espece, niveauMob, score: R.scoreAttendu(niveauMob - 1) - 3 };
      const lui = mesure({ ...o, joueur: MALADROIT }, 16).gagne, habitue = mesure({ ...o, joueur: JOUEUR }, 8).gagne;
      assert.ok(lui >= 0.25, `${espece}, ${spe || classe} : le maladroit gagne ${Math.round(lui * 100)} % du temps`);
      assert.ok(habitue >= 0.7, `${espece}, ${spe || classe} : l’habitué gagne ${Math.round(habitue * 100)} % du temps`);
    }
  });

  test('aucune quête ni aucune porte ne demande un niveau', () => {
    for (const id of ORDRE_QUETES) { const faites = avant(id), s = partie({ zone: 'foret', quetes: { faites } }); assert.ok(R.disponible(s, id), id); }
  });
});

describe('avoir de quoi manger', () => {
  // la vie ne remonte pas seule : le pire joueur (il n'évite aucune attaque annoncée, et mange trop tôt) ne doit jamais rester longtemps blessé sans rien à manger
  // la graine 3 du soldat est la plus dure de celles qu'on a mesurées ; le dernier ne parle pas une seule fois au marchand
  // (pour situer : si les monstres ne laissaient rien et qu'un repas coûtait 200 pièces, il passerait 15 % de son temps à sec)
  for (const [classe, spe, graine, sansMarchand] of [['soldat', 'lame', 3], ['mage', 'givre', 1], ['soldat', 'lame', 1, true]]) {
    test(`un débutant dans la première zone, ${classe}${sansMarchand ? ' qui n’achète et ne vend rien' : ''} : jamais à sec bien longtemps, et l’histoire se finit`, () => {
      const r = joueZone('foret', { classe, spe, graine, joueur: 'debutant', annexes: 'moitie', sansMarchand }), v = r.vivres.foret, dit = JSON.stringify(v);
      assert.ok(v.manges >= 3, `il a eu besoin de manger : ${dit}`);
      assert.ok(v.secMax < 150, `${Math.round(v.secMax)} s de suite blessé, sans rien à manger : ${dit}`);
      assert.ok(v.secT < v.temps * 0.1, `${Math.round(v.secT)} s en tout, sur ${Math.round(v.temps)} : ${dit}`);
      assert.ok(r.morts <= 5, `${r.morts} morts : ${dit}`);
      if (sansMarchand) return;
      assert.ok(v.pauvre <= 1, `ni repas ni pièces : ${dit}`);
      assert.ok(v.restantes >= v.gagnees * 0.1 && v.repas >= 2, `il lui reste une part de ses pièces, et de quoi manger pour la suite : ${dit}`);
    });
  }
});

describe('la fin de l’histoire', () => {
  test('Aubin Vaur n’est dans la cour que quand Lise nous envoie l’arrêter ; arrêté, il ne s’y bat plus, même en rouvrant le jeu', () => {
    let s = veille('c8');
    const la = () => s.mobs.filter((w) => w.espece === 'capitaine' && w.mode !== 'dead').length;
    assert.equal(la(), 0, 'on ne peut pas le battre par hasard, avant que l’histoire y arrive');
    R.prendQuete(s, 'c8'); attend(s, 1);
    assert.equal(la(), 1, 'il est là dès qu’on nous le demande');
    s = rouvre(s); attend(s, 0.5);
    assert.equal(la(), 1, 'et quand on rouvre le jeu');
    accomplit(s, 'c8');
    assert.ok(s.mobs.some((w) => w.espece === 'capitaine' && w.mode === 'dead'), 'il tombe sous nos yeux, il ne s’efface pas');
    s = rouvre(s); attend(s, 0.5);
    assert.equal(la(), 0, 'la quête est finie, pas encore rendue');
    rends(s, 'c8'); attend(s, 0.5);
    assert.ok(s.pnj.some((p) => p.id === 'vaur'));
    s = rouvre(s); attend(s, 0.5);
    range(s, 'marais'); range(s, 'cols'); attend(s, 0.5);
    assert.equal(la(), 0);
    // on a changé d'avis, puis on la reprend : il est de nouveau là
    s = veille('c8'); R.prendQuete(s, 'c8'); accomplit(s, 'c8'); R.abandonneQuete(s, 'c8'); s = rouvre(s); attend(s, 0.5);
    assert.equal(la(), 0);
    va(s, ZONES.cols.pnj.findLast((p) => p.id === 'lise'), 2); R.prendQuete(s, 'c8'); attend(s, 0.5); assert.equal(la(), 1);
  });
});

describe('n’importe quoi', () => {
  // des doigts qui appuient partout, dans tous les ordres : rien ne casse, rien ne se bloque
  test('trois joueurs qui font n’importe quoi, dans les trois zones', () => {
    ZONES_TOUTES.forEach((zone, g) => {
      const des = R.createRng(40 + g), faites = zone === 'foret' ? ['f1'] : zone === 'marais' ? avant('m5') : avant('c6'), niveau = [2, 8, 13][g], classe = Object.keys(R.CLASSES)[g];
      let s = partie({ zone, classe, niveau, spe: R.CLASSES[classe].specialisations[0], veilleuses: feux(faites), quetes: { faites } });
      const input = { avance: 0, cote: 0, tourne: 0 }, pnjs = Object.values(ZONES).flatMap((z) => [...z.pnj.map((p) => p.id), z.tableau.id]);
      const actions = [
        () => { input.avance = des.range(-1, 1); input.cote = des.range(-1, 1); input.tourne = des.range(-1, 1); },
        () => R.castSpell(s, des.pick(s.hero.sorts)), () => R.castSpell(s, des.pick(s.hero.sorts)), () => R.cycleTarget(s),
        () => R.interagit(s), () => R.revive(s), () => s.sac.length && R.equiper(s, des.pick(s.sac).uid), () => s.sac.length > 5 && R.jeter(s, des.pick(s.sac).uid),
        () => { const l = ORDRE_QUETES.filter((id) => R.disponible(s, id)); if (l.length) R.prendQuete(s, des.pick(l)); },
        () => { for (const id of Object.keys(s.quetes.encours)) R.rendQuete(s, id, des.int(-2, 5)); },
        () => { const l = Object.keys(s.quetes.encours); if (l.length > 4) R.abandonneQuete(s, des.pick(l)); if (l.length) R.epingle(s, des.pick(l)); },
        () => R.dialogue(s, des.pick(pnjs)),
        () => { const w = s.mobs.length && des.pick(s.mobs); if (w) { const p = R.collide(s.map, { x: w.x + 3, z: w.z }, 0.45); s.hero.x = p.x; s.hero.z = p.z; } },
        () => { const o = des.pick([...s.objetsSol, ...s.monde.points, ...s.coffres, ...ZONES[s.zone].passages, ...s.pnj]); s.hero.x = o.x + 1; s.hero.z = o.z; R.update(s, {}, PAS); R.interagit(s); },
        () => { const w = s.mobs.length && des.pick(s.mobs); if (w && w.mode !== 'dead') hurtMob(s, w, des.int(1, w.maxHp), 'auto'); },
        () => { const t = Object.values(R.TALENTS); R.prendTalent(s, des.pick(t).id); if (des.next() < 0.1) R.rendTalents(s); if (des.next() < 0.2) R.choisisSpe(s, des.pick(R.CLASSES[classe].specialisations)); },
        () => { if (des.next() < 0.5) s = R.reprend(R.sauvePartie(s)); },
        () => { R.retirer(s, des.pick(R.EMPLACEMENTS)); },
        () => R.promeut(s), () => R.choisitCamp(s, des.pick(['rempart', 'couleur', 'soupe']), des.pick([...R.REMPARTS, ...R.COULEURS]).id),
        () => { const r = des.pick(ZONES.foret.relais).id, c = R.choixRelais(s, r); if (c?.choix.length) R.agitRelais(s, r, des.pick(c.choix).code); },
      ];
      for (let k = 0; k < 2500; k++) {
        des.pick(actions)();
        for (let n = des.int(1, 12); n > 0; n--) R.update(s, input, PAS);
        const h = s.hero;
        assert.ok([h.x, h.z, h.yaw, h.hp, h.xp].every(Number.isFinite) && h.hp >= 0 && h.hp <= h.maxHp && h.alive === h.hp > 0, `coup ${k}`);
        assert.ok(s.sac.length <= SAC.places && new Set(s.veilleuses).size === s.veilleuses.length);
        for (const x of R.suivi(s)) assert.ok(x.ou && Number.isFinite(x.ou.x) && x.ou.nom, `coup ${k} : ${x.id} sans repère`);
        const qui = Object.values(s.camp.relais).filter((q) => q !== 'lanterne');
        assert.ok(Object.keys(s.camp.relais).length <= R.CAMP.lanternes && new Set(qui).size === qui.length, `coup ${k} : ${JSON.stringify(s.camp.relais)}`);
        assert.equal(new Set(s.pnj.map((p) => p.id)).size, s.pnj.length, `coup ${k} : quelqu’un est à deux endroits`);
        for (const w of s.mobs) assert.ok(Number.isFinite(w.x) && Number.isFinite(w.hp), w.nom);
      }
      // et l'histoire va toujours au bout
      s = R.reprend(R.sauvePartie(s));
      for (let garde = 0; !s.quetes.faites.includes('c9'); garde++) {
        assert.ok(garde < 30);
        const id = histoire.find((q) => s.quetes.encours[q] || R.disponible(s, q));
        assert.ok(id, `bloqué après ${s.quetes.faites}`);
        if (!s.quetes.encours[id]) R.prendQuete(s, id);
        accomplit(s, id); rends(s, id); monteEnGrade(s); s.sac.length = 0;
      }
    });
  });
});
