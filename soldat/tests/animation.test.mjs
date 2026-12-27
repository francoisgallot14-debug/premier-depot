// Les animations, mesurées image par image sur les os (et sur la peau déformée pour les mains) :
// 2 genres × 3 carrures × 3 familles d'armes, dans une longue partie fabriquée ; puis les figurants et les ennemis humains.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';
import { SORTS, REPAS } from '../src/core/data.js';
import * as R from '../src/core/index.js';
import { BESTIAIRE } from '../src/core/bestiaire.js';
import { hurtMob } from '../src/core/mobs.js';

globalThis.createImageBitmap = undefined; console.warn = () => {};
const { chargeHumains, laBanque } = await import('../src/render/humains/index.js');
const { RANGEES } = await import('../src/render/humains/matiere.js');
const { createHero } = await import('../src/render/hero.js');
const { createEnnemi, createHabitant, estHumain, HABITUDES } = await import('../src/render/figurant.js');
const { PNJS } = await import('../src/core/dialogues.js');
const { ATTITUDES } = await import('../src/render/animation/libre.js');
const { chargeBetes } = await import('../src/render/betes/index.js');
const { createVivants, VUE } = await import('../src/jeu/vivants.js');
const { TECHNIQUES } = await import('../src/render/animation/annonces.js');
const { BOUCHEES } = await import('../src/render/animation/repas.js');
const { POSEE, BOUCHE } = await import('../src/render/animation/posture.js');
const { PAIN } = await import('../src/render/animation/marionnette.js');

const DT = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HAUT = V(0, 1, 0);
const CORPS = ['homme', 'femme'].flatMap((genre) => ['fine', 'moyenne', 'large'].map((carrure) => ({ genre, carrure })));
const tenue = (nom, famille) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 9, rarete: 'commun' }; return e; };
const FAMILLES = {
  epee: { tenue: tenue('mailles', 'epee'), autos: 3, sorts: ['entaille', 'coup_de_grace', 'bolas'] },
  arc: { tenue: tenue('affut', 'arc'), autos: 1, sorts: ['fleche_plombee', 'piege', 'pluie_fleches', 'nasse'], incante: 'tir_appuye' },
  baton: { tenue: tenue('encre', 'baton'), autos: 3, sorts: ['onde_froide', 'colonne_feu', 'tombeau_glace'], incante: 'boule_braise' },
};
const os = (c, nom, p) => V(...(p || [])).applyMatrix4(c.os[nom].matrixWorld);

/** Distance entre deux segments. */
function ecart(p1, q1, p2, q2) {
  const u = q1.clone().sub(p1), v = q2.clone().sub(p2), r = p1.clone().sub(p2), a = u.dot(u), e = v.dot(v), f = v.dot(r), c = u.dot(r), b = u.dot(v), den = a * e - b * b, b01 = (x) => Math.min(1, Math.max(0, x));
  let s = den > 1e-9 ? b01((b * f - c * e) / den) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = b01(-c / a); } else if (t > 1) { t = 1; s = b01((b - c) / a); }
  return p1.clone().addScaledVector(u, s).distanceTo(p2.clone().addScaledVector(v, t));
}
/** De combien la peau de cette main manque la poignée (0 : elle la touche). rayon : demi-épaisseur de la poignée. */
function manque(c, cote, nomOs, rayon) {
  c.group.updateMatrixWorld(true); c.skeleton.update();
  const G = c.mesh.geometry.attributes, noms = laBanque().os, inv = c.os[nomOs].matrixWorld.clone().invert(), v = V(); let d = 9;
  for (let i = 0; i < G.position.count; i++) {
    const g = G.aRangee.getX(i); if ((g !== RANGEES.mains && g !== RANGEES.peau) || !noms[G.skinIndex.getX(i)][0].match(/^(hand|index|middle|ring|pinky|thumb)_/)?.input.includes(`_${cote}`)) continue;
    c.mesh.getVertexPosition(i, v).applyMatrix4(c.mesh.matrixWorld).applyMatrix4(inv); if (Math.abs(v.y) < (nomOs === 'arme' ? 0.5 : 0.045)) d = Math.min(d, Math.abs(Math.hypot(v.x, v.z) - rayon));
  }
  return d;
}

/** Joue toute la partie d'un corps ; rend le pire de chaque mesure : { valeur, ou }. */
function joue(perso, famille) {
  const F = FAMILLES[famille], hero = createHero({ perso: valide(perso), equipement: F.tenue }), c = hero.corps, A = hero.acteur, a = c.arme;
  const h = { x: 0, z: 0, yaw: 0, alive: true, deadT: 0, targetId: null, inCombat: false, blow: null, whirl: null, charge: null, bond: null, incante: null, effets: {} }, state = { hero: h, map: null }, pire = {}, avant = {}, pied = [null, null];
  let scene = '';
  let image = 0; const note = (nom, valeur) => { assert.ok(Number.isFinite(valeur), `${nom} n'est pas un nombre : ${scene}`); if (!(valeur <= pire[nom]?.valeur)) pire[nom] = { valeur, ou: `${perso.genre} ${perso.carrure}, ${famille}, ${scene}, image ${image}` }; };
  function mesure(vif) {
    for (const nom of ['Head', 'pelvis']) {                                                                          // la secousse : ce qui change de vitesse en une image
      const p = os(c, nom).sub(hero.group.position).applyAxisAngle(HAUT, -h.yaw), q = avant[nom], v = q && p.clone().sub(q.p);
      if (v && q.v && !vif) note(`secousse ${nom}`, v.distanceTo(q.v)); avant[nom] = { p, v };
    }
    if (!h.alive) return;
    for (let i = 0; i < 2; i++) {                                                                                    // à plat : l'avant du pied au sol et le talon aussi
      const g = i ? 'l' : 'r', b = os(c, `ball_${g}`), plat = A.appuis.F[i].pose && b.y < 0.02 && os(c, `foot_${g}`).y < 0.092;
      if (plat && pied[i]) note('glisse', Math.hypot(b.x - pied[i].x, b.z - pied[i].z)); pied[i] = plat ? pied[i] || b : null; note('pied sous terre', 0.015 - b.y);
    }
    const [bas, haut] = famille === 'arc' ? [a.pointes[1], a.pointes[0]] : [famille === 'baton' ? a.base : [0, 0.12, 0], a.pointe], p = os(c, a.os, bas), q = os(c, a.os, haut), m = os(c, a.os);
    note(A.P[POSEE] > 0 ? 'épée plantée trop bas' : 'arme sous terre', -Math.min(p.y, q.y));
    if (h.repas) { note('genou sous terre', 0.05 - Math.min(os(c, 'calf_l').y, os(c, 'calf_r').y)); note('fesses sous terre', 0.13 - os(c, 'pelvis').y); }
    for (const [de, vers, r] of [['pelvis', 'spine_03', 0.12], ['neck_01', 'Head', 0.07], ['thigh_r', 'calf_r', 0.06], ['thigh_l', 'calf_l', 0.06], ['calf_r', 'foot_r', 0.045], ['calf_l', 'foot_l', 0.045]]) { const u = os(c, de), w = os(c, vers); note('arme dans le corps', r - (famille === 'arc' ? Math.min(ecart(p, m, u, w), ecart(m, q, u, w)) : ecart(p, q, u, w))); }
    if (famille === 'arc' && A.P[46] > 0.995) { const k = c.os.corde.position, r = hero.corps.repos.corde.lp; note('corde de travers', Math.hypot(k.x - r.x, k.y - r.y)); }   // elle suit les doigts : ils ne doivent pas la tirer hors du plan de l'arc
    for (const b of hero.pantin.bras) note('poignet', b.plie);
  }
  /** t secondes à la vitesse (vx : vers sa gauche, vz : devant lui). vif : charge et bond, trop brusques pour parler de secousse. */
  const va = (nom, t, vx = 0, vz = 0, w = 0, vif = false) => {
    scene = nom; image = 0; for (let n = Math.round(t / DT); n > 0; n--) { image++;
      const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw); h.x += (vx * cy + vz * sy) * DT; h.z += (vz * cy - vx * sy) * DT; h.yaw += w * DT; for (const k of ['blow', 'whirl', 'bond', 'incante', 'repas']) if (h[k] && (h[k].t += DT) >= h[k].dur) h[k] = null; if (!h.alive) h.deadT += DT;
      hero.update(DT, state); mesure(vif);
    }
  };
  const mains = () => { note('main hors de la poignée', manque(c, famille === 'arc' ? 'l' : 'r', a.os, famille === 'arc' ? 0.016 : 0.014)); };
  const coup = (id, variant, hitAt, dur) => { h.blow = { kind: id, variant, t: 0, hitAt, dur }; };

  hero.update(DT, state); va('repos', 1); mains(); va('départ', 0.6, 0, 5.4); va('course', 1.2, 0, 5.4); va('virage', 0.7, 0, 5.4, 2.2); va('arrêt', 0.8); va('sur place', 1, 0, 0, 2.4); va('marche', 1, 0, 1.5);
  h.inCombat = true; va('garde', 1.2); mains(); va('de côté', 1, -4.6); va('volte-face', 0.6, 4.6); va('recul', 1, 0, -3.2); va('course en garde', 0.8, 0, 5.4); va('arrêt en garde', 0.6);
  for (let k = 0; k < F.autos; k++) { coup('auto', k, 0.2, 0.5); va(`coup ${k}`, 0.2); mains(); va(`coup ${k}`, 0.6); }
  for (const id of F.sorts) { coup(id, 0, SORTS[id].impact ?? 0.2, SORTS[id].dureeGeste ?? 0.5); va(id, 1); }
  if (F.incante) { h.incante = { id: F.incante, t: 0, dur: 1.2 }; va('incantation', 1.1); mains(); va('incantation', 0.1); coup(F.incante, 0, 0, 0.4); va('lâcher', 0.7); h.bond = { t: 0, dur: 0.42, genre: 'derobade' }; va('bond', 0.42, 0, -19, 0, true); va('après le bond', 0.6); } else {
    hero.onEvent({ type: 'shield_start' }, state); va('parade', 0.8); h.whirl = { t: 0, dur: 3 }; va('tourbillon', 3.6); h.charge = {}; va('charge', 0.4, 0, 20, 0, true); h.charge = null; hero.onEvent({ type: 'charge_end' }, state); va('frein', 0.7);
  }
  h.mur = {}; va('mur', 0.8); va('mur en marchant', 0.6, 0, 1.5); h.mur = null; va('garde baissée', 0.5);
  coup('auto', 0, 0.2, 0.5); va('coup en courant', 0.7, 0, 5.4); va('arrêt', 0.5);
  // le repas : entier, enchaîné sur un autre, quitté pour marcher, pour frapper, à peine commencé ; en se tournant ; puis tout est comme avant
  const haut = () => os(c, 'pelvis').y, pain = new THREE.Matrix4(), assied = () => { h.repas = { t: 0, dur: REPAS.duree }; };
  h.inCombat = false; va('repos avant le repas', 1.5); const debout = haut(); let bas = 9, n = 0;
  /** Secondes avant que le bassin passe `y`. */
  const passe = (nom, y, monte, vz = 0) => { for (n = 0; n < 90 && (monte ? haut() < y : haut() > y); n++) va(nom, DT, 0, vz); return n * DT; };
  assied(); passe('repas, il se baisse', debout * 0.7, false); assied(); for (const b of BOUCHEES) {
    va('repas', b - h.repas.t); assert.ok(hero.pain(pain) > 0, 'pas de pain à la bouche'); note('pain loin de la bouche', V(0, 0, PAIN.bout).applyMatrix4(pain).distanceTo(os(c, 'bouche_l').lerp(os(c, 'bouche_r'), 0.5)));
  }
  va('repas', 0.6); bas = haut(); assert.equal(hero.pain(pain), 0, 'le pain est fini'); va('repas, la fin', REPAS.duree - h.repas.t + DT / 2); assert.ok(!h.repas);
  note('se relever', passe('repas, il se relève', debout - 0.03, true)); va('repos après le repas', 0.6); note('pas revenu debout', Math.abs(haut() - debout)); note('pas revenu debout', A.P[POSEE] + Math.abs(A.P[BOUCHE]));
  if (famille === 'epee') note('épée mal reprise', c.os.arme.position.distanceTo(c.repos.arme.lp) + c.os.arme.quaternion.angleTo(c.repos.arme.lq)); mains();
  assied(); note('se baisser', passe('repas, il se baisse', bas + 0.03, false)); va('repas en se tournant', 1.6, 0, 0, 1.2); assied(); va('repas enchaîné', 2);
  h.repas = null; note('partir', passe('repas quitté pour marcher', debout - 0.08, true, 5.4)); va('repas quitté pour marcher', 0.7, 0, 5.4); va('arrêt', 0.5);
  assied(); va('repas', 3); h.repas = null; h.inCombat = true; coup('auto', 0, 0.2, 0.5); va('repas quitté pour frapper', 0.2); mains(); va('repas quitté pour frapper', 0.8);
  assied(); va('repas à peine commencé', 0.25); h.repas = null; va('repas à peine commencé', 0.8); assied(); va('repas', 2); hero.onEvent({ type: 'hit', target: 'hero' }, state); h.repas = null; va('repas, touché', 0.7);
  hero.onEvent({ type: 'hit', target: 'hero' }, state); va('touché', 0.6); h.alive = false; va('mort', 2); h.alive = true; h.deadT = 0; va('se relève', 1.6);
  hero.dispose(); return pire;
}

describe('Les animations du héros', () => {
  const pire = {};
  before(async () => {
    await chargeHumains();
    for (const perso of CORPS) for (const f in FAMILLES) for (const [nom, m] of Object.entries(joue(perso, f))) if (!(m.valeur <= pire[nom]?.valeur)) pire[nom] = m;
    if (process.env.MESURES) for (const nom in pire) console.log(nom.padEnd(26), pire[nom].valeur.toFixed(4), pire[nom].ou);
  });
  const borne = (titre, nom, max) => test(titre, () => assert.ok(pire[nom].valeur <= max, `${nom} : ${pire[nom].valeur.toFixed(4)} pour ${max} (${pire[nom].ou})`));
  borne('la main touche la poignée (1,5 cm)', 'main hors de la poignée', 0.015);
  borne('la corde reste dans le plan de l\'arc (4 cm)', 'corde de travers', 0.04);
  borne('un pied à plat ne glisse pas (1 cm)', 'glisse', 0.01);
  borne('les pieds ne s\'enfoncent pas (1 cm)', 'pied sous terre', 0.01);
  borne('la tête ne saute pas (8 cm par image d\'écart)', 'secousse Head', 0.08);
  borne('le bassin ne saute pas (5 cm par image d\'écart)', 'secousse pelvis', 0.05);
  borne('l\'arme reste hors de terre (2,5 cm)', 'arme sous terre', 0.025);
  borne('l\'arme ne fait qu\'effleurer le corps (5 cm sous la peau, le temps d\'un coup)', 'arme dans le corps', 0.05);
  borne('aucun poignet cassé (70 degrés)', 'poignet', 1.22);
  borne('le repas : à chaque bouchée le pain est à la bouche (2 cm)', 'pain loin de la bouche', 0.02);
  borne('le repas : le genou se pose sans s\'enfoncer', 'genou sous terre', 0.01);
  borne('le repas : il s\'assied sur son talon, pas dans la terre', 'fesses sous terre', 0);
  borne('le repas : l\'épée est plantée de quelques centimètres', 'épée plantée trop bas', 0.07);
  borne('le repas : il se baisse en moins de 0,45 s', 'se baisser', 0.45);
  borne('le repas : il se relève en moins de 0,45 s', 'se relever', 0.45);
  borne('le repas : il part aussitôt (0,25 s)', 'partir', 0.25);
  borne('le repas : il revient debout comme avant (2 cm)', 'pas revenu debout', 0.02);
  borne('le repas : l\'épée revient exactement dans la main', 'épée mal reprise', 0.001);
  test('changer d’arme pendant qu’il flâne, à n’importe quel moment : le nouveau héros n’hérite pas du geste de l’ancien', () => {
    for (const de in FAMILLES) for (const vers in FAMILLES) for (const t of [3, 9, 14, 17.5, 20]) {
      const hero = createHero({ perso: valide(CORPS[0]), equipement: FAMILLES[de].tenue }), ou = `${de} → ${vers} après ${t} s`;
      for (let i = 0; i < t * 60; i++) hero.vitrine(DT);
      hero.habille({ perso: CORPS[0], equipement: FAMILLES[vers].tenue });
      for (let i = 0; i < 30; i++) assert.doesNotThrow(() => hero.vitrine(DT), ou);
      const tete = os(hero.corps, 'Head'); assert.ok(tete.y > 1.2 && tete.y < 2.2, ou);
    }
  });
});

describe('Les figurants', () => {
  before(() => chargeHumains());
  const sain = (f, ou) => { for (const nom in f.corps.os) for (const v of f.corps.os[nom].matrixWorld.elements) if (!Number.isFinite(v)) assert.fail(`${nom} : ${ou}`); };
  const ESPECES = ['brigand', 'brigand_archer', 'chef_brigand', 'garde_dechu', 'tireur_dechu', 'capitaine'];
  const monstre = (espece, id = 3) => ({ id, espece, x: 0, z: 4, yaw: Math.PI, speed: 0, size: 1, mode: 'chase', modeT: 0, bite: null, technique: null, pare: 0, recup: 0, desequilibre: 0, effets: {}, deadT: 0 });

  test('les gens du refuge vivent sans jamais se casser, et regardent le joueur', () => {
    for (const id in HABITUDES) {
      const f = createHabitant(id); f.place(0, 0, 0, null); const state = { hero: { x: 0, z: 9, alive: true }, map: null };
      for (let i = 0; i < 240; i++) { state.hero.z = 9 - i / 30; state.hero.x = 1.5; f.update(DT, state); } sain(f, id); f.dispose();
    }
  });
  test('chacun a ses habitudes, chez lui comme dehors', () => {
    assert.deepEqual(Object.keys(PNJS).filter((id) => PNJS[id].perso && !HABITUDES[id]), []);
    for (const id in HABITUDES) for (const nom of HABITUDES[id]) assert.ok(nom === 'canne' || nom in ATTITUDES, `${id} : ${nom}`);
    for (const id of ['mahaut', 'ysolde', 'petit_luc', 'perrine']) { const f = createHabitant(id, true).place(0, 0, 0, null), state = { hero: { x: 0, z: 9, alive: true }, map: null }; for (let i = 0; i < 60; i++) f.update(DT, state); sain(f, id); f.dispose(); }
  });
  test('quelqu’un qui change de place y va à pied : sans saut, sans traverser les arbres, et il s’arrête pour répondre', () => {
    const map = R.createMap('foret', 7), G = R.ZONES.foret.pnj.filter((p) => p.id === 'mahaut'), trajets = [[G[0], G[1]], [{ x: 2, z: -12, yaw: 0 }, { x: -5, z: -18, yaw: 1 }]];
    // et un arbre pile au milieu du chemin
    const a = map.trees.find((t) => [-3, 3].every((k) => { let libre = true; map.forNear(t.x + k, t.z, 1, (o) => { if (Math.hypot(o.x - t.x - k, o.z - t.z) < o.r + 1) libre = false; }); return libre; })); trajets.push([{ x: a.x - 3, z: a.z, yaw: 0 }, { x: a.x + 3, z: a.z, yaw: 0 }]);
    trajets.forEach(([de, a2], n) => {
      const f = createHabitant('mahaut', true).place(de.x, de.z, de.yaw, map), state = { hero: { x: de.x + 20, z: de.z, alive: true }, map }, droit = Math.hypot(a2.x - de.x, a2.z - de.z); let t = 0, pire = 0, long = 0, contre = 9;
      f.va(a2.x, a2.z, a2.yaw);
      for (; f.marche && t < 30; t += DT) {
        const x = f.x, z = f.z; f.avance(DT); f.update(DT, state); const d = Math.hypot(f.x - x, f.z - z); long += d; pire = Math.max(pire, d / DT); if (n === 2) contre = Math.min(contre, Math.hypot(f.x - a.x, f.z - a.z) - a.r);
        if (t > 0.5 && t < 0.5 + DT) { f.parle = true; const x1 = f.x, z1 = f.z; for (let i = 0; i < 60; i++) { f.avance(DT); f.update(DT, state); } assert.deepEqual([f.x, f.z], [x1, z1], 'on lui parle : il s’arrête'); f.parle = false; }
      }
      assert.deepEqual([f.x, f.z], [a2.x, a2.z], `trajet ${n} : arrivé`); assert.ok(pire < 3.5, `trajet ${n} : ${pire.toFixed(1)} m/s`); assert.ok(long < droit * 1.6 + 0.5, `trajet ${n} : ${long.toFixed(1)} m au lieu de ${droit.toFixed(1)}`); if (n === 2) assert.ok(contre > 0.2, `à ${contre.toFixed(2)} m du tronc`);
      sain(f, 'en marchant'); f.dispose();
    });
  });
  test('les ennemis humains, menés par le vrai jeu : chaque technique a son geste et frappe', () => {
    for (const espece of ESPECES) {
      assert.ok(estHumain(espece)); const s = R.createGame({ seed: 5, zone: BESTIAIRE[espece].zone, niveau: BESTIAIRE[espece].niveaux[1], classe: 'soldat', ouvert: true }), h = s.hero, coups = {}; const chezEux = s.mobs.find((m) => m.espece === espece) || s.mobs[0]; h.x = chezEux.homeX; h.z = chezEux.homeZ; s.mobs.length = 0; h.hp = h.maxHp = 1e7;   // loin du refuge, où personne n'attaque
     
      const mob = R.poseMob(s, espece, h.x, h.z + 5, { niveau: BESTIAIRE[espece].niveaux[1] }), f = createEnnemi(mob), arc = f.corps.arme.famille === 'arc'; mob.mode = 'chase'; mob.hp = mob.maxHp = 1e7; let avant = null, dernier = '';
      const image = () => {
        R.update(s, { avance: 0, cote: 0, tourne: 0 }, DT); mob.homeX = mob.x; mob.homeZ = mob.z; f.update(DT, mob, s); sain(f, `${espece} ${mob.technique?.id || mob.mode}`);
        // la pointe de l'épée fend l'air, ou la corde claque, ou l'autre main lance
        dernier = mob.technique?.id || (mob.bite ? 'coup' : dernier); const p = [arc ? f.corps.os.corde.position.clone() : f.swordTip(V()), os(f.corps, 'hand_l')]; if (avant && dernier) p.forEach((q, k) => { coups[dernier] = Math.max(coups[dernier] || 0, q.distanceTo(avant[k]) / DT); }); avant = p;
      };
      for (let i = 0; i < 12 / DT; i++) image();
      for (const def of Object.values(BESTIAIRE[espece].techniques)) { for (let i = 0; mob.technique && i < 8 / DT; i++) image(); mob.entree = def; mob.mode = 'chase'; for (let i = 0; i < 4 / DT; i++) image(); }
      if (process.env.MESURES) console.log(espece, Object.entries(coups).map(([k, v]) => `${k} ${v.toFixed(0)} m/s`).join(', '));
      for (const id of Object.keys(BESTIAIRE[espece].techniques)) { assert.ok(TECHNIQUES[id], `${espece} : aucun geste pour ${id}`); assert.ok(coups[id] > 7 && coups[id] < 70, `${espece} : ${id} à ${coups[id]?.toFixed(0)} m/s`); }
      assert.ok(coups.coup > 7, `${espece} n'a pas frappé`);
      mob.hp = 1; hurtMob(s, mob, 10, 'auto'); assert.equal(mob.mode, 'dead'); for (let i = 0; i < 3 / DT; i++) f.update(DT, mob, s); mob.deadT = 9; f.update(DT, mob, s); sain(f, `${espece} mort`); f.dispose();
    }
  });
  test('huit figurants et le héros tiennent dans l\'image d\'un téléphone', () => {
    const foule = Array.from({ length: 8 }, (_, i) => { const m = monstre(ESPECES[i % 6], i + 1); m.x = i - 4; m.speed = 3; return [createEnnemi(m), m]; }), state = { hero: { x: 0, z: 0, alive: true }, map: null };
    const passe = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) for (const [f, m] of foule) { m.z += i & 64 ? 0.05 : -0.05; f.update(DT, m, state); } return (performance.now() - t0) / n; };
    passe(120); const ms = Math.min(passe(120), passe(120), passe(120)); if (process.env.MESURES) console.log(`huit ennemis : ${ms.toFixed(2)} ms par image`);
    assert.ok(ms < 3, `${ms.toFixed(2)} ms`); for (const [f] of foule) f.dispose();
  });
});

describe('L’image suit l’histoire (jeu/vivants.js)', () => {
  before(() => Promise.all([chargeHumains(), chargeBetes()]));
  const IMMOBILE = { avance: 0, cote: 0, tourne: 0 };
  /** Une partie, sa scène et une caméra au-dessus du personnage. */
  const monde = (o) => {
    const s = R.createGame({ seed: 7, niveau: 6, ...o }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 0.5, 0.3, 160), V = createVivants(scene, null);
    V.prepare(s); V.synchronise(s); V.synchroniseGens(s);
    const M = { s, V, scene, image(n = 1) { for (let i = 0; i < n; i++) {
      for (const e of R.update(s, IMMOBILE, DT)) V.onEvent(e, s);
      const h = s.hero; h.hp = h.maxHp; cam.position.set(h.x, 26, h.z + 13); cam.lookAt(h.x, 1, h.z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); V.update(DT, s, cam);
    } }, va(x, z) { s.hero.x = x; s.hero.z = z; } };
    return M;
  };
  const g2 = { faites: ['f1', 'f2', 'f3', 'g1', 'f4'], encours: { g2: {} } };

  test('les monstres que l’histoire amène ont leur vue, ceux qu’elle retire n’en ont plus', () => {
    const { s, V, image, scene } = monde({ quetes: g2 }); image(5); assert.equal(V.vues.size, s.mobs.length);
    const n = s.mobs.length, avant = scene.children.length; s.camp.tout = true; s.monde.change = true; image(1); assert.ok(s.mobs.length > n + 3, `${n} puis ${s.mobs.length} monstres`); assert.ok(V.vues.size <= n + 1, 'une seule vue neuve par image');
    image(s.mobs.length); assert.deepEqual([...V.vues.keys()].sort(), s.mobs.map((m) => m.id).sort());
    s.camp.tout = false; s.monde.change = true; image(5); assert.ok(s.mobs.length < n + 3); assert.deepEqual([...V.vues.keys()].sort(), s.mobs.map((m) => m.id).sort());
    assert.ok(scene.children.length <= avant + s.mobs.length, 'rien ne traîne dans la scène'); V.vide(); assert.equal(scene.children.length, 0);
  });
  test('toutes les espèces de la zone attendent, cachées, avant qu’on en ait besoin', () => {
    for (const zone in R.ZONES) { const { V, scene, s } = monde({ zone, niveau: 3 }), vues = V.vues.size + V.gens.size; assert.ok(scene.children.length >= vues + new Set(R.ZONES[zone].meutes.map((m) => m.espece)).size, zone); assert.ok(scene.children.every((o) => !o.visible)); assert.ok(s.mobs.length >= 0); V.vide(); assert.equal(scene.children.length, 0, zone); }
  });
  test('ceux que l’histoire fera venir sont habillés d’avance, et personne deux fois : jamais une image arrêtée pour ça', () => {
    for (const [zone, faites, encours, suite] of [['foret', ['f1'], { f2: {} }, ['f2', 'f3', 'g1', 'f4', 'g2', 'g3', 'g4', 'f5', 'g5', 'f8', 'f9']], ['marais', R.ORDRE_QUETES.filter((q) => R.QUETES[q].zone === 'foret'), {}, R.ORDRE_QUETES.filter((q) => R.QUETES[q].zone === 'marais')]]) {
      const { s, V, image, scene } = monde({ zone, quetes: { faites, encours } }), corps = new Set([...V.reserve.values(), ...V.gens.values()].map((g) => g.f)); s.mobs.length = 0; image(3);
      assert.ok(V.reserve.size >= 2 && [...V.reserve.values()].every((g) => !g.f.group.parent), 'hors de la scène, elles ne coûtent rien');
      for (const q of suite) { s.quetes.encours = {}; s.quetes.faites.push(q); s.monde.change = true; image(3); for (let i = 0; i < 90; i++) image(1); for (const g of V.gens.values()) assert.ok(corps.has(g.f), `${q} : ${g.id} habillé en plein jeu`); }
      assert.equal(V.gens.size, s.pnj.length);
      if (zone === 'foret') for (const code of ['planter', 'poster:ysolde', 'poster:odon', 'rappeler', 'poster:petit_luc', 'rappeler']) { s.camp.grade = 5; assert.ok(R.agitRelais(s, 'relais_coupes', code).ok, code); image(100); for (const g of V.gens.values()) assert.ok(corps.has(g.f), `${code} : ${g.id}`); }
      V.vide(); assert.equal(V.reserve.size, 0); assert.equal(scene.children.length, 0);
    }
  });
  test('un corps caché ne recalcule pas ses os ; dès qu’on le voit, il est à jour', () => {
    const { V, scene, image } = monde({ quetes: g2 }); image(2); scene.updateMatrixWorld(); const v = [...V.vues.values()].find((q) => !q.group.visible); let os = null; v.group.traverse((o) => { if (o.isBone) os ??= o; });
    const avant = os.matrixWorld.elements[12]; v.group.position.x += 5; scene.updateMatrixWorld(); assert.equal(os.matrixWorld.elements[12], avant); v.group.visible = true; scene.updateMatrixWorld(); assert.ok(Math.abs(os.matrixWorld.elements[12] - avant - 5) < 1e-4); V.vide();
  });
  test('tout près on y va à pied, plus loin on s’efface et on réapparaît, un nouveau venu arrive en douceur', () => {
    const { s, V, image, va } = monde({ quetes: g2 }), fini = (i) => { s.quetes.encours.g2.compte[i] = 1; s.monde.change = true; }; s.mobs.length = 0; s.monde.attend = false; va(54.5, 30); image(3);
    const g = V.gens.get('mahaut'), dissous = (q) => q.f.corps.mesh.material.userData.dissolve.value; assert.equal(g.f.group.visible, true); assert.equal(dissous(g), 0, 'déjà là quand on arrive');
    fini(1); image(20); assert.ok(V.gens.get('mahaut') === g, 'la même'); assert.ok(g.f.marche && V.enMarche); const p = s.pnj.find((q) => q.id === 'mahaut'); assert.ok(Math.hypot(p.x - g.x, p.z - g.z) > 1, 'la règle est déjà là-bas, pas elle');
    V.parleA('mahaut'); image(1); const x = g.x; image(60); assert.equal(g.x, x, 'on lui parle'); V.parleA(null); image(200); assert.deepEqual([g.x, g.z, g.f.marche], [p.x, p.z, false]);
    // elle rejoint le camp quand on ne la voit plus
    fini(2); image(5); assert.ok(V.gens.get('mahaut') === g); va(-1, 4); for (let i = 0; i < 40 && V.gens.get('mahaut') === g; i++) image(1); const h = V.gens.get('mahaut'); assert.ok(h !== g); assert.ok(Math.hypot(h.x, h.z) < 20); assert.ok(dissous(h) > 0.8, 'elle apparaît en douceur');
    let avant = dissous(h); for (let i = 0; i < 70; i++) { image(1); const d = dissous(h); assert.ok(d <= avant && avant - d < 0.05); avant = d; } assert.equal(avant, 0);
    // quelqu'un s'en va sous nos yeux, trop loin pour marcher
    const b = V.gens.get('brune'), q = s.pnj.find((o) => o.id === 'brune'), n = V.gens.size; assert.ok(b.f.group.visible); q.x += VUE.apied + 3; V.onEvent({ type: 'pnj_change' }, s); image(2); assert.ok(b.f.group.parent, 'elle finit de s’effacer'); assert.ok(dissous(b) > 0 && dissous(b) < 0.2);
    image(60); const c = V.gens.get('brune'); assert.ok(c !== b && c.f === b.f, 'puis le même corps apparaît là-bas'); assert.deepEqual([c.x, c.z, c.f.x], [q.x, q.z, q.x]); assert.equal(V.gens.size, n); V.vide();
  });
});
