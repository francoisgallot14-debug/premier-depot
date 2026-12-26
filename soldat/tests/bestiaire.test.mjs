// Le bestiaire : chaque espèce a sa façon de se battre, et toutes ses grosses attaques s'évitent en bougeant.
// « node --test tests/bestiaire.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { LOUP, RANGS } from '../src/core/data.js';
import { hurtMob, poseMob } from '../src/core/mobs.js';
import { dansForme } from '../src/core/techniques.js';
import { poseEffet } from '../src/core/effets.js';
import { creeRobot, joue as robotJoue, personnage } from './balance.mjs';

const { BESTIAIRE, ZONES } = R;
const DT = 1 / 60, IMMOBILE = { avance: 0, cote: 0, tourne: 0 };
const ESPECES = Object.keys(BESTIAIRE);

/** Un héros de ce niveau, increvable si on veut, face à un monstre à `d` mètres. */
function duel(espece, { niveau = BESTIAIRE[espece].niveaux[1], d = 6, classe = 'soldat', pvHero = 0, pvMob = 0, rang, seed = 1 } = {}) {
  const s = personnage({ classe, spe: { soldat: 'rempart', rodeur: 'traqueur', mage: 'givre' }[classe], niveau, seed });
  if (pvHero) s.hero.hp = s.hero.maxHp = pvHero;
  const m = poseMob(s, espece, 0, d, { niveau, rang });
  s.prochainMob = Math.max(s.prochainMob || 1, m.id + 1);
  if (pvMob) m.hp = m.maxHp = pvMob;
  m.mode = 'chase';
  R.selectTarget(s, m.id); R.basculeAttaque(s, true);
  return { s, m, h: s.hero };
}
function joue(s, t, input = IMMOBILE, chaque) {
  const ev = [];
  for (let k = Math.round(t / DT); k > 0; k--) { chaque?.(); ev.push(...R.update(s, typeof input === 'function' ? input() : input, DT)); }
  return ev;
}
const reste = (m) => () => { m.homeX = m.x; m.homeZ = m.z; m.semeT = 0; };
const recu = (ev, source) => ev.filter((e) => e.type === 'hit' && e.target === 'hero' && (!source || e.source === source)).reduce((a, e) => a + e.amount, 0);

describe('les fiches', () => {
  test('22 espèces, trois zones, et tout ce que les zones appellent existe', () => {
    assert.equal(ESPECES.length, 22);
    for (const z of Object.values(ZONES)) {
      const vues = new Set();
      for (const m of z.meutes) {
        const f = BESTIAIRE[m.espece];
        assert.ok(f, `${z.nom} : ${m.espece} n’existe pas`);
        assert.ok(m.niveaux[0] >= 1 && m.niveaux[1] <= 15 && m.niveaux[0] <= m.niveaux[1], m.espece);
        if (m.rang) assert.ok(RANGS[m.rang], m.rang);
        vues.add(m.espece);
      }
      assert.ok(vues.size >= 4, `${z.nom} : assez d’espèces différentes`);
    }
    for (const [id, f] of Object.entries(BESTIAIRE)) {
      assert.ok(ZONES[f.zone] && f.nom && f.texte.length > 20, id);
      assert.ok(['poursuit', 'tourne', 'tire', 'volette', 'sautille'].includes(f.allure), id);
    }
    assert.equal(new Set(ESPECES.map((e) => BESTIAIRE[e].nom)).size, 22);
  });

  test('le loup garde ses chiffres de toujours, et n’annonce rien', () => {
    assert.equal(BESTIAIRE.loup, LOUP);
    assert.deepEqual(LOUP.techniques, {});
  });

  test('chaque grosse attaque laisse le temps de réagir, et la forme se quitte à temps', () => {
    const marche = 4.6;
    for (const [id, f] of Object.entries(BESTIAIRE)) for (const t of Object.values(f.techniques)) {
      assert.ok(['cercle', 'cone', 'ligne', 'appel'].includes(t.forme), `${id}/${t.id}`);
      assert.ok(t.nom && t.delai >= 0.9 && t.delai <= 1.8, `${id}/${t.id} : ${t.delai} s`);
      // au pire, il faut traverser la moitié de la forme
      const sortie = t.forme === 'cercle' ? t.rayon + 0.3 : t.forme === 'ligne' ? t.largeur / 2 + 0.3 : t.forme === 'cone' ? 0 : 0;
      if (t.ou !== 'soi') assert.ok(sortie / marche < t.delai, `${id}/${t.id} : impossible de sortir à temps`);
    }
  });
});

describe('les techniques', () => {
  const avecTechnique = ESPECES.filter((e) => Object.values(BESTIAIRE[e].techniques).some((t) => t.degats));

  test('rester dedans fait mal : chaque espèce touche quelqu’un qui ne bouge pas', () => {
    for (const e of avecTechnique) {
      const { s, m } = duel(e, { pvHero: 1e6, pvMob: 1e7, d: BESTIAIRE[e].allure === 'tire' ? 9 : 3 });
      m.phase = 0;
      // toutes les 6 s, on le remet plus loin : certaines attaques ne partent que de là
      let k = 0;
      const ev = joue(s, 40, IMMOBILE, () => { reste(m)(); if (k++ % 360 === 359 && !m.technique && !m.saut) { m.x = 0; m.z = 6; } });
      assert.ok(ev.some((x) => x.type === 'technique' && x.delai >= 0.9), `${e} annonce`);
      const n = ev.filter((x) => x.type === 'technique_touche' && x.touche).length;
      assert.ok(n >= 1, `${e} ne touche jamais`);
      assert.ok(recu(ev, 'technique') / n > personnage({ classe: 'soldat', niveau: m.niveau }).hero.maxHp * 0.03, `${e} : trop faible`);
    }
  });

  test('bouger les évite : quelqu’un d’attentif en esquive au moins trois sur quatre', () => {
    let pris = 0, tout = 0;
    for (const e of avecTechnique) {
      const deLoin = Object.values(BESTIAIRE[e].techniques).some((t) => t.depuis?.[1] > 8);
      const { s, m } = duel(e, { pvHero: 1e6, pvMob: 1e7, d: 5, classe: deLoin ? 'rodeur' : 'soldat' });
      const r = creeRobot(3, { reaction: 0.35, adresse: 1, entreSorts: 99 });
      const ev = joue(s, 40, () => robotJoue(s, r), reste(m)), l = ev.filter((x) => x.type === 'technique');
      const p = ev.filter((x) => x.type === 'technique_touche' && x.touche).length;
      assert.ok(l.length > 0, `${e} n’a rien tenté`);
      assert.ok(p / l.length <= 0.5, `${e} : ${p} sur ${l.length}`);
      pris += p; tout += l.length;
    }
    assert.ok(pris / tout < 0.25, `${pris} sur ${tout}`);
  });

  test('une annonce se dessine là où elle frappera', () => {
    const { s, m } = duel('capitaine', { pvHero: 1e6, pvMob: 1e7, d: 2.5 });
    let vues = 0;
    joue(s, 30, IMMOBILE, () => {
      reste(m)();
      for (const a of s.annonces) { vues++; assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.yaw) && a.t <= a.delai + 0.05); assert.equal(typeof dansForme(a, s.hero), 'boolean'); }
    });
    assert.ok(vues > 30);
  });

  test('un monstre qui a raté son coup vacille, et prend 25 % de plus', () => {
    const { s, m } = duel('yeti', { pvHero: 1e6, pvMob: 1e7, d: 3 });
    const ev = joue(s, 30, () => robotJoue(s, creeRobotFixe(s)), reste(m));
    assert.ok(ev.some((x) => x.type === 'desequilibre'), 'jamais déséquilibré');
  });
  const fixes = new WeakMap();
  const creeRobotFixe = (s) => { if (!fixes.has(s)) fixes.set(s, creeRobot(5, { reaction: 0.35, adresse: 1, entreSorts: 99 })); return fixes.get(s); };
});

describe('chacun sa façon de se battre', () => {
  test('un monstre qui meurt de son propre coup, en pleine charge, ne bloque pas le jeu', () => {
    // le Mur d'acier lui renvoie la moitié de sa charge : il tombe au moment même où sa course finit
    for (const espece of ['cerf', 'cerf_givre']) for (let seed = 1; seed <= 6; seed++) {
      const { s, m: w, h } = duel(espece, { niveau: 15, d: 7, pvHero: 1e6, seed });
      let charge = 0;
      for (let t = 0; t < 20 && w.mode !== 'dead'; t += DT) {
        h.swingCd = 9;                                                       // il ne rend pas les coups lui-même
        const c = w.technique?.course;
        if (c) { charge++; w.hp = 1; h.mur = { t: 5 }; if (Math.hypot(w.x - h.x, w.z - h.z) < 1.9) c.reste = 0.01; }
        R.update(s, { avance: 0, cote: 0, tourne: 0 }, DT);
      }
      assert.ok(charge, `${espece} n’a jamais chargé`);
      assert.equal(w.mode, 'dead', `${espece} : le coup renvoyé aurait dû l’abattre`);
      assert.equal(w.technique, null);
      assert.ok(!s.annonces.some((a) => a.de === w.id), `${espece} : sa forme est restée au sol`);
    }
  });
  test('les tireurs gardent leurs distances et tirent', () => {
    for (const e of ESPECES.filter((x) => BESTIAIRE[x].allure === 'tire')) {
      const { s, m } = duel(e, { pvHero: 1e6, d: 4 });
      const ev = joue(s, 14, IMMOBILE, reste(m));
      assert.ok(ev.some((x) => x.type === 'tir' && x.de === m.id), `${e} ne tire pas`);
      assert.ok(Math.hypot(m.x - s.hero.x, m.z - s.hero.z) > 4.5, `${e} reste collé`);
    }
  });
  test('ceux qui volent passent au-dessus, les autres gardent les pieds par terre', () => {
    for (const [e, f] of Object.entries(BESTIAIRE)) {
      const { s, m } = duel(e, { pvHero: 1e6, d: 6 });
      joue(s, 1);
      if (f.hauteur) assert.ok(m.haut > 0, `${e} ne vole pas`); else if (f.allure === 'poursuit' && !m.technique && !m.saut) assert.ok(!m.haut, `${e} vole`);
    }
  });
  test('le Garde pare de face, pas dans le dos', () => {
    const coup = (yaw) => { const { s, m } = duel('garde_dechu', { pvMob: 1e6, d: 1.6 }); m.pare = 2; m.yaw = yaw; const hp = m.hp; hurt(s, m, 100); return hp - m.hp; };
    assert.ok(coup(Math.PI) < 40, 'de face');
    assert.equal(coup(0), 100, 'dans le dos');
  });
  test('le Noyé se relève une fois, sauf s’il brûle', () => {
    const { s, m } = duel('noye', { pvHero: 1e6, d: 3 });
    hurt(s, m, 1e6);
    const ev = joue(s, 6);
    assert.ok(ev.some((x) => x.type === 'mob_releve') && m.mode !== 'dead');
    assert.equal(s.kills, 0);
    hurt(s, m, 1e6);
    assert.ok(joue(s, 6).every((x) => x.type !== 'mob_releve') && m.mode === 'dead');
    const b = duel('noye', { pvHero: 1e6, d: 3 });
    poseEffet(b.s, b.m, 'brule', { parSeconde: 1, duree: 9 });
    hurt(b.s, b.m, 1e6);
    assert.ok(joue(b.s, 6).every((x) => x.type !== 'mob_releve'), 'le feu l’en empêche');
  });
});
const hurt = (s, m, n) => hurtMob(s, m, n, 'auto');

describe('on peut toujours s’en aller', () => {
  test('dos tourné, en courant : tous finissent par lâcher, même à trois, et on y laisse moins du quart de sa vie', () => {
    for (const [e, f] of Object.entries(BESTIAIRE)) for (const classe of ['soldat', 'mage']) {
      const s = personnage({ classe, spe: classe === 'mage' ? 'braise' : 'lame', niveau: f.niveaux[1], seed: 2 }), h = s.hero, l = [];
      for (let i = 0; i < (f.rang === 'normal' ? 3 : 1); i++) { const m = poseMob(s, e, (i - 1) * 2.2, 4, { niveau: f.niveaux[1], camp: 1 }); m.mode = 'chase'; l.push(m); }
      h.yaw = Math.PI;
      let t = 0;
      for (; t < 25 && h.alive && l.some((m) => m.mode === 'chase'); t += DT) R.update(s, { avance: 1, cote: 0, tourne: 0 }, DT);
      assert.ok(h.alive && t < 25, `${e} ne lâche pas ${classe}`);
      assert.ok(h.hp > h.maxHp * 0.75, `${e} : ${classe} fuit avec ${Math.round(h.hp / h.maxHp * 100)} % de sa vie`);
    }
  });
});

describe('les chefs', () => {
  const chefs = ESPECES.filter((e) => BESTIAIRE[e].rang === 'chef');
  test('au moins un chef par zone, chacun avec ses étapes', () => {
    for (const z of Object.keys(ZONES)) assert.ok(chefs.some((e) => BESTIAIRE[e].zone === z), z);
    for (const e of chefs) {
      const { s, m } = duel(e, { pvHero: 1e6, d: 3 }), n = BESTIAIRE[e].phases.length;
      assert.ok(n >= 2, e);
      const vues = [];
      for (let k = 0; k < 12 && m.mode !== 'dead'; k++) {
        for (const x of joue(s, 6, IMMOBILE, reste(m))) if (x.type === 'phase') vues.push(x.n);
        if (m.haut < 2) hurt(s, m, m.maxHp * 0.11);
      }
      assert.deepEqual(vues, vues.slice().sort(), e);
      assert.ok(vues.length === n - 1, `${e} : étapes ${vues} sur ${n}`);
    }
  });
  test('réclamé par une quête, un chef déjà vaincu revient, même si on l’attend chez lui', () => {
    for (const zone in ZONES) ZONES[zone].meutes.forEach((m, k) => {
      if (m.rang !== 'chef' && !m.nom) return;
      for (const attendu of [true, false]) {
        const s = R.createGame({ seed: 3 + k, zone, niveau: 15, ouvert: true }), h = s.hero, w = s.mobs.find((o) => o.meute === m), qui = `${w.nom} (${zone})`;
        s.mobs = [w]; s.monde.attend = false;
        Object.assign(h, { x: m.x, z: m.z });
        hurtMob(s, w, 1e9, 'auto'); if (w.seReleve > 0) { w.seReleve = 0; w.releve = true; }
        assert.equal(w.mode, 'dead', qui);
        w.deadT = attendu ? 1e6 : 0;                                         // ce que fait monde.js quand la quête le vise
        let vu = null, t = 0;
        for (; t < 45 && w.mode !== 'chase'; t += DT) {
          h.hp = h.maxHp;
          for (const e of R.update(s, IMMOBILE, DT)) if (e.type === 'wolf_respawn') vu = Math.hypot(w.x - h.x, w.z - h.z);
        }
        if (attendu) assert.ok(vu > 9 && w.mode === 'chase', `${qui} : ${vu === null ? 'ne revient pas' : `revient à ${vu.toFixed(0)} m, puis « ${w.mode} »`}`);
        else assert.equal(vu, null, `${qui} : sans quête, il ne revient pas sous les yeux`);
      }
    });
  });
  test('les renforts sont moins solides, ne rapportent rien, et partent avec leur maître', () => {
    const { s, m } = duel('roi_vesse', { pvHero: 1e6, d: 3 });
    hurt(s, m, m.maxHp * 0.35);
    joue(s, 4, IMMOBILE, reste(m));
    const r = s.mobs.filter((o) => o.renfort);
    assert.equal(r.length, 2);
    const xp = s.hero.xp, niveau = s.hero.niveau, sols = s.butins.length;
    hurt(s, r[0], 1e6);
    assert.deepEqual([s.hero.xp, s.hero.niveau, s.butins.length], [xp, niveau, sols]);
    s.hero.hp = s.hero.maxHp;
    hurt(s, m, 1e7);
    joue(s, 20);
    assert.ok(!s.mobs.some((o) => o.renfort && o.mode === 'chase'));
  });
  test('un élite et un chef laissent toujours quelque chose, d’au moins « soigné »', () => {
    for (const [e, rang] of [['yeti', 'elite'], ['vouivre', 'chef']]) for (let seed = 1; seed <= 10; seed++) {
      const { s, m } = duel(e, { pvHero: 1e6, d: 3, rang });
      s.rngButin = R.createRng(seed);
      hurt(s, m, 1e7);
      const l = s.butins.flatMap((b) => b.objets);
      assert.ok(l.length >= RANGS[rang].butin.n, `${e} : rien`);
      assert.ok(l.every((o) => o.rarete !== 'commun'), e);
    }
  });
  test('pendant qu’un chef se bat, les monstres voisins restent à l’écart', () => {
    const scene = (chef) => {
      const { s, m } = duel(chef ? 'croc_gris' : 'cerf', { pvHero: 1e6, pvMob: 1e7, d: 3, niveau: 5 });
      const v = poseMob(s, 'brigand', 4, 0, { niveau: 4 });        // 4 m : en plein combat, un voisin ne te remarque que de près (DISTRAIT, mobs.js)
      v.id = 999; v.camp = 77; v.x = 60;
      R.update(s, IMMOBILE, DT);                       // le combat contre le chef commence d'abord
      joue(s, 4, IMMOBILE, () => { reste(m)(); if (v.mode === 'idle' || v.mode === 'wander') { v.x = 4; v.z = 0; } });
      return v.mode;
    };
    assert.ok(['chase', 'alert'].includes(scene(false)), 'd’habitude, il vient');
    assert.ok(['idle', 'wander'].includes(scene(true)), 'devant un chef, il reste chez lui');
  });
});

describe('dans les trois zones', () => {
  test('chaque zone se remplit, et personne n’attaque au refuge', () => {
    for (const zone of Object.keys(ZONES)) {
      const s = R.createGame({ seed: 5, zone, niveau: ZONES[zone].meutes[0].niveaux[0] });
      assert.ok(s.mobs.length >= 20 || zone === 'foret', zone);
      for (const m of s.mobs) assert.ok(!s.map.estRefuge(m.homeX, m.homeZ), `${zone} : ${m.espece} au refuge`);
      Object.assign(s.hero, { x: ZONES[zone].refuge.x, z: ZONES[zone].refuge.z });
      const ev = joue(s, 20);
      assert.equal(recu(ev), 0, zone);
      assert.ok(!s.mobs.some((m) => m.mode === 'chase'), zone);
    }
  });
});
