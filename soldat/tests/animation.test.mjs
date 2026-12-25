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
  test('les ennemis humains, menés par le vrai jeu : chaque technique a son geste et frappe', () => {
    for (const espece of ESPECES) {
      assert.ok(estHumain(espece)); const s = R.createGame({ seed: 5, zone: BESTIAIRE[espece].zone, niveau: BESTIAIRE[espece].niveaux[1], classe: 'soldat' }), h = s.hero, coups = {}; const chezEux = s.mobs.find((m) => m.espece === espece) || s.mobs[0]; h.x = chezEux.homeX; h.z = chezEux.homeZ; s.mobs.length = 0; h.hp = h.maxHp = 1e7;   // loin du refuge, où personne n'attaque
     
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
