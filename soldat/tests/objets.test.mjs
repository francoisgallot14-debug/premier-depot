// Vérifie l'équipement, le butin, le sac, le personnage et la sauvegarde.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, createMap, createRng, update, selectTarget, basculeAttaque, castSpell, revive, spellStatus, getTarget, targetDistance,
  poseMob, creeMobs, recalcule, tireObjet, donneObjet, nouvelObjet, puissanceDe, scoresDe, forcesDe, effetObjet, scoreAttendu, peutPorter, nomObjet, scoreNormal,
  SOLDAT, LOUP, BUTIN, SAC, EQUIPEMENT_DEPART, RAISONS, RARETES, RANGS, CLASSES, PROGRESSION, ZONES,
  EMPLACEMENTS, NOMS_EMPLACEMENTS, ENSEMBLES, OBJETS, baseDe, avecArticle, scoreGlobal, rangeEquipement,
  equiper, retirer, jeter, comparer, butinProche, ramasser,
  RACES, RUBRIQUES, personnageParDefaut, hasard, valide, nettoieNom, trouveChoix,
  sauve, charge, VERSION_SAUVEGARDE, XP_NIVEAUX,
} from '../src/core/index.js';
import { vide } from './balance.mjs';

const MAP = createMap(7), NO = { avance: 0, tourne: 0 }, DT = 1 / 60;
const catalogue = Object.values(OBJETS);
const objet = (base, score = 8, uid) => ({ uid, base, score, rarete: 'commun' });

/** Une partie sans loups. */
function calme(opts = {}) {
  const s = createGame({ seed: 3, map: MAP, ...opts });
  return vide(s);
}
/** Une partie avec un seul loup, posé où l'on veut, qu'un rien suffit à tuer. */
function unLoup(seed, x = 0, z = 2, map = MAP) {
  const s = createGame({ seed, map });
  vide(s);
  const w = poseMob(s, 'loup', x, z, { niveau: 1 });
  Object.assign(w, { mode: 'idle', modeT: 1e9, hp: 1, biteCd: 1e9, bleed: { t: 5, nextTick: 0 } });
  return s;
}
/** Change la table de butin des loups le temps d'une vérification. */
function avecTable(table, f) {
  const avant = { ...LOUP.butin };
  Object.assign(LOUP.butin, table);
  try { return f(); } finally { Object.assign(LOUP.butin, avant); }
}
const sacPlein = () => Array.from({ length: SAC.places }, (_, i) => objet('gants_cuir', 6, i + 100));
const poseButin = (s, x, z, ...objets) => {
  const b = { id: s.prochainButin++, x, z, objets: objets.map((o) => ({ ...o, uid: s.prochainUid++ })), t: 0 };
  s.butins.push(b);
  return b;
};
const types = (ev) => ev.map((e) => e.type);

describe('catalogue', () => {
  test('11 emplacements dans l’ordre ; chaque classe a ses trois ensembles, et son arme', () => {
    assert.deepEqual(EMPLACEMENTS, ['tete', 'cou', 'epaules', 'dos', 'torse', 'mains', 'taille', 'jambes', 'pieds', 'arme', 'bouclier']);
    for (const e of EMPLACEMENTS) {
      assert.ok(NOMS_EMPLACEMENTS[e], e);
      for (const c of Object.values(CLASSES)) for (const ens of c.armures) {
        const pour = catalogue.filter((o) => o.emplacement === e && o.ensemble === ens && peutPorter(c.id, o));
        assert.equal(pour.length, e === 'bouclier' && !c.bouclier ? 0 : 1, `${c.id} / ${e} / ${ens}`);
      }
    }
    for (const c of Object.values(CLASSES)) {
      const armes = catalogue.filter((o) => o.emplacement === 'arme' && peutPorter(c.id, o));
      assert.ok(armes.every((o) => o.famille === c.arme) && armes.length >= 5, c.id);
      assert.ok(c.depart.every((id) => peutPorter(c.id, id)), `${c.id} : départ`);
      assert.ok(catalogue.filter((o) => o.ensemble === 'legende' && peutPorter(c.id, o)).length >= 4, `${c.id} : légendes`);
    }
    assert.ok(!catalogue.some((o) => o.classes && !o.classes.length), 'tout objet peut être porté par quelqu’un');
  });
  test('chaque objet a un nom unique, un genre, une phrase, un rang de niveaux ; une légendaire ressemble à une pièce dessinée', () => {
    assert.equal(new Set(catalogue.map((o) => o.nom)).size, catalogue.length);
    for (const [id, o] of Object.entries(OBJETS)) {
      assert.equal(o.id, id);
      for (const cle of ['id', 'nom', 'emplacement', 'ensemble', 'famille', 'classes', 'niveaux', 'comme', 'article', 'genre', 'pluriel', 'texte']) assert.ok(cle in o, `${id}.${cle}`);
      if (o.ensemble === 'legende') assert.ok(OBJETS[o.comme] && OBJETS[o.comme].emplacement === o.emplacement && OBJETS[o.comme].famille === o.famille, id);
      assert.match(id, /^[a-z_]+$/);
      assert.ok(EMPLACEMENTS.includes(o.emplacement) && ENSEMBLES[o.ensemble], id);
      assert.ok(o.nom.length <= 24, `${o.nom} : trop long pour un petit écran`);
      assert.ok(/^\p{Lu}/u.test(o.nom) && /^\p{Lu}.*[^.]\.$/u.test(o.texte) && o.texte.length < 80, id);
      assert.ok(!/['"]/.test(o.nom + o.texte), `${id} : apostrophe droite`);
      assert.ok(['m', 'f'].includes(o.genre) && o.article === (o.pluriel ? 'des' : o.genre === 'f' ? 'une' : 'un'), id);
    }
  });
  test('le nom se glisse dans une phrase', () => {
    assert.equal(avecArticle('cape_laine'), 'une cape de laine');
    assert.equal(avecArticle({ base: 'gants_cuir' }), 'des gants de cuir');
    assert.equal(avecArticle('cape_laine', true), 'la cape de laine');
    assert.equal(avecArticle('bottes_cuir', true), 'les bottes de cuir');
    assert.equal(avecArticle('epee_guet', true), 'l’épée du guet');
    assert.equal(avecArticle('heaume_acier', true), 'le heaume d’acier');
    assert.equal(avecArticle('nimporte'), '');
  });
  test('un identifiant inconnu ne donne rien, même « constructor »', () => {
    for (const id of ['constructor', '__proto__', 'toString', '', 'epee', null, undefined, 3, {}]) assert.equal(baseDe(id), null);
    assert.equal(baseDe({ base: 'casque_cuir' }), OBJETS.casque_cuir);
  });
});

describe('équipement de départ et score', () => {
  test('tenue modeste, score 5, tête, cou, épaules, dos et mains vides', () => {
    const s = createGame({ seed: 7, map: MAP });
    assert.deepEqual(Object.keys(s.equipement), EMPLACEMENTS);
    assert.deepEqual(EMPLACEMENTS.filter((e) => !s.equipement[e]), ['tete', 'cou', 'epaules', 'dos', 'mains']);
    for (const e of EMPLACEMENTS) {
      const o = s.equipement[e];
      if (!o) continue;
      assert.deepEqual([o.score, OBJETS[o.base].ensemble, OBJETS[o.base].emplacement], [5, 'depart', e]);
    }
    assert.equal(EQUIPEMENT_DEPART.pieces.length, 6);
    assert.deepEqual([s.sac, s.butins], [[], []]);
  });
  test('puissance : l’arme en fait un peu moins du tiers, les autres pièces se partagent le reste ; vide = 0, arrondie', () => {
    assert.equal(scoreGlobal(createGame({ seed: 7, map: MAP }).equipement), 3);   // 0,3 × 5 + 0,7 × 5 × 5 / 10 = 3,25
    const tout = Object.fromEntries(EMPLACEMENTS.map((e) => [e, objet('x', 12)]));
    assert.equal(scoreGlobal(tout), 12);
    assert.equal(scoreGlobal({ ...tout, tete: null }), 11);                      // il manque une pièce sur dix : 11,2
    for (const vide of [{}, null, undefined]) assert.equal(scoreGlobal(vide), 0);
  });
  test('deux parties ne partagent jamais leurs objets', () => {
    const a = calme({ sac: [objet('casque_cuir')] });
    const b = createGame({ seed: 3, map: MAP, perso: a.perso, equipement: a.equipement, sac: a.sac, prochainUid: a.prochainUid });
    equiper(b, b.sac[0].uid);
    b.equipement.torse.score = 99; b.perso.nom = 'Autre';
    assert.deepEqual([a.sac.length, a.equipement.tete, a.equipement.torse.score, a.perso.nom], [1, null, 5, 'Soldat']);
  });
});

describe('butin des loups', () => {
  test('mêmes graines, mêmes combats : le butin ne change rien au déroulement', () => {
    const partie = (seed, chance) => avecTable({ chance }, () => {
      const s = createGame({ seed, map: MAP, niveau: 5 }), h = s.hero;
      vide(s);
      for (let i = 0; i < 3; i++) poseMob(s, 'loup', 14 + i, 43, { niveau: 3, camp: 1 });
      h.x = 15; h.z = 34;
      const ev = [];
      for (let t = 0; t < 60; t += DT) {
        if (!getTarget(s)) selectTarget(s, s.mobs.find((w) => w.mode !== 'dead')?.id ?? null);
        if (getTarget(s)) basculeAttaque(s, true);
        for (const id of ['bouclier', 'charge', 'tourbillon', 'entaille']) if (spellStatus(s, id).usable && t > 1) castSpell(s, id);
        const w = getTarget(s);
        if (w && !h.charge) h.yaw = Math.atan2(w.x - h.x, w.z - h.z);
        ev.push(...update(s, { avance: targetDistance(s) > 2 && w ? 1 : 0, tourne: 0 }, DT));
      }
      return { s, ev };
    });
    let morts = 0;
    for (const seed of [1, 2, 3]) {
      const sans = partie(seed, 0), avec = partie(seed, 1);
      assert.equal(avec.s.butins.length, avec.s.kills);
      assert.equal(sans.s.butins.length, 0);
      assert.deepEqual(avec.ev.filter((e) => e.type !== 'loot_drop'), sans.ev);
      assert.deepEqual([avec.s.hero, avec.s.wolves], [sans.s.hero, sans.s.wolves]);
      assert.equal(avec.s.rng.next(), sans.s.rng.next());
      morts += avec.s.kills;
    }
    assert.ok(morts >= 6, `pas assez de combats : ${morts}`);
  });
  test('45 % des loups laissent un objet : utile à ta classe 3 fois sur 4, score autour de 8, une fois sur cinq mieux que commun', () => {
    assert.equal(LOUP.butin.chance, 0.45);
    const scores = {}, raretes = {}, places = new Set(), N = 4000;
    let n = 0, pourMoi = 0;
    for (let seed = 1; seed <= N; seed++) {
      const s = unLoup(seed), ev = update(s, NO, DT);
      assert.equal(s.kills, 1);
      assert.equal(s.butins.length, ev.filter((e) => e.type === 'loot_drop').length);
      if (!s.butins.length) continue;
      const [o, ...reste] = s.butins[0].objets;
      assert.equal(reste.length, 0);
      assert.deepEqual(Object.keys(o), ['uid', 'base', 'score', 'rarete']);
      n++;
      places.add(OBJETS[o.base].emplacement);
      if (peutPorter('soldat', o)) pourMoi++;
      raretes[o.rarete] = (raretes[o.rarete] || 0) + 1;
      if (o.rarete === 'commun') scores[o.score] = (scores[o.score] || 0) + 1;
      assert.ok(['cuir', 'laine'].includes(OBJETS[o.base].ensemble), `${o.base} au niveau 1`);
    }
    assert.ok(Math.abs(n / N - 0.45) < 0.03, `${n} sur ${N}`);
    assert.ok(pourMoi / n > 0.74 && pourMoi / n < 0.9, `utiles : ${pourMoi / n}`);
    assert.ok(raretes.commun / n > 0.7 && raretes.soigne / n > 0.13 && raretes.rare > 10 && !raretes.legendaire, JSON.stringify(raretes));
    assert.deepEqual(Object.keys(scores).map(Number), [4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.ok(scores[8] > scores[6] && scores[6] > scores[4] && scores[8] > scores[10] && scores[10] > scores[12], JSON.stringify(scores));
    assert.equal(places.size, 11);
  });
  test('le score suit le niveau et la rareté ; un élite laisse toujours quelque chose de soigné, un chef deux objets rares ou mieux', () => {
    const s = calme(), moyenne = (o) => { let t = 0; for (let i = 0; i < 300; i++) t += tireObjet(s, o).score; return t / 300; };
    assert.ok(moyenne({ niveau: 5 }) > moyenne({ niveau: 1 }) + 10);
    for (const [r, { bonus }] of Object.entries(RARETES)) assert.ok(Math.abs(moyenne({ niveau: 8, rarete: r }) - scoreNormal(8) - bonus) < 0.8, r);
    for (const [espece, n, permis] of [['chef_brigand', 1, ['soigne', 'rare', 'legendaire']], ['croc_gris', 2, ['rare', 'legendaire']]]) {
      for (let seed = 1; seed < 40; seed++) {
        const g = createGame({ seed, map: MAP });
        vide(g);
        const m = poseMob(g, espece, 0, 3);
        m.hp = 1; m.bleed = { t: 5, nextTick: 0 };
        update(g, NO, DT);
        assert.equal(g.butins[0].objets.length, n, espece);
        assert.ok(g.butins[0].objets.every((o) => permis.includes(o.rarete)), espece);
      }
    }
  });
  test('tireObjet : l’emplacement et la classe demandés ; rien d’impossible', () => {
    const s = calme();
    for (const classe of Object.keys(CLASSES)) for (const emplacement of EMPLACEMENTS) for (const rarete of Object.keys(RARETES)) for (const niveau of [1, 7, 15]) {
      const o = tireObjet(s, { niveau, rarete, emplacement, classe });
      if (emplacement === 'bouclier' && !CLASSES[classe].bouclier) { assert.equal(o, null); continue; }
      assert.ok(peutPorter(classe, o) && OBJETS[o.base].emplacement === emplacement && o.rarete === rarete && nomObjet(o), JSON.stringify([classe, emplacement, rarete, o]));
    }
  });
  test('un objet offert va dans le sac ; sac plein, il est posé aux pieds', () => {
    const s = calme({ sac: sacPlein().slice(1) }), a = tireObjet(s, { niveau: 3 }), b = tireObjet(s, { niveau: 3 });
    assert.equal(donneObjet(s, a).auSol, false);
    assert.equal(donneObjet(s, b).auSol, true);
    assert.deepEqual([s.sac.length, s.butins[0].objets], [30, [b]]);
    assert.equal(donneObjet(s, null).ok, false);
  });
  test('graineButin : même forêt et mêmes monstres, autres objets ; sans elle, toujours les mêmes', () => avecTable({ chance: 1 }, () => {
    const essai = (graineButin) => {
      const s = createGame({ seed: 7, map: MAP, graineButin });
      s.mobs = s.mobs.filter((w) => w.espece === 'loup' && w.rang === 'normal');
      const loups = structuredClone(s.mobs.map((w) => [w.x, w.z, w.maxHp]));
      for (const w of s.mobs) Object.assign(w, { hp: 1, bleed: { t: 5, nextTick: 0 } });
      s.hero.x = s.mobs[0].x; s.hero.z = s.mobs[0].z;
      for (const w of s.mobs) Object.assign(w, { mode: 'chase', homeX: w.x, homeZ: w.z });
      update(s, NO, DT);
      return { loups, objets: s.butins.map((b) => [b.objets[0].base, b.objets[0].score].join()), suite: s.rng.next() };
    };
    const [a, b, c, d] = [essai(), essai(), essai(1766600000000), essai(1766600000001)];
    assert.equal(a.objets.length, a.loups.length);
    assert.ok(a.objets.length > 6);
    assert.deepEqual(a, b);
    assert.notDeepEqual(c.objets, a.objets);
    assert.notDeepEqual(c.objets, d.objets);
    assert.deepEqual([c.loups, c.suite], [a.loups, a.suite]);
  }));
  test('l’événement suit la mort, l’objet est à côté du corps', () => avecTable({ chance: 1 }, () => {
    const s = unLoup(5), w = s.wolves[0], uid = s.prochainUid, ev = update(s, NO, DT);
    const mort = types(ev).indexOf('wolf_death'), e = ev[types(ev).indexOf('loot_drop')], b = s.butins[0];
    assert.ok(mort >= 0 && mort < ev.indexOf(e));
    assert.deepEqual(Object.keys(b), ['id', 'x', 'z', 'objets', 't']);
    assert.deepEqual([e.id, e.x, e.z, e.objets, e.fromId], [b.id, b.x, b.z, b.objets, w.id]);
    assert.equal(b.objets[0].uid, uid);
    assert.equal(s.prochainUid, uid + 1);
    const d = Math.hypot(b.x - w.x, b.z - w.z);
    assert.ok(d > 0.9 && d < 3, `à ${d} m du corps`);
  }));
  test('jamais dans un arbre, un rocher, une souche, un autre butin, ni hors de la forêt', () => avecTable({ chance: 1 }, () => {
    const r = createRng(11), s = unLoup(2), obstacles = [...MAP.trees, ...MAP.rocks, ...MAP.stumps];
    // au hasard, au ras des troncs et des rochers, et tout au bord de la forêt
    const lieux = [
      ...Array.from({ length: 700 }, () => ({ x: r.range(-39, 39), z: r.range(-39, 39) })),
      ...[...MAP.rocks, ...MAP.trees.slice(0, 300)].map((o) => ({ x: o.x + o.r, z: o.z })),
      ...Array.from({ length: 200 }, (_, i) => ({ x: Math.cos(i) * (MAP.radius - 0.5), z: Math.sin(i) * (MAP.radius - 0.5) })),
    ];
    for (const l of lieux) {
      Object.assign(s.hero, { x: l.x + 3, z: l.z });              // les monstres loin du personnage dorment
      Object.assign(s.wolves[0], { x: l.x, z: l.z, homeX: l.x, homeZ: l.z, mode: 'idle', modeT: 1e9, hp: 1, bleed: { t: 5, nextTick: 0 } });
      update(s, NO, DT);
      const b = s.butins.at(-1);
      assert.ok(Math.hypot(b.x, b.z) <= MAP.radius);
      assert.ok(Math.hypot(b.x - l.x, b.z - l.z) < BUTIN.ecart + 3.1);
      for (const o of obstacles) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) >= o.r + BUTIN.marge - 1e-9, 'butin dans un obstacle');
      for (const o of s.butins) assert.ok(o === b || Math.hypot(o.x - b.x, o.z - b.z) > 0.8, 'deux butins au même endroit');
      if (s.butins.length > 6) s.butins.shift();
    }
  }));
  test('il attend 10 minutes, même si le soldat passe dessus ou meurt', () => {
    const s = calme(), b = poseButin(s, 0, 0.5, objet('col_cuir'));
    for (let t = 0; t < 300; t += 0.1) update(s, NO, 0.1);
    s.hero.alive = false;
    revive(s);
    for (let t = 0; t < 298; t += 0.1) update(s, NO, 0.1);
    assert.deepEqual([s.butins.includes(b), s.sac.length], [true, 0]);
    for (let t = 0; t < 4; t += 0.1) update(s, NO, 0.1);
    assert.deepEqual([s.butins.length, s.sac.length], [0, 0]);
    assert.equal(ramasser(s, b.id).code, 'butin_parti');
  });
});

describe('ramasser', () => {
  test('à moins de 3 m : dans le sac, avec un événement', () => {
    const s = calme(), b = poseButin(s, 0, 2.9, objet('cape_laine', 9));
    const r = ramasser(s, b.id);
    assert.equal(r.ok, true);
    assert.deepEqual(r.objets.map((o) => [o.base, o.score]), [['cape_laine', 9]]);
    assert.deepEqual([s.sac, s.butins], [r.objets, []]);
    const e = update(s, NO, DT).find((x) => x.type === 'loot_take');
    assert.deepEqual([e.id, e.objets], [b.id, r.objets]);
    assert.deepEqual(ramasser(s, b.id), { ok: false, code: 'butin_parti', reason: RAISONS.butin_parti });
  });
  test('trop loin ou à terre : non, et la réponse dit pourquoi', () => {
    const s = calme(), b = poseButin(s, 0, 3, objet('cape_laine'));
    assert.deepEqual(ramasser(s, b.id), { ok: false, code: 'trop_loin', reason: 'Trop loin' });
    b.z = 1; s.hero.alive = false;
    assert.equal(ramasser(s, b.id).code, 'mort');
    assert.deepEqual([s.butins.length, s.sac.length], [1, 0]);
    assert.equal(ramasser(s, 999).ok, false);
  });
  test('sac plein : le butin reste au sol', () => {
    const s = calme({ sac: sacPlein() }), b = poseButin(s, 0, 1, objet('cape_laine'));
    assert.equal(s.sac.length, 30);
    assert.deepEqual(ramasser(s, b.id), { ok: false, code: 'sac_plein', reason: 'Ton sac est plein' });
    assert.deepEqual([s.butins[0], b.objets.length, s.sac.length], [b, 1, 30]);
    assert.ok(!types(update(s, NO, DT)).includes('loot_take'));
    jeter(s, s.sac[0].uid);
    assert.equal(ramasser(s, b.id).ok, true);
    assert.equal(s.sac.length, 30);
  });
  test('s’il ne reste qu’une place pour deux objets, le second attend au sol', () => {
    const s = calme({ sac: sacPlein().slice(1) }), b = poseButin(s, 0, 1, objet('cape_laine'), objet('col_cuir'));
    assert.deepEqual(ramasser(s, b.id).objets.map((o) => o.base), ['cape_laine']);
    assert.deepEqual([s.sac.length, s.butins[0].objets.map((o) => o.base)], [30, ['col_cuir']]);
  });
  test('butinProche : le plus proche à portée, sinon rien', () => {
    const s = calme();
    assert.equal(butinProche(s), null);
    poseButin(s, 0, 3.5, objet('col_cuir'));
    assert.equal(butinProche(s), null);
    poseButin(s, 0, 2.5, objet('col_cuir'));
    const b = poseButin(s, -1, 0, objet('col_cuir'));
    assert.equal(butinProche(s), b);
    s.hero.alive = false;
    assert.equal(butinProche(s), null);
  });
});

describe('équiper, retirer, jeter, comparer', () => {
  test('équiper échange avec la pièce portée, sur place dans le sac', () => {
    const s = calme({ sac: [objet('gants_cuir', 7), objet('cotte_mailles', 11), objet('casque_cuir', 6)] });
    const [gants, cotte, casque] = s.sac, tunique = s.equipement.torse;
    assert.deepEqual(equiper(s, cotte.uid), { ok: true, objet: cotte, avant: tunique });
    assert.equal(s.equipement.torse, cotte);
    assert.deepEqual(s.sac, [gants, tunique, casque]);
    equiper(s, casque.uid);
    assert.equal(s.equipement.tete, casque);
    assert.deepEqual(s.sac, [gants, tunique]);
    assert.deepEqual(update(s, NO, DT).filter((e) => e.type === 'equip_change'), [
      { type: 'equip_change', emplacement: 'torse' }, { type: 'equip_change', emplacement: 'tete' },
    ]);
    assert.deepEqual(equiper(s, 12345), { ok: false, code: 'objet_absent', reason: RAISONS.objet_absent });
  });
  test('équiper marche même sac plein, retirer non', () => {
    const s = calme({ sac: sacPlein().map((o, i) => (i ? o : objet('rondache_cuir', 9, 100))) });
    assert.equal(equiper(s, 100).ok, true);
    assert.equal(s.sac.length, 30);
    assert.deepEqual(retirer(s, 'bouclier'), { ok: false, code: 'sac_plein', reason: 'Ton sac est plein' });
    assert.equal(s.equipement.bouclier.base, 'rondache_cuir');
  });
  test('retirer range la pièce dans le sac', () => {
    const s = calme(), bottes = s.equipement.pieds;
    assert.deepEqual(retirer(s, 'pieds'), { ok: true, objet: bottes });
    assert.deepEqual([s.equipement.pieds, s.sac], [null, [bottes]]);
    assert.deepEqual(update(s, NO, DT).filter((e) => e.type === 'equip_change'), [{ type: 'equip_change', emplacement: 'pieds' }]);
    for (const e of ['pieds', 'tete', 'nimporte', 'constructor', undefined]) assert.equal(retirer(s, e).code, 'emplacement_vide');
    // tout enlever puis tout remettre : rien ne se perd
    for (const e of EMPLACEMENTS) retirer(s, e);
    assert.deepEqual([s.sac.length, scoreGlobal(s.equipement)], [6, 0]);
    for (const o of [...s.sac]) equiper(s, o.uid);
    assert.deepEqual([s.sac.length, scoreGlobal(s.equipement)], [0, 3]);
  });
  test('interdit pendant la Charge, le Tourbillon et à terre ; permis en combat', () => {
    const essai = (prepare) => {
      const s = calme({ sac: [objet('casque_cuir')], niveau: 4 });
      prepare(s);
      const a = equiper(s, s.sac[0].uid), b = retirer(s, 'torse');
      if (!a.ok) {
        assert.deepEqual([a, s.equipement.tete, s.sac.length], [b, null, 1]);
        assert.ok(s.equipement.torse && !types(s.events).includes('equip_change'));
      }
      return a.ok || a.reason;
    };
    assert.equal(essai((s) => { castSpell(s, 'tourbillon'); }), 'Tourbillon en cours');
    assert.equal(essai((s) => { s.hero.charge = { t: 0, targetId: 1, dx: 0, dz: 1 }; }), 'Charge en cours');
    assert.equal(essai((s) => { s.hero.alive = false; }), 'Tu es à terre');
    assert.equal(essai((s) => { s.hero.inCombat = true; s.hero.lastFight = s.time; }), true);
  });
  test('jeter retire du sac, jamais une pièce portée', () => {
    const s = calme({ sac: [objet('casque_cuir'), objet('col_cuir')] }), [casque, col] = s.sac;
    assert.deepEqual(jeter(s, casque.uid), { ok: true, objet: casque });
    assert.deepEqual(s.sac, [col]);
    assert.equal(jeter(s, casque.uid).code, 'objet_absent');
    assert.equal(jeter(s, s.equipement.arme.uid).ok, false);
    assert.ok(s.equipement.arme);
  });
  test('comparer : écart de score avec la pièce portée, dans le sac comme au sol', () => {
    const s = calme({ sac: [objet('cotte_mailles', 11), objet('bottes_cuir', 4), objet('casque_cuir', 6)] });
    assert.deepEqual(s.sac.map((o) => comparer(s, o.uid)), [6, -1, 6]);
    const b = poseButin(s, 0, 1, objet('epee_guet', 5));
    assert.equal(comparer(s, b.objets[0].uid), 0);
    assert.equal(comparer(s, s.equipement.torse.uid), 0);
    assert.equal(comparer(s, 9999), null);
  });
  /** Une tenue complète où chaque pièce a ce score (un nombre, ou une fonction de l'emplacement). */
  const complete = (classe, score) => Object.fromEntries(catalogue.filter((o) => o.ensemble === CLASSES[classe].armures[2] && peutPorter(classe, o)).map((o) => [o.emplacement, objet(o.id, typeof score === 'function' ? score(o.emplacement) : score)]));
  const parRapport = (classe, n, tenue, repere = complete(classe, scoreAttendu(n))) => { const a = forcesDe(classe, n, tenue), b = forcesDe(classe, n, repere); return { degats: a.degats / b.degats - 1, vie: a.vie / b.vie - 1 }; };
  const entre = (v, a, b, quoi) => assert.ok(v >= a && v <= b, `${quoi} : ${(v * 100).toFixed(1)} %, attendu de ${a * 100} à ${b * 100} %`);
  const NIVEAUX15 = Array.from({ length: 15 }, (_, i) => i + 1);

  test('en tenue de départ au niveau 1, la force vaut 1 ; avec le score attendu, elle suit la courbe normale du niveau', () => {
    for (const classe of Object.keys(CLASSES)) {
      const neuf = calme({ classe }), c = CLASSES[classe];
      assert.deepEqual([neuf.hero.maxHp, neuf.hero.force], [Math.round(c.pv * (1 + (c.elan?.[0] || 0))), 1]);
      for (const n of NIVEAUX15.slice(3)) {
        const f = forcesDe(classe, n, complete(classe, scoreAttendu(n))), normal = (1 + 0.12 * (n - 1)) * (1 + (scoreNormal(n) - 3) / 100);
        assert.ok(Math.abs(f.degats / normal - 1) < 0.01 && Math.abs(f.vie / normal / (1 + (c.elan?.[n - 1] || 0)) - 1) < 0.01, `${classe} niveau ${n}`);
      }
    }
  });
  test('garder sa tenue de départ coûte cher : au niveau 10, 40 à 50 % de dégâts et 25 à 30 % de vie en moins ; pas de mur au début', () => {
    for (const classe of Object.keys(CLASSES)) {
      const depart = createGame({ seed: 1, map: MAP, classe }).equipement, a = (n) => parRapport(classe, n, depart);
      entre(a(10).degats, -0.5, -0.4, `${classe}, dégâts au niveau 10`);
      entre(a(10).vie, -0.3, -0.25, `${classe}, vie au niveau 10`);
      entre(a(15).degats, -0.5, -0.4, `${classe}, dégâts au niveau 15`);
      entre(a(2).degats, -0.1, 0, `${classe}, dégâts au niveau 2`);
      entre(a(3).degats, -0.2, 0, `${classe}, dégâts au niveau 3`);
    }
  });
  // la normale, c'est ce que portent les robots : déjà une bonne moitié de pièces rares. Tout en rare ne peut donc pas valoir autant que tout en légendaire.
  test('une tenue entière du bon niveau : en rare 10 à 20 % de mieux que la normale, en légendaire 20 à 30 %', () => {
    for (const classe of Object.keys(CLASSES)) for (const n of NIVEAUX15.slice(3)) for (const rarete of ['rare', 'legendaire']) {
      const a = parRapport(classe, n, complete(classe, scoreNormal(n) + RARETES[rarete].bonus));
      const [min, max] = rarete === 'rare' ? [0.1, 0.2] : [0.2, 0.3];
      entre(a.degats, min, max, `${classe} niveau ${n} ${rarete}, dégâts`); entre(a.vie, min, max, `${classe} niveau ${n} ${rarete}, vie`);
    }
  });
  test('une arme de 10 points de mieux se sent tout de suite dans les dégâts, une armure dans la vie ; pareil pour les trois classes', () => {
    for (const n of [1, 2, 5, 10, 15]) {
      const vus = Object.keys(CLASSES).map((classe) => {
        const a = scoreAttendu(n), arme = parRapport(classe, n, complete(classe, (e) => a + (e === 'arme' ? 10 : 0))), reste = parRapport(classe, n, complete(classe, (e) => a + (e === 'arme' ? 0 : 10)));
        entre(arme.degats, 0.06, 0.1, `${classe} niveau ${n}, dégâts de l’arme`);
        assert.ok(arme.degats > 3 * arme.vie && reste.vie > 1.5 * reste.degats, `${classe} niveau ${n}`);
        return [arme.degats, arme.vie, reste.degats, reste.vie];
      });
      for (const v of vus) v.forEach((x, i) => assert.ok(Math.abs(x - vus[0][i]) < 0.005, `niveau ${n} : ${vus.join(' / ')}`));
    }
  });
  test('monter d’un niveau sans changer de tenue ne rend jamais plus faible', () => {
    for (const classe of Object.keys(CLASSES)) for (const n of NIVEAUX15.slice(0, 14)) for (let score = 1; score < 100; score += 3) for (const plus of [-12, 0, 12]) {
      const t = complete(classe, (e) => Math.max(1, score + (e === 'arme' ? plus : 0))), a = forcesDe(classe, n, t), b = forcesDe(classe, n + 1, t);
      assert.ok(b.degats >= a.degats && b.vie >= a.vie, `${classe}, niveau ${n + 1}, score ${score}, arme ${plus}`);
    }
  });
  test('ce que la fiche annonce est vrai : effetObjet donne les dégâts et la vie qu’on gagne vraiment', () => {
    for (const [classe, base, talents] of [['soldat', 'epee_guet', { main_ferme: 2, cuir_tanne: 1 }], ['soldat', 'cotte_mailles', { main_ferme: 2, cuir_tanne: 2 }], ['mage', 'robe_encre', {}], ['rodeur', 'arc_affut', {}]]) {
      const s = calme({ classe, niveau: 8, talents, sac: [objet(base, 45)] }), h = s.hero, o = s.sac[0], dit = effetObjet({ ...h, equipement: s.equipement }, o), avant = [h.force, h.maxHp];
      equiper(s, o.uid);
      assert.ok(Math.abs(h.force / avant[0] - 1 - dit.degats) < 1e-9 && dit.degats > 0, base);
      assert.equal(h.maxHp - avant[1], dit.vie, base);
      const perd = effetObjet({ ...h, equipement: s.equipement }, null, OBJETS[base].emplacement), la = [h.force, h.maxHp];
      retirer(s, OBJETS[base].emplacement);
      assert.ok(perd.degats < 0 && Math.abs(h.force / la[0] - 1 - perd.degats) < 1e-9 && h.maxHp - la[1] === perd.vie, base);
    }
    // changer d'arme se sent tout de suite, et la part de vie qui reste ne bouge pas
    const s = calme({ sac: [objet('epee_guet', 49)] });
    s.hero.hp = s.hero.maxHp / 2;
    equiper(s, s.sac[0].uid);
    assert.ok(s.hero.force > 1.2 && Math.abs(s.hero.hp / s.hero.maxHp - 0.5) < 0.01);
  });
  test('un arc et un bâton se tiennent à deux mains : la main du bouclier ne manque pas', () => {
    const tenue = (classe) => Object.fromEntries(catalogue.filter((o) => o.ensemble === CLASSES[classe].armures[1] && peutPorter(classe, o)).map((o) => [o.emplacement, objet(o.id, 20)]));
    for (const classe of Object.keys(CLASSES)) assert.ok(Math.abs(puissanceDe(tenue(classe)) - 20) < 1e-9 && Object.values(scoresDe(tenue(classe))).every((v) => Math.abs(v - 20) < 1e-9), classe);
  });
  test('on ne porte que ce qui est fait pour sa classe', () => {
    const s = calme({ classe: 'mage', sac: [objet('epee_guet'), objet('bonnet_laine'), objet('casque_cuir')] });
    assert.equal(s.equipement.arme.base, 'baton_marche');
    assert.deepEqual(equiper(s, s.sac[0].uid), { ok: false, code: 'pas_ta_classe', reason: RAISONS.pas_ta_classe });
    assert.equal(equiper(s, s.sac[2].uid).ok, false);
    assert.equal(equiper(s, s.sac[1].uid).ok, true);
    // une sauvegarde bricolée remet dans le sac ce qu'elle ne peut pas porter
    const m = calme({ classe: 'mage', equipement: { arme: objet('epee_guet', 9) } });
    assert.deepEqual([m.equipement.arme, m.sac[0].base], [null, 'epee_guet']);
  });
});

describe('personnage', () => {
  const { options } = RACES.humain;
  test('les listes demandées, avec un nom affiché et une couleur quand c’en est une', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(options).map(([k, v]) => [k, v.length])), {
      genre: 2, carrure: 3, peau: 8, visage: 6, yeux: 4, couleurYeux: 8, sourcils: 4, nez: 4, bouche: 4,
      cheveux: 11, couleurCheveux: 12, barbe: 6, detail: 6,
    });
    assert.deepEqual(RUBRIQUES.map((r) => r.id), Object.keys(options));
    assert.ok(RUBRIQUES.every((r) => r.nom));
    for (const [k, liste] of Object.entries(options)) {
      assert.equal(new Set(liste.map((c) => c.id)).size, liste.length, k);
      for (const c of liste) {
        assert.ok(/^[a-z_]+$/.test(c.id) && c.nom, `${k} ${c.id}`);
        if (['peau', 'couleurYeux', 'couleurCheveux'].includes(k)) assert.match(c.couleur, /^#[0-9a-f]{6}$/);
        else assert.equal(c.couleur, undefined);
      }
    }
    assert.ok(options.cheveux.some((c) => c.id === 'rase') && options.barbe[0].id === 'aucune' && options.detail[0].id === 'aucun');
  });
  test('le personnage par défaut est complet et valide, toujours une copie neuve', () => {
    const p = personnageParDefaut();
    assert.deepEqual(valide(p), p);
    assert.deepEqual(Object.keys(p).sort(), ['race', 'nom', ...Object.keys(options)].sort());
    p.nom = 'X';
    assert.notEqual(personnageParDefaut().nom, 'X');
    assert.deepEqual(createGame({ seed: 1, map: MAP }).perso, personnageParDefaut());
  });
  test('au hasard : toujours valide, même graine même personnage, tout finit par sortir', () => {
    assert.deepEqual(hasard(createRng(5)), hasard(createRng(5)));
    const rng = createRng(1), vus = Object.fromEntries(Object.keys(options).map((k) => [k, new Set()]));
    for (let i = 0; i < 1500; i++) {
      const p = hasard(rng);
      assert.deepEqual(valide(p), p);
      for (const k of Object.keys(options)) vus[k].add(p[k]);
    }
    for (const [k, liste] of Object.entries(options)) assert.equal(vus[k].size, liste.length, k);
    assert.equal(hasard(rng, ' Aldric ').nom, 'Aldric');
  });
  test('une barbe est permise pour tous', () => {
    assert.equal(valide({ genre: 'femme', barbe: 'longue' }).barbe, 'longue');
  });
  test('valide répare tout sans jamais planter', () => {
    const base = personnageParDefaut();
    for (const x of [null, undefined, 0, 3, '', 'perso', true, [], [1], {}, () => {}, Object.create(null), NaN, new Date()]) assert.deepEqual(valide(x), base);
    for (const v of [null, undefined, 3, {}, [], 'constructor', '__proto__', 'toString', () => {}]) {
      const p = Object.fromEntries(['race', 'nom', ...Object.keys(options)].map((k) => [k, v]));
      assert.deepEqual({ ...valide(p), nom: base.nom }, base);
    }
    const p = valide({ cheveux: 'tresse', peau: 'turquoise', truc: 1, nom: 'Lou' });
    assert.deepEqual(p, { ...base, cheveux: 'tresse', nom: 'Lou' });
  });
  test('nom : 1 à 16 caractères, nettoyé', () => {
    const cas = [
      ['  Jean   Luc ', 'Jean Luc'], ["D'Artagnan", 'D’Artagnan'], ['Anne-Lise', 'Anne-Lise'], ['Éloïse', 'Éloïse'],
      ['<b>Max</b>', 'bMaxb'], ['a\u0000b\u200bc\u202e', 'abc'], ['Un\nDeux\tTrois', 'Un Deux Trois'], ['Loup 🐺', 'Loup'],
      ['abcdefghijklmnopqrstuvwxyz', 'abcdefghijklmnop'], ['Le Grand Soldat Rouge', 'Le Grand Soldat'], ['Мария', 'Мария'], ['李雷', '李雷'],
      ['--’Ari', 'Ari'], ['   ', ''], ['', ''], ['!?…', ''], ['---', ''], [42, ''], [null, ''], [{}, ''],
    ];
    for (const [brut, propre] of cas) {
      assert.equal(nettoieNom(brut), propre);
      assert.equal(nettoieNom(propre), propre, 'nettoyer deux fois ne change rien');
      assert.equal(valide({ nom: brut }).nom, propre || 'Soldat');
    }
    const rng = createRng(3);
    for (let i = 0; i < 3000; i++) {
      const brut = Array.from({ length: rng.int(0, 30) }, () => String.fromCodePoint(rng.next() < 0.6 ? rng.int(1, 0x250) : rng.int(1, 0xffff))).join('');
      const n = nettoieNom(brut);
      assert.ok([...n].length <= 16 && n === n.trim() && nettoieNom(n) === n, JSON.stringify([brut, n]));
    }
  });
  test('trouveChoix donne le nom et la couleur', () => {
    assert.deepEqual(trouveChoix({ peau: 'ebene' }, 'peau'), options.peau[7]);
    assert.equal(trouveChoix(null, 'cheveux').id, personnageParDefaut().cheveux);
    assert.equal(trouveChoix(null, 'nimporte'), null);
  });
});

describe('sauvegarde', () => {
  const partie = () => {
    const s = calme({ perso: { ...personnageParDefaut(), nom: 'Maëlle', genre: 'femme', cheveux: 'tresse' }, sac: [objet('casque_cuir', 9), objet('col_cuir', 4)] });
    equiper(s, s.sac[0].uid);
    return s;
  };
  test('aller et retour : rien ne se perd', () => {
    const s = partie(), lu = charge(sauve(s));
    for (const cle of ['perso', 'equipement', 'sac', 'prochainUid', 'zone']) assert.deepEqual(lu[cle], s[cle], cle);
    const s2 = createGame({ seed: 9, map: MAP, ...lu });
    assert.equal(sauve(s2), sauve(s));
    assert.equal(JSON.parse(sauve(s)).version, VERSION_SAUVEGARDE);
    // le prochain objet trouvé a un numéro neuf
    vide(s2);
    const b = poseButin(s2, 0, 1, objet('gants_cuir'));
    ramasser(s2, b.id);
    const uids = [...Object.values(s2.equipement), ...s2.sac].filter(Boolean).map((o) => o.uid);
    assert.equal(new Set(uids).size, uids.length);
  });
  test('retirer toute sa tenue se garde aussi', () => {
    const s = calme();
    for (const e of EMPLACEMENTS) retirer(s, e);
    const lu = charge(sauve(s));
    assert.ok(EMPLACEMENTS.every((e) => lu.equipement[e] === null));
    assert.equal(lu.sac.length, 6);
  });
  test('rien à lire : null, et createGame repart de zéro', () => {
    for (const t of [null, undefined, '', 'bonjour', '{', 'null', '3', '"x"', '[]', '{}', 'true', '{"perso":3}', '[{"perso":{}}]', {}, 12]) assert.equal(charge(t), null, String(t));
    assert.equal(createGame({ seed: 1, map: MAP, ...charge(null) }).equipement.torse.base, 'tunique_toile');
  });
  test('objets disparus, doublons, scores abîmés, mauvais emplacement', () => {
    const lu = charge(JSON.stringify({
      version: 1, perso: { nom: 'Lou' }, prochainUid: 2,
      equipement: {
        tete: objet('casque_retire_du_jeu', 9, 1), cou: objet('col_cuir', 7, 5), dos: objet('gants_cuir', 6, 6), torse: 'x', mains: [], arme: objet('epee_guet', 'dix', 5),
        inconnu: objet('col_cuir', 3, 50),
      },
      sac: [objet('cape_laine', 8, 5), null, 4, {}, objet('constructor', 5, 8), objet('bottes_cuir', -3, -1), objet('bottes_cuir', 7.6, 1e300), objet('braies_toile', 1e99, 12), objet('col_cuir', 3)],
    }));
    const tous = [...Object.values(lu.equipement), ...lu.sac].filter(Boolean);
    assert.equal(lu.equipement.tete, null);
    assert.equal(lu.equipement.dos, null);
    assert.deepEqual(lu.equipement.cou, { uid: 5, base: 'col_cuir', score: 7, rarete: 'commun' });
    assert.deepEqual([lu.equipement.arme.base, lu.equipement.arme.score], ['epee_guet', 1]);
    assert.deepEqual(lu.sac.map((o) => [o.base, o.score]), [['gants_cuir', 6], ['cape_laine', 8], ['bottes_cuir', 1], ['bottes_cuir', 8], ['braies_toile', 9999], ['col_cuir', 3]]);
    assert.equal(new Set(tous.map((o) => o.uid)).size, tous.length);
    assert.ok(tous.every((o) => Number.isSafeInteger(o.uid) && o.uid > 0 && o.uid < lu.prochainUid));
    assert.equal(lu.perso.nom, 'Lou');
  });
  test('morceaux manquants : on garde ce qui reste', () => {
    const seulPerso = charge('{"perso":{"cheveux":"longs"}}');
    assert.deepEqual([seulPerso.perso.cheveux, seulPerso.equipement.arme.base, seulPerso.sac], ['longs', 'epee_emoussee', []]);
    const seulSac = charge(JSON.stringify({ sac: [objet('col_cuir')] }));
    assert.deepEqual([seulSac.perso, seulSac.sac.length], [personnageParDefaut(), 1]);
  });
  test('version future : on garde ce qu’on comprend', () => {
    const d = JSON.parse(sauve(partie()));
    d.version = 99; d.niveau = 12; d.titre = 'duc'; d.sac.push({ uid: 77, base: 'lance_du_futur', score: 80, stats: { force: 3 } }); d.perso.race = 'elfe'; d.equipement.anneau = objet('anneau', 3, 78);
    const lu = charge(JSON.stringify(d));
    assert.deepEqual([lu.perso.nom, lu.perso.race, lu.equipement.tete.score, lu.sac.length], ['Maëlle', 'humain', 9, 1]);
    assert.deepEqual([lu.niveau, lu.classe, lu.titre], [12, 'soldat', undefined]);
    assert.deepEqual(Object.keys(lu.equipement), EMPLACEMENTS);
  });
  test('version 1 : un soldat de niveau 1, avec son visage, sa tenue et son sac', () => {
    const v1 = JSON.stringify({ jeu: 'petit-soldat', version: 1, perso: { ...personnageParDefaut(), nom: 'Vétéran' }, prochainUid: 9,
      equipement: { arme: { uid: 1, base: 'epee_guet', score: 11 }, torse: { uid: 2, base: 'cotte_mailles', score: 10 } }, sac: [{ uid: 3, base: 'cape_laine', score: 6 }] });
    const s = createGame({ seed: 7, map: MAP, ...charge(v1) }), h = s.hero;
    assert.deepEqual([s.perso.nom, h.classe, h.spe, h.niveau, h.xp, h.talents, s.zone], ['Vétéran', 'soldat', null, 1, 0, {}, 'foret']);
    assert.deepEqual([s.equipement.arme, s.equipement.torse.base, s.sac[0].base], [{ uid: 1, base: 'epee_guet', score: 11, rarete: 'commun' }, 'cotte_mailles', 'cape_laine']);
    assert.equal(JSON.parse(sauve(s)).version, 2);
  });
  test('niveau, classe, talents, zone, quêtes : tout revient ; ce qui est impossible est retiré', () => {
    const s = createGame({ seed: 7, zone: 'marais', classe: 'rodeur', spe: 'traqueur', niveau: 9, xp: 300, talents: { oeil_vif: 2, pointe_lourde: 3, fleche_traversante: 1 } });
    s.decouvertes.push(ZONES.marais.lieux[0].id);
    const s2 = createGame({ seed: 7, ...charge(sauve(s)) }), h = s2.hero;
    assert.deepEqual([h.classe, h.spe, h.niveau, h.xp, h.talents, h.points, s2.zone], ['rodeur', 'traqueur', 9, 300, { oeil_vif: 2, pointe_lourde: 3, fleche_traversante: 1 }, 2, 'marais']);
    assert.equal(sauve(s2), sauve(s));
    const d = JSON.parse(sauve(s));
    Object.assign(d, { niveau: 4, xp: 1e9, zone: 'lune', talents: { oeil_vif: 9, pointe_lourde: 3, constructor: 1, brasier: 1 } });
    const lu = charge(JSON.stringify(d));
    assert.deepEqual([lu.niveau, lu.spe, lu.xp, lu.zone, lu.talents], [4, null, XP_NIVEAUX[4] - 1, 'foret', { oeil_vif: 2 }]);
    for (const n of [-3, 0, 99, 'dix', null]) assert.ok(charge(JSON.stringify({ ...d, niveau: n })).niveau >= 1 && charge(JSON.stringify({ ...d, niveau: n })).niveau <= 15);
  });
  test('un sac trop rempli est ramené à 30', () => {
    assert.equal(charge(JSON.stringify({ sac: Array.from({ length: 80 }, (_, i) => objet('col_cuir', 5, i)) })).sac.length, 30);
    assert.equal(rangeEquipement().sac.length, 0);
  });
  test('un texte abîmé n’importe où ne fait jamais planter', () => {
    const rng = createRng(8), bon = sauve(partie()), lettres = '{}[]",:0123456789abeélnultrf-.\\';
    for (let i = 0; i < 3000; i++) {
      let t = bon;
      for (let k = rng.int(1, 4); k > 0; k--) {
        const a = rng.int(0, t.length);
        t = t.slice(0, a) + (rng.next() < 0.5 ? rng.pick(lettres) : '') + t.slice(a + rng.int(0, 3));
      }
      const lu = charge(t);
      if (!lu) continue;
      const s = createGame({ seed: 1, map: MAP, ...lu }), tous = [...Object.values(s.equipement), ...s.sac].filter(Boolean);
      assert.deepEqual(valide(s.perso), s.perso);
      assert.ok(tous.every((o) => baseDe(o) && o.score >= 1) && new Set(tous.map((o) => o.uid)).size === tous.length, t);
    }
  });
});
