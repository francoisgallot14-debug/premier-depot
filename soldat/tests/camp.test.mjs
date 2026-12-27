// Le camp qui grandit et la forêt qui s'ouvre (docs/CAMP.md) : la petite langue, la Blême, ce qui se construit, les grades, les relais,
// les braises, les vieilles parties. « node --test tests/camp.test.mjs »
// La question de fond : à aucun moment on n'est coincé, ni envoyé là où l'on ne peut pas aller.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { hurtMob } from '../src/core/mobs.js';
import { hurtHero } from '../src/core/heros.js';
import { creeBrume, distFormes } from '../src/core/brume.js';
import { majCamp, ouRevenir, promeut, refusBrume, relaisUtile, renomDe, sousLanterne } from '../src/core/camp.js';
import { degage } from '../src/core/map.js';
import { creeJoueur, navDe, partieA } from './histoire.mjs';

const { ZONES, QUETES, ORDRE_QUETES, GRADES, CAMP, RECRUES, vrai } = R;
const PAS = 1 / 60, Z = ZONES.foret, T = Z.territoires, RAYON = R.SOLDAT.rayon;
const HISTOIRE = ORDRE_QUETES.filter((id) => QUETES[id].histoire), FORET = HISTOIRE.filter((id) => QUETES[id].zone === 'foret');
/** L'histoire, juste avant cette quête. */
const avant = (id) => HISTOIRE.slice(0, HISTOIRE.indexOf(id));
const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ───────────────────────── Jouer vite, avec les vrais boutons ─────────────────────────

/** Une partie. `quetes` : { faites, encours }. Le camp est donné, pour que rien ne soit « rattrapé ». */
const partie = (faites = [], encours = {}, o = {}) => R.createGame({ seed: 7, graineButin: 5, quetes: { faites: [...faites], encours: structuredClone(encours) }, camp: {}, ...o });
/** Laisse passer le temps ; il ne meurt pas de ce qui passe par là. */
function passe(s, t, input = {}) { const ev = []; for (let k = 0; k < t; k += PAS) { if (s.hero.alive) s.hero.hp = s.hero.maxHp; ev.push(...R.update(s, input, PAS)); } return ev; }
const pose = (s, x, z) => Object.assign(s.hero, { x, z, vx: 0, vz: 0 });
/** Se tient là, ou à la place libre la plus proche : qu'on puisse y venir à pied est vérifié. */
function va(s, p, r = 2.2) {
  const n = navDe(s.map), c = n.pres(p.x, p.z, r);
  assert.ok(c >= 0, `pas de place en ${p.x}, ${p.z} (${s.zone}) ; faites : ${s.quetes.faites} ; en cours : ${Object.keys(s.quetes.encours)}`);
  pose(s, n.x(c), n.z(c));
  return passe(s, 0.25);
}
const range = (s, z) => { if (s.zone !== z) { const r = R.changeZone(s, z); assert.ok(r.ok, r.reason); passe(s, PAS); } };
const zoneDuPnj = (p) => Object.keys(ZONES).find((z) => ZONES[z].tableau.id === p || ZONES[z].pnj.some((o) => o.id === p));
function appuie(s, type, id) {
  const p = R.interactionProche(s);
  assert.ok(p?.type === type && p.id === id, `« ${type} ${id} » attendu, on a « ${p?.type} ${p?.id} » en ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
  const r = R.interagit(s);
  assert.ok(r.ok, r.reason);
  passe(s, PAS);
}
const enVie = (s, b) => s.mobs.find((w) => w.mode !== 'dead' && !w.renfort && [b.espece].flat().includes(w.espece) && (!b.unique || w.nom === b.unique));
/** Un seul pas d'un but : une bête, un objet, un lieu, une parole. */
function unPas(s, id, i) {
  const q = QUETES[id], b = q.buts[i], e = s.quetes.encours[id];
  range(s, b.zone || (b.pnj ? zoneDuPnj(b.pnj) : q.zone));
  const z = ZONES[s.zone];
  if (b.type === 'tuer' || b.type === 'butin') {
    let w = enVie(s, b);
    for (let k = 0; !w && k < 40; k++) { passe(s, 1); w = enVie(s, b); }
    assert.ok(w, `${id} : plus de ${b.espece} en vie`);
    assert.ok(navDe(s.map).pres(w.homeX, w.homeZ, 6) >= 0, `${id} : ${w.nom} hors d'atteinte`);
    for (let k = 0; k < 600 && (w.mode !== 'dead' || w.seReleve > 0); k++) { if (w.mode !== 'dead') hurtMob(s, w, 1e7, 'auto'); passe(s, PAS); }
  } else if (b.type === 'parler') {
    const p = R.placePnj(s, b.pnj);
    assert.ok(p, `${id} : ${b.pnj} n'est nulle part`);
    va(s, p, 3); appuie(s, 'pnj', b.pnj);
  } else if (b.type === 'atteindre') va(s, z.lieux.find((l) => l.id === b.lieu), 6);
  else if (b.type === 'ramasser') {
    const o = s.objetsSol.find((x) => x.objet === b.objet && navDe(s.map).pres(x.x, x.z, 2) >= 0);
    assert.ok(o, `${id} : pas de ${b.objet} à portée`);
    va(s, o); appuie(s, 'objet', o.uid);
  } else if (b.lieu === 'veilleuse') { va(s, z.veilleuse, 5); appuie(s, 'veilleuse', s.zone); } else {
    const l = z.points.find((p) => (b.lieux || [b.lieu]).includes(p.id) && !e.vus?.includes(p.id));
    va(s, l); appuie(s, 'point', l.id);
  }
}
const prochainBut = (s, id) => R.butsDe(s, id).findIndex((b) => !b.fait && !b.ferme);
/** Fait tous les buts. `entre(s)` : entre deux pas ; peut rendre une autre partie (rechargée). */
function accomplit(s, id, entre) {
  for (let k = 0; !R.estPrete(s, id); k++) {
    const i = prochainBut(s, id);
    assert.ok(i >= 0 && k < 90, `${id} n'avance plus`);
    unPas(s, id, i);
    s = entre?.(s, id) || s;
  }
  return s;
}
/** Va voir celui qui donne la quête, ou à qui la rendre (le tableau, pour un contrat). */
function chez(s, pnj, id) { const p = R.placePnj(s, pnj); assert.ok(p, `${id} : ${pnj} n'est nulle part`); range(s, p.zone); va(s, p, 3); }
function prend(s, id) {
  const n = QUETES[id].niveau;
  if (s.hero.niveau < n) { s.hero.niveau = n; R.recalcule(s); s.hero.hp = s.hero.maxHp; }
  chez(s, QUETES[id].contrat ? Z.tableau.id : QUETES[id].donneur, id);
  const r = R.prendQuete(s, id);
  assert.ok(r.ok, `${id} : ${r.reason}`);
  passe(s, PAS);
}
function rends(s, id) {
  chez(s, QUETES[id].contrat ? Z.tableau.id : QUETES[id].rend, id);
  const r = R.rendQuete(s, id, 0);
  assert.ok(r.ok, `${id} : ${r.reason}`);
  s.sac.length = 0;                                       // jamais plein : ce n'est pas la question ici
  return passe(s, PAS);
}
/** Reçoit chez Brune les grades mérités. Rend ceux qu'elle a donnés. */
function grades(s) { const l = []; while (R.promotionPrete(s)) { chez(s, 'brune', 'grade'); l.push(promeut(s).rang); passe(s, PAS); } return l; }
const vivants = (s) => s.mobs.filter((w) => w.mode !== 'dead');
/** Les quêtes qu'on peut prendre en ce moment, sans les contrats. */
const proposees = (s) => ORDRE_QUETES.filter((id) => R.disponible(s, id) && !QUETES[id].contrat);
/** Rien ne nous envoie dans la Blême, et il y a toujours quelque chose à faire. */
function juge(s, quoi) {
  const h = s.hero, m = s.map, noye = (p, d = 0) => m.brume && m.brume.dist(p.x, p.z) > d;
  if (h.alive) {
    const p = R.collide(m, { x: h.x, z: h.z }, RAYON - 0.02);
    assert.ok(ecart(p, h) < 0.12, `${quoi} : coincé en ${h.x.toFixed(2)}, ${h.z.toFixed(2)}`);
    assert.ok(!noye(h, -0.3), `${quoi} : dans la Blême`);
  }
  for (const q of R.suivi(s)) if (q.ou.ici) assert.ok(!noye(q.ou), `${quoi} : ${q.id} mène dans la Blême (${q.ou.nom})`);
  const c = R.cap(s);
  assert.ok(c && Number.isFinite(c.x) && c.nom, `${quoi} : pas de cap`);
  if (c.ici) assert.ok(!noye(c), `${quoi} : le cap mène dans la Blême (${c.nom})`);
  for (const w of vivants(s)) assert.ok(!noye({ x: w.homeX, z: w.homeZ }, -1), `${quoi} : ${w.nom} vit dans la Blême`);
}

// ───────────────────────── La petite langue ─────────────────────────

describe('« Est-ce que c’est vrai, maintenant ? »', () => {
  const s = { quetes: { faites: ['f1'], encours: { g1: { compte: [1, 0, 3, 1], vus: ['pieu_4'] } } }, camp: { grade: 2, relais: { relais_nord: 'odon', relais_sud: 'lanterne' }, rempart: 'pierre' }, veilleuses: ['foret'] };
  const oui = (...l) => l.forEach((c) => assert.equal(vrai(s, c), true, JSON.stringify(c))), non = (...l) => l.forEach((c) => assert.equal(vrai(s, c), false, JSON.stringify(c)));
  test('chaque mot veut dire ce qu’il dit', () => {
    oui(undefined, null, [], 'f1', 'f1+', 'g1+', 'g1:0', 'g1@pieu_4', 'grade:0', 'grade:2', 'veilleuse:foret', 'poste:odon', 'mur:pierre');
    non('g1', 'f2', 'f2+', 'g1:1', 'g1:2', 'g1:3', 'g1@pieu_1', 'grade:3', 'veilleuse:marais', 'poste:ysolde', 'mur:chene', { un: [] });
  });
  test('« contrat » : un contrat est en cours, ou l’on en a déjà rendu un', () => {
    assert.deepEqual([{ quetes: { faites: ['f1'], encours: { f2: { compte: [0] } } } }, { quetes: { faites: [], encours: { kf1: { compte: [0] } } } }, { camp: { contrats: 1 } }, {}].map((o) => vrai(o, 'contrat')), [false, true, true, false]);
  });
  test('une quête rendue garde vrais ses buts et ses lieux', () => oui('f1:0', 'f1@nimporte'));
  test('le contraire, tout à la fois, au moins un, et l’un dans l’autre', () => {
    oui('!f2', '!g1:1', '!grade:3', ['f1', 'g1+'], { un: ['f2', 'f1'] }, ['f1', { un: ['f2', ['g1:0', '!f3']] }]);
    non('!f1', ['f1', 'f2'], { un: ['f2', 'f3'] }, ['f1', { un: ['f2', 'f3'] }]);
  });
  test('un état presque vide ne casse rien', () => { for (const c of ['f1', 'f1+', 'g1:2', 'g1@pieu_1', 'grade:1', 'veilleuse:foret', 'poste:odon', 'mur:pierre']) assert.equal(vrai({}, c), false, c); });
  test('les données ne parlent que de choses qui existent', () => {
    const lieux = new Set(Z.points.map((p) => p.id)), ids = new Set(T.map((t) => t.id));
    const bon = (c, ou) => {
      if (c == null) return;
      if (Array.isArray(c)) return c.forEach((x) => bon(x, ou));
      if (typeof c === 'object') return c.un.forEach((x) => bon(x, ou));
      const t = c.replace(/^!/, ''), m = /^(?:contrat|grade:[1-5]|veilleuse:(foret|marais|cols)|poste:(\w+)|mur:(chene|pierre)|(\w+?)(?:\+|:(\d+)|@(\w+))?)$/.exec(t);
      assert.ok(m, `${ou} : « ${c} »`);
      if (m[2]) assert.ok(RECRUES.includes(m[2]), `${ou} : ${c}`);
      if (m[4]) assert.ok(QUETES[m[4]], `${ou} : ${c}`);
      if (m[5]) assert.ok(QUETES[m[4]].buts[+m[5]], `${ou} : ${c}`);
      if (m[6]) assert.ok(lieux.has(m[6]) && QUETES[m[4]].buts.some((b) => (b.lieux || [b.lieu]).includes(m[6])), `${ou} : ${c}`);
    };
    for (const z of Object.values(ZONES)) {
      for (const l of ['evolutions', 'territoires', 'pnj', 'meutes', 'points', 'coffres', 'caches', 'passages', 'objets']) for (const o of z[l] || []) for (const k of ['si', 'des', 'jusqua', 'revient']) bon(o[k], `${z.id}.${l} ${o.id || o.espece || o.objet}`);
      bon(z.tableau.si, z.id); bon(z.toutOuvert, z.id);
    }
    for (const g of GRADES) bon(g.si, g.nom);
    for (const t of T) assert.ok(t.id === 'clairiere' ? !t.par : ids.has(t.par), `${t.id} : par où y va-t-on ?`);
  });
});

// ───────────────────────── La Blême ─────────────────────────

describe('La Blême', () => {
  test('la grille dit la vraie distance, qu’on la creuse d’un coup ou petit à petit', () => {
    let b = null;
    for (let n = 1; n <= T.length; n++) b = creeBrume(T.slice(0, n).flatMap((t) => t.formes), `${n}`, b);
    const formes = T.flatMap((t) => t.formes), entiere = creeBrume(formes);
    for (let x = -100; x <= 100; x += 10) for (let z = -100; z <= 100; z += 10) { const d = distFormes(formes, x, z); assert.ok(Math.abs(b.dist(x, z) - d) < 1e-4 && Math.abs(entiere.dist(x, z) - d) < 1e-4, `${x}, ${z}`); }
    const rase = creeBrume(T[0].formes, '', b);                              // moins de choses ouvertes qu'avant : on repart de zéro
    assert.ok(rase.dist(8, 45) > 10);
  });
  test('au départ, seule la clairière est ouverte ; à chaque quête, un peu plus ; après f9, tout', () => {
    let vu = 0;
    for (let n = 0; n < FORET.length; n++) {
      const { map: m } = partie(FORET.slice(0, n), { [FORET[n]]: { compte: QUETES[FORET[n]].buts.map(() => 0) } });
      let l = 0;
      for (let x = -90; x <= 90; x += 3) for (let z = -90; z <= 90; z += 3) if (m.ouvert(x, z)) l++;
      assert.ok(l >= vu, `${FORET[n]} : la forêt se referme`);
      if (!n) assert.ok(l < 260, `trop de place au départ : ${l * 9} m²`);
      vu = l;
      assert.ok(m.brume, FORET[n]);
    }
    assert.equal(partie(FORET).map.brume, null);
    assert.equal(partie(FORET, {}, { zone: 'marais' }).map.brume ?? null, null);
  });
  test('elle retient le héros où qu’il pousse, ne le secoue pas, et le laisse repartir', () => {
    for (const n of [0, 1, 4, 8]) {
      const s = partie(FORET.slice(0, n), { [FORET[n]]: { compte: QUETES[FORET[n]].buts.map(() => 0) } }), b = s.map.brume, h = s.hero;
      s.mobs = []; s.monde.attend = false;
      let essais = 0;
      for (let x = -84; x <= 84; x += 4) for (let z = -84; z <= 84; z += 4) {
        if (b.dist(x, z) > -0.5 || b.dist(x, z) < -2.6 || ecart(R.collide(s.map, { x, z }, RAYON), { x, z }) > 0.02) continue;
        essais++;
        pose(s, x, z); h.yaw = Math.atan2(b.dist(x + 1, z) - b.dist(x - 1, z), b.dist(x, z + 1) - b.dist(x, z - 1));
        for (let k = 0; k < 80; k++) R.update(s, { avance: 1 }, PAS);
        assert.ok(b.dist(h.x, h.z) <= -RAYON + 0.1, `passé en ${h.x.toFixed(1)}, ${h.z.toFixed(1)}`);
        const x0 = h.x, z0 = h.z;
        let loin = 0;
        for (let a = 0; a < 8 && loin < 0.8; a++) { pose(s, x0, z0); h.yaw = a * Math.PI / 4; for (let k = 0; k < 40; k++) R.update(s, { avance: 1 }, PAS); loin = Math.hypot(h.x - x0, h.z - z0); }
        assert.ok(loin >= 0.8, `coincé en ${x0.toFixed(1)}, ${z0.toFixed(1)}`);
      }
      assert.ok(essais > 12, `${essais} essais`);
    }
  });
  test('quand on bute dedans, elle le dit, avec la phrase de ce côté-là, et pas à chaque pas', () => {
    const s = partie([], { f1: { compte: [0] } }), h = s.hero;
    pose(s, 4, 18); h.yaw = 0;
    const l = passe(s, 6, { avance: 1 }).filter((e) => e.type === 'brume');
    assert.equal(l.length, 1);
    assert.equal(l[0].texte, T.find((t) => t.id === 'sous_bois').refus);
  });
  test('de chaque côté de la clairière, elle dit la phrase du coin vers lequel on pousse, même en marchant de biais', () => {
    const s = partie(['f1']), h = s.hero;
    for (const [id, x, z] of [['sous_bois', 11, 32], ['ouest', -23, 10], ['coupes', 25, 5], ['butte', -14, -23], ['reserve', 18, -26]]) {
      const l = Math.hypot(x, z), t = T.find((o) => o.id === id);
      pose(s, x / l * 23, z / l * 23); h.yaw = Math.atan2(x, z);
      assert.equal(refusBrume(s), t.refus, `${id}, en regardant`);
      h.yaw += Math.PI; h.vx = x / l * 3; h.vz = z / l * 3;
      assert.equal(refusBrume(s), t.refus, `${id}, à reculons`);
    }
    // là où il n'y aura jamais de sentier : une phrase qui ne promet rien
    s.camp.ouverts = T.map((t) => t.id); assert.ok(!T.some((t) => t.refus === refusBrume(s)));
  });
  test('dans quelque ordre que la forêt s’ouvre, aucun îlot de Blême ne reste au milieu', () => {
    const facons = [], n = 111, vus = [];
    (function suite(k, l) { if (k === T.length) return facons.push(l); suite(k + 1, l); if (l.includes(T[k].par)) suite(k + 1, [...l, T[k].id]); })(1, ['clairiere']);
    assert.ok(facons.length > 300);
    for (const l of facons) {
      if (l.includes('six_doigts') && !l.includes('coupes')) continue;            // f5 vient après f4, qui ouvre les Coupes
      const { grille } = creeBrume(T.filter((t) => l.includes(t.id)).flatMap((t) => t.formes)), vu = new Uint8Array(n * n), noye = (q) => grille[q] > -RAYON;
      for (let q = 0; q < n * n; q++) {
        if (vu[q] || !noye(q)) continue;
        let bord = false;                                                          // elle touche le bout de la forêt : ce n'est pas un îlot
        const pile = [q]; vu[q] = 1;
        while (pile.length) {
          const p = pile.pop(), i = p % n, j = (p / n) | 0;
          if (Math.hypot(i * 2 - 110, j * 2 - 110) > Z.rayon - 1) { bord = true; continue; }
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = p + a * n + b; if (!vu[v] && noye(v)) { vu[v] = 1; pile.push(v); } }
        }
        if (!bord) vus.push(`${l} : ${(q % n) * 2 - 110}, ${((q / n) | 0) * 2 - 110}`);
      }
    }
    assert.deepEqual(vus.slice(0, 5), []);
  });
  test('quand un coin s’ouvre, une seule annonce, et on y va à pied depuis le camp', () => {
    for (const id of ['f2', 'g1', 'f4', 'g2', 'g3', 'f5', 'f8']) {
      const s = partie(avant(id)), n0 = [...s.camp.ouverts], v = s.map.version;
      s.quetes.encours[id] = { compte: QUETES[id].buts.map(() => 0) }; s.monde.change = true;
      const ev = passe(s, 0.1).filter((e) => e.type === 'territoire'), neufs = s.camp.ouverts.filter((t) => !n0.includes(t));
      assert.ok(neufs.length, `${id} n'ouvre rien`);
      assert.deepEqual(ev.map((e) => e.id).sort(), [...neufs].sort(), id);
      assert.ok(s.map.version > v && ev.every((e) => e.texte && e.nom));
      const nav = navDe(s.map), d = nav.vers(0, 0, 2);
      for (const t of neufs) { const f = T.find((x) => x.id === t).formes.at(-1), c = nav.pres(f[0], f[1], 6); assert.ok(c >= 0 && Number.isFinite(d[c]), `${id} : ${t} est une île`); }
      assert.equal(passe(s, 0.5).filter((e) => e.type === 'territoire').length, 0);
    }
  });
  test('la quête abandonnée, le coin reste ouvert', () => {
    const s = partie(['f1']);
    prend(s, 'f2'); va(s, { x: 8, z: 30 }, 4); R.abandonneQuete(s, 'f2'); passe(s, 0.3);
    assert.ok(s.camp.ouverts.includes('sous_bois') && s.map.ouvert(8, 30));
    juge(s, 'f2 abandonnée');
  });
  test('elle tombe d’un coup, où que soit le héros : au camp, dehors, contre elle, dans un autre pays', () => {
    const fin = (s) => { s.quetes.faites.push('f9'); delete s.quetes.encours.f9; s.monde.change = true; };
    for (const p of [{ x: 0, z: 0 }, { x: 8, z: 40 }, { x: -8, z: -54 }, { x: 68, z: -21 }, { x: -67, z: -40 }]) {
      const s = partie(avant('f9'), { f9: { compte: [4, 1, 0] } });
      va(s, p, 6); fin(s);
      const ev = passe(s, 0.3);
      assert.equal(ev.filter((e) => e.type === 'brume_levee').length, 1);
      assert.equal(ev.filter((e) => e.type === 'territoire').length, 0, 'une seule annonce');
      assert.equal(s.map.brume, null);
      juge(s, `Blême tombée en ${p.x}, ${p.z}`);
    }
    const s = partie(avant('f9'), { f9: { compte: [4, 1, 0] } }, { zone: 'marais', veilleuses: ['foret'] });
    fin(s); passe(s, 0.3); range(s, 'foret');
    assert.equal(s.map.brume, null);
    assert.ok(vivants(s).length >= 18, 'toute la forêt vit');
  });
  test('un héros posé dedans en ressort tout de suite, du bon côté', () => {
    const s = partie(['f1'], { f2: { compte: [0] } });
    s.mobs = []; s.monde.attend = false;
    for (let a = 0; a < 6.2; a += 0.4) for (const r of [28, 50, 80]) {
      pose(s, Math.sin(a) * r, Math.cos(a) * r); passe(s, 0.5);
      assert.ok(s.map.brume.dist(s.hero.x, s.hero.z) < -0.2, `resté en ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
    }
  });
});

// ───────────────────────── La carte vivante ─────────────────────────

/** Où peut-on aller à pied depuis le feu du camp ? Rend pres(x, z, r) : y vient-on à moins de r mètres ? */
function aPied(m, { P = 0.3, D = 86, marge = 0.02 } = {}) {
  const N = Math.round(2 * D / P) + 1, g = new Uint8Array(N * N), r = RAYON + marge, num = (x, z) => Math.round((z + D) / P) * N + Math.round((x + D) / P);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * P - D, z = j * P - D; if (Math.hypot(x, z) < m.radius - r && !(m.brume && m.brume.dist(x, z) > -r) && m.base.ouvert(x, z)) g[j * N + i] = 1; }
  m.forNear(0, 0, D + 9, (o) => {
    const l = o.r + r, n = Math.ceil(l / P), ci = Math.round((o.x + D) / P), cj = Math.round((o.z + D) / P);
    for (let j = Math.max(0, cj - n); j <= Math.min(N - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(N - 1, ci + n); i++) if (Math.hypot(i * P - D - o.x, j * P - D - o.z) < l) g[j * N + i] = 0;
  });
  const f = [num(0, 0)];
  g[f[0]] = 2;
  while (f.length) { const q = f.pop(); for (const v of [q + 1, q - 1, q + N, q - N]) if (g[v] === 1) { g[v] = 2; f.push(v); } }
  const pres = (x, z, l) => { const n = Math.ceil(l / P), c = num(x, z); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * P <= l && g[c + j * N + i] === 2) return true; return false; };
  /** Les poches fermées, à moins de d mètres du feu : [surface, x, z]. */
  const poches = (d) => {
    const l = [];
    for (let q = 0; q < N * N; q++) if (g[q] === 1) {
      let n = 0;
      const p = [q]; g[q] = 3;
      while (p.length) { const v = p.pop(); n++; for (const w of [v + 1, v - 1, v + N, v - N]) if (g[w] === 1) { g[w] = 3; p.push(w); } }
      const x = (q % N) * P - D, z = Math.floor(q / N) * P - D;
      if (n > 4 && Math.hypot(x, z) < d) l.push([(n * P * P).toFixed(1), x.toFixed(1), z.toFixed(1)]);
    }
    return l;
  };
  return { pres, poches };
}
const PIEUX = [1, 2, 3, 4, 5].map((i) => `pieu_${i}`), MURS = [1, 2, 3, 4, 5].map((i) => `mur_${i}`), G4 = avant('g5');
const pieux = (l) => ({ g1: { compte: [1, 1, 5, l.length], vus: l } }), murs = (l) => ({ g5: { compte: [4, l.length], vus: l } });
/** La même partie, plus loin dans l'histoire : ce qui doit sortir de terre en sort. */
function avance(s, faites, encours = {}, grade = s.camp.grade) { s.quetes.faites = [...faites]; s.quetes.encours = structuredClone(encours); s.camp.grade = grade; s.monde.change = true; }

describe('La carte de la partie', () => {
  test('une construction arrête le héros, change la version, et raconte ce qui vient', () => {
    const s = partie(avant('g1'), pieux([])), v = s.map.version, h = s.hero;
    pose(s, 0, 0); avance(s, avant('g1'), pieux(['pieu_1']));
    const ev = passe(s, 0.05), neuf = s.map.constructions.filter((p) => p.evolution === 'palissade_1');
    assert.ok(s.map.version > v);
    assert.deepEqual(ev.filter((e) => e.type === 'camp_change').map((e) => [e.ajoute, e.retire]), [[['palissade_1'], ['piquet_1']]]);
    assert.equal(ev.filter((e) => e.type === 'construit').length, 1);
    for (const p of neuf) {
      const a = Math.atan2(p.x, p.z), d = Math.hypot(p.x, p.z);
      pose(s, Math.sin(a) * (d - 2.5), Math.cos(a) * (d - 2.5)); h.yaw = a;
      passe(s, 1.2, { avance: 1 });
      assert.ok(Math.hypot(h.x, h.z) < d, `on traverse ${p.type} en ${p.x}, ${p.z}`);
    }
    const w = s.map.version;
    passe(s, 1);
    assert.equal(s.map.version, w, 'rien ne change, la version non plus');
  });
  test('chaque partie a sa carte : bâtir dans l’une ne bâtit pas dans l’autre', () => {
    const a = partie(FORET), b = partie();
    assert.ok(a.map.constructions.length > 40 && b.map.constructions.length === 0);
    assert.ok(a.map.brume === null && b.map.brume);
    assert.equal(a.map.base, b.map.base);
  });
  test('le refuge grandit avec les remparts, et rien n’y attaque jusqu’au bord', () => {
    const petit = partie(G4), grand = partie([...G4, 'g5']);
    assert.equal(petit.map.refuge.r, Z.refuge.r);
    assert.ok(grand.map.refuge.r > petit.map.refuge.r + 5);
    const d = grand.map.refuge.r - 0.5;
    assert.ok(grand.map.estRefuge(d, 0) && !petit.map.estRefuge(d, 0) && !grand.map.estRefuge(d + 1, 0));
  });
  test('tout accessoire existe, chaque nom est unique, et tout tient dans la clairière', () => {
    const ids = Z.evolutions.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const e of Z.evolutions) for (const p of e.props || []) {
      assert.ok(R.ACCESSOIRES[p.type], `${e.id} : ${p.type}`);
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), e.id);
      if (e.id !== 'route' && Math.hypot(p.x, p.z) < 40) assert.ok(Math.hypot(p.x, p.z) < Z.clairiere + 2.5, `${e.id} : ${p.type} dans les arbres`);
    }
    assert.ok(R.ACCESSOIRES.rempart_pierre);
  });
  test('en pierre, tous les remparts sont en pierre ; de retour au chêne, plus un seul', () => {
    const s = partie([...G4, 'g5'], {}, { camp: { grade: 4 } }), types = () => new Set(s.map.constructions.filter((p) => p.type.startsWith('rempart')).map((p) => p.type));
    assert.deepEqual([...types()], ['rempart']);
    R.choisitCamp(s, 'rempart', 'pierre'); passe(s, 0.1);
    assert.deepEqual([...types()], ['rempart_pierre']);
    R.choisitCamp(s, 'rempart', 'chene'); passe(s, 0.1);
    assert.deepEqual([...types()], ['rempart']);
  });

  // chaque étape de l'histoire, chaque côté de palissade et de rempart, seul ou avec les autres
  const ETAPES = [
    ...FORET.map((id) => [`avant ${id}`, avant(id), { [id]: { compte: QUETES[id].buts.map(() => 0) } }]),
    ...PIEUX.flatMap((p, k) => [[`g1 : ${k + 1} côtés`, avant('g1'), pieux(PIEUX.slice(0, k + 1))], [`g1 : ${p} seul`, avant('g1'), pieux([p])]]),
    ...MURS.flatMap((p, k) => [[`g5 : ${k + 1} côtés`, G4, murs(MURS.slice(0, k + 1))], [`g5 : ${p} seul`, G4, murs([p])], [`g5 : tous sauf ${p}`, G4, murs(MURS.filter((x) => x !== p))]]),
    ['la cage de Mahaut ouverte', avant('g2'), { g2: { compte: [1, 1, 0] } }], ['la forge', avant('g3'), {}], ['la tour', avant('g4'), { g4: { compte: [4, 1, 1], vus: ['chantier_tour'] } }],
    ['tout', ORDRE_QUETES.filter((id) => QUETES[id].zone === 'foret'), {}], ['après m9', avant('c1'), {}], ['après toute l’histoire', HISTOIRE, {}], ['vraiment tout', ORDRE_QUETES, {}],
  ];
  test(`à chacune des ${ETAPES.length} étapes, gens, points, objets, coffres et bêtes sont à portée de pied, et aucune poche ne se ferme`, () => {
    for (const [nom, faites, encours] of ETAPES) {
      const s = partie(faites, encours, { camp: { grade: 5 } }), m = s.map, { pres, poches } = aPied(m), dans = (p) => !m.brume || m.brume.dist(p.x, p.z) < -1;
      for (const p of s.pnj) {
        assert.ok(pres(p.x, p.z, 2.2), `${nom} : ${p.id} hors d'atteinte`);
        m.forNear(p.x, p.z, 2, (o) => { if (o.accessoire !== 'cage') assert.ok(ecart(o, p) - o.r > 0.28, `${nom} : ${p.id} est dans ${o.accessoire || 'un arbre'}`); });
      }
      for (const b of Object.keys(encours).flatMap((id) => QUETES[id].buts)) {
        for (const l of b.lieux || (b.type === 'activer' ? [b.lieu] : [])) { const p = Z.points.find((o) => o.id === l); if (p) assert.ok(pres(p.x, p.z, 2), `${nom} : ${l} hors d'atteinte`); }
        if (b.type === 'ramasser') for (const o of Z.objets) if (o.objet === b.objet) assert.ok(pres(o.x, o.z, 1.6), `${nom} : ${b.objet} hors d'atteinte en ${o.x}, ${o.z}`);
      }
      if (m.brume) for (const w of s.mobs) assert.ok(pres(w.homeX, w.homeZ, 3), `${nom} : ${w.nom} hors d'atteinte`);
      for (const l of Z.relais) if (dans(l)) assert.ok(pres(l.x, l.z, 1.8), `${nom} : ${l.id} hors d'atteinte`);
      if (!m.brume) for (const o of [...Z.coffres, ...Z.caches]) assert.ok(pres(o.x, o.z, 2), `${nom} : coffre ${o.id} hors d'atteinte`);
      assert.deepEqual(poches(25), [], `${nom} : poches`);
    }
  });
  /** Ce qui cache quelqu'un, vu de là : une tente, un pan de palissade… (pas un écriteau, ni ce qui est plus bas que la ceinture) */
  const cache = (m, de, p) => {
    const dx = p.x - de.x, dz = p.z - de.z, l2 = dx * dx + dz * dz, l = [];
    m.forNear((de.x + p.x) / 2, (de.z + p.z) / 2, Math.sqrt(l2) / 2 + 2, (o) => { const t = ((o.x - de.x) * dx + (o.z - de.z) * dz) / l2; if (o.accessoire && o.accessoire !== 'panneau' && R.ACCESSOIRES[o.accessoire].h > 1.2 && o.r > 0.25 && t > 0.02 && t < 0.98 && Math.hypot(o.x - de.x - dx * t, o.z - de.z - dz * t) < o.r) l.push(o.accessoire); });
    return l;
  };
  test('au camp, à chaque étape : on voit tout le monde depuis le milieu, les recrues et Mahaut aussi depuis le feu ; personne n’est dans le passage', () => {
    for (const [nom, faites, encours] of [...ETAPES, ...[0, 1, 2].map((k) => [`g3 : ${k + 1} de retour`, avant('g3'), { g3: { compte: [0, 1, 2].map((i) => +(i <= k)) } }])]) {
      const s = partie(faites, encours, { camp: { grade: 5 } }), m = s.map, gens = s.pnj.filter((p) => Math.hypot(p.x, p.z) < 21);
      for (const p of gens) {
        assert.deepEqual(cache(m, { x: 0, z: 0 }, p), [], `${nom} : ${p.id}, vu du milieu`);
        if (['mahaut', ...RECRUES].includes(p.id)) { assert.deepEqual(cache(m, { x: -5, z: 4.6 }, p), [], `${nom} : ${p.id}, vu du feu`); assert.ok(m.trailDistance(p.x, p.z) > 1.6, `${nom} : ${p.id} est au milieu du sentier`); }
        for (const q of [...gens, { id: 'tableau', ...Z.tableau }]) if (q.id !== p.id) assert.ok(ecart(p, q) > 2, `${nom} : ${p.id} et ${q.id} se marchent dessus`);
      }
      // on ne marche pas sur les gens (0,95 m) : comptés comme des poteaux, ils ne ferment rien
      const { pres, poches } = aPied({ ...m, forNear(x, z, r, cb) { m.forNear(x, z, r, cb); for (const p of gens) cb({ x: p.x, z: p.z, r: 0.95 - RAYON }); } }, { D: 30 });
      for (const p of gens) assert.ok(pres(p.x, p.z, 1.6), `${nom} : ${p.id} hors d'atteinte`);
      assert.deepEqual(poches(18), [], `${nom} : quelqu'un bouche un passage`);
    }
  });
  test('se tenir devant quelqu’un, c’est lui parler : personne d’autre, ni le tableau, n’est plus près', () => {
    for (const zone in ZONES) for (const [nom, faites, encours] of zone === 'foret' ? ETAPES : [['pendant m1', avant('m1'), {}], ['pendant c1', avant('c1'), {}], ['à la fin', ORDRE_QUETES, {}]]) {
      const s = partie(faites, encours, { zone, camp: { grade: 5 } });
      for (const p of s.pnj) for (const d of [1.5, 1.9]) {
        Object.assign(s.hero, { x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d }); s.monde.change = true;
        const o = R.interactionProche(s);
        if (o?.id !== 'cage_forge') assert.equal(o?.id, p.id, `${zone}, ${nom} : devant ${p.id}, on parle à ${o?.id}`);      // Mahaut dans sa cage : le cadenas d'abord
      }
    }
  });
  test('au camp, à chaque étape : rien n’est posé sur un sentier, ni dans un pan de palissade ou de rempart', () => {
    const pan = (p) => /^(palissade|rempart)/.test(p.type), porte = (p) => p.type.startsWith('porte_') || p.evolution === 'bannieres';
    const ronds = (p) => { const c = Math.cos(p.rot), n = Math.sin(p.rot); return R.ACCESSOIRES[p.type].ronds.map(([x, z, r]) => ({ x: p.x + (x * c + z * n) * p.s, z: p.z + (z * c - x * n) * p.s, r: r * p.s })); };
    const vus = new Set();
    for (const [nom, faites, encours] of ETAPES) {
      const m = partie(faites, encours, { camp: { grade: 5 } }).map, l = [...m.props, ...m.constructions].filter((p) => Math.hypot(p.x, p.z) < 21), murs = l.filter(pan).flatMap(ronds);
      for (const p of l) {
        if (pan(p) || porte(p)) continue;
        const ou = `${nom} : ${p.type} (${p.evolution || 'au départ'}) en ${p.x}, ${p.z}`, d = m.trailDistance(p.x, p.z), large = R.ACCESSOIRES[p.type].l * p.s + 1;
        assert.ok(d >= large, `${ou}, à ${d.toFixed(2)} m du sentier (${large.toFixed(2)} au moins)`);
        if (p.evolution !== 'trois_feux') for (const o of ronds(p)) for (const q of murs) assert.ok(ecart(o, q) > o.r + q.r, `${ou}, dans un pan`);      // les trois feux, eux, sont plantés dans le rempart exprès
        vus.add(p.evolution);
      }
    }
    for (const id of ['tableau', 'forge', 'cuisine', 'bucheron', 'recrues', 'huile', 'reveil']) assert.ok(vus.has(id), id);
  });
  test('ce que Brune nous annonce est sous nos yeux : le tableau et la forge, à quelques pas d’elle', () => {
    const b = Z.pnj.find((p) => p.id === 'brune'), prop = (id, type) => Z.evolutions.find((e) => e.id === id).props.find((p) => p.type === type);
    for (const [p, d] of [[prop('forge', 'forge'), 5], [prop('tableau', 'panneau'), 8]]) assert.ok(ecart(b, p) < d, `${p.type} à ${ecart(b, p).toFixed(1)} m`);
    assert.deepEqual([prop('tableau', 'panneau').x, prop('tableau', 'panneau').z], [Z.tableau.x, Z.tableau.z]);
  });
  test('Mahaut est devant son enclume, et la regarde', () => {
    const s = partie(avant('g3')), p = s.pnj.find((q) => q.id === 'mahaut'), f = s.map.constructions.find((c) => c.type === 'forge');
    const e = { x: f.x + Math.sin(f.rot) * 0.72, z: f.z + Math.cos(f.rot) * 0.72 };                    // l'enclume, devant le foyer (render/decor/ouvrages.js)
    assert.ok(ecart(p, e) > 0.6 && ecart(p, e) < 1, `à ${ecart(p, e).toFixed(2)} m`);
    assert.ok(Math.abs(R.angleDiff(p.repos, Math.atan2(e.x - p.x, e.z - p.z))) < 0.2);
  });
  test('la cage de Mahaut s’ouvre quand on l’ouvre, et reste ouverte : la même place, et personne dedans', () => {
    const cages = (s) => s.map.constructions.filter((c) => c.type.startsWith('cage')).map((c) => [c.type, c.x, c.z, c.rot, c.s]);
    const s = partie(avant('g2'), { g2: { compte: [1, 0, 0] } }), l = Z.points.find((p) => p.id === 'cage_forge'), [fermee, ...reste] = cages(s);
    assert.ok(fermee[0] === 'cage' && !reste.length && s.map.props.every((p) => p.type !== 'cage' || ecart(p, l) > 5), 'une seule cage ici');
    s.mobs = []; s.monde.attend = false;
    va(s, l); appuie(s, 'point', 'cage_forge');
    assert.deepEqual(cages(s), [['cage_ouverte', ...fermee.slice(1)]]);
    const p = s.pnj.find((q) => q.id === 'mahaut'), c = { x: fermee[1], z: fermee[2] };
    assert.ok(ecart(p, c) > 2 && ecart(p, l) < 4, 'elle est sortie, tout près');
    // on pousse la cage de tous les côtés : on n'y entre pas, et l'on repart
    for (let a = 0; a < 6.2; a += 0.52) {
      pose(s, c.x + Math.sin(a) * 2, c.z + Math.cos(a) * 2); R.collide(s.map, s.hero, RAYON); s.hero.yaw = Math.atan2(c.x - s.hero.x, c.z - s.hero.z);
      passe(s, 0.6, { avance: 1 }); assert.ok(ecart(s.hero, c) > 0.8, 'dans la cage');
      s.hero.yaw += Math.PI; passe(s, 0.6, { avance: 1 }); assert.ok(ecart(s.hero, c) > 2, `collé à la cage en ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
    }
    for (const id of ['g3', 'm1']) assert.deepEqual(cages(partie(avant(id))), [['cage_ouverte', ...fermee.slice(1)]], id);
    assert.deepEqual(cages(partie(avant('g2'))), [], 'avant qu’on la cherche, la Blême cache tout');
  });
  test('le rempart est fermé partout, sauf aux cinq portes ; on y passe large, dans les deux sens, et un monstre aussi', () => {
    const s = partie([...G4, 'g5']), m = s.map, portes = m.constructions.filter((p) => p.type === 'porte_rempart'), h = s.hero, touche = (x, z, r) => { let oui = false; m.forNear(x, z, 2, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.r + r) oui = true; }); return oui; };
    const ici = (p, x, z) => ({ x: p.x + x * Math.cos(p.rot) + z * Math.sin(p.rot), z: p.z + z * Math.cos(p.rot) - x * Math.sin(p.rot) });       // x : de côté, z : vers le dehors
    assert.equal(portes.length, 5);
    for (let t = -Math.PI; t < Math.PI; t += 0.005) {
      const d = Math.min(...portes.map((p) => Math.abs(R.angleDiff(t, p.rot)))) * 19.4;
      if (d < 1.5) assert.ok(!touche(Math.sin(t) * 19.4, Math.cos(t) * 19.4, 0), `porte bouchée à ${d.toFixed(1)} m de son milieu`);
      else if (d > 2) assert.ok([18.9, 19.15, 19.4, 19.65].some((r) => touche(Math.sin(t) * r, Math.cos(t) * r, RAYON)), `un trou dans le rempart, à l'angle ${t.toFixed(2)}`);
    }
    // chaque côté a assez de pans : l'image en élargit un de 6 % au plus pour qu'il touche le suivant
    for (let k = 1; k <= 5; k++) { const l = m.constructions.filter((p) => p.evolution === `rempart_${k}`); for (let i = 1; i < l.length; i++) assert.ok(ecart(l[i - 1], l[i]) < 3.52, `rempart_${k} : ${ecart(l[i - 1], l[i]).toFixed(2)} m d'un pan à l'autre`); }
    s.mobs = []; s.monde.attend = false;
    for (const p of portes) for (const sens of [1, -1]) for (const cote of [-1.1, 0, 1.1]) {
      Object.assign(pose(s, ...Object.values(ici(p, cote, -3 * sens))), { yaw: p.rot + (sens > 0 ? 0 : Math.PI) }); passe(s, 1.6, { avance: 1 });
      const d = ici(p, 0, 0); assert.ok(((h.x - d.x) * Math.sin(p.rot) + (h.z - d.z) * Math.cos(p.rot)) * sens > 2, 'on passe la porte');
    }
    // on tourne autour d'un montant, un monstre à nos trousses : il nous rejoint (des battants pleins le coinçaient près d'une fois sur deux)
    for (const p of portes) for (const g of [1, -1]) for (const [hx, hz, wx, wz] of [[3.3, 1.2, 0, 1.2], [3.2, 2, -3.4, 1.4], [0.5, 1.4, 3.5, 1.2], [0, 3, 3.4, 1]]) {
      s.mobs = []; pose(s, ...Object.values(ici(p, g * hx, hz))); R.collide(m, h, RAYON);
      const w = R.poseMob(s, 'loup', ...Object.values(ici(p, g * wx, wz)), { niveau: 2 }); R.collide(m, w, w.rayon); w.mode = 'chase';
      let t = 0; for (; t < 4 && !w.bite; t += PAS) { h.hp = h.maxHp; R.update(s, {}, PAS); }
      assert.ok(w.bite, `un loup reste coincé à la porte en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  });
  test('un battant ouvert arrête : on ne passe pas au travers, et le long du mur on repart', () => {
    const s = partie([...G4, 'g5']), h = s.hero, m = s.map; s.mobs = []; s.monde.attend = false;
    for (const p of m.constructions.filter((q) => q.type === 'porte_rempart')) for (const g of [1, -1]) {
      const u = (x, z) => ({ x: p.x + x * Math.cos(p.rot) + z * Math.sin(p.rot), z: p.z + z * Math.cos(p.rot) - x * Math.sin(p.rot) }), but = u(g * 2.85, 0.57);
      const d = u(g * 2.85, 3); pose(s, d.x, d.z); R.collide(m, h, RAYON); h.yaw = Math.atan2(but.x - h.x, but.z - h.z);
      passe(s, 1.2, { avance: 1 });
      assert.ok(ecart(h, but) > RAYON + 0.1 && ecart(h, but) < 1.2, `à ${ecart(h, but).toFixed(2)} m du battant`);
      const q = { x: h.x, z: h.z }; h.yaw += Math.PI; passe(s, 0.8, { avance: 1 }); assert.ok(ecart(h, q) > 2);
    }
  });
  test('ce qui sort de terre sous ses pieds ne l’enferme jamais', () => {
    const pas = [
      ['f1', [], ['f1']], ['f2', ['f1'], ['f1', 'f2']], ['f3', avant('f3'), avant('g1')], ['la forge', avant('g2'), avant('g3')], ['les recrues', avant('g3'), avant('g4')],
      ['la tour', avant('g4'), avant('g4'), {}, { g4: { compte: [4, 1, 1], vus: ['chantier_tour'] } }], ['g5', G4, [...G4, 'g5'], murs(MURS)], ['f9', avant('f9'), FORET], ['le bûcheron', avant('g1'), avant('g1'), {}, { g1: { compte: [1, 1, 0, 0] } }],
      ...PIEUX.map((p, k) => [p, avant('g1'), avant('g1'), pieux(PIEUX.filter((x) => x !== p).slice(0, k)), pieux([...PIEUX.filter((x) => x !== p).slice(0, k), p])]),
      ...MURS.map((p, k) => [p, G4, G4, murs(MURS.filter((x) => x !== p).slice(0, k)), murs([...MURS.filter((x) => x !== p).slice(0, k), p])]),
    ];
    let essais = 0;
    for (const [nom, f0, f1, e0 = {}, e1 = {}] of pas) {
      const s = partie(f0, e0), deja = new Set(s.map.evolutions), libre = aPied(s.map, { P: 0.2, D: 30, marge: -0.02 }), t = partie(f1, e1), apres = aPied(t.map, { P: 0.2, D: 30, marge: -0.02 });
      s.mobs = []; s.monde.attend = false;
      for (const p of t.map.constructions.filter((q) => !deja.has(q.evolution))) for (let k = 0; k < 9; k++) {
        const a = k * 2.399, d = Math.sqrt(k / 9) * (p.r + 0.7), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
        avance(s, f0, e0); pose(s, 0, 0); R.update(s, {}, PAS);
        if (ecart(R.collide(s.map, { x, z }, RAYON), { x, z }) > 0.01 || !libre.pres(x, z, 0.3)) continue;
        essais++;
        pose(s, x, z); avance(s, f1, e1);
        for (let i = 0; i < 20; i++) R.update(s, {}, PAS);
        const { x: x1, z: z1 } = s.hero;
        R.update(s, {}, PAS);
        assert.ok(ecart(s.hero, { x: x1, z: z1 }) < 0.01, `${nom} : il tremble en ${x1.toFixed(1)}, ${z1.toFixed(1)}`);
        assert.ok(apres.pres(x1, z1, 0.3), `${nom} : parti de ${x.toFixed(2)}, ${z.toFixed(2)}, enfermé en ${x1.toFixed(2)}, ${z1.toFixed(2)}`);
        assert.ok(ecart(s.hero, { x, z }) < 4, `${nom} : poussé trop loin`);
      }
    }
    assert.ok(essais > 300, `${essais} essais`);
  });
  test('degage : au centre exact d’un obstacle aussi, et ne bouge pas ce qui est bien', () => {
    const m = partie([...G4, 'g5']).map;
    for (const p of m.constructions) { const q = degage(m, { x: p.x, z: p.z }, RAYON); assert.ok(ecart(R.collide(m, { ...q }, RAYON), q) < 0.02, p.type); }
    const p = { x: 0.4, z: 3.2 }, q = degage(m, R.collide(m, { ...p }, RAYON), RAYON);
    assert.ok(ecart(p, q) < 1.5);
  });
});

// ───────────────────────── Les grades ─────────────────────────

describe('Les grades', () => {
  test('avec la seule histoire, chacun tombe juste : g1, g2, g3, g4, f9, et un seul à la fois', () => {
    const quand = {};
    let g = 0;
    for (let n = 0; n <= FORET.length; n++) {
      const s = partie(FORET.slice(0, n), {}, { camp: { grade: g } });
      if (R.promotionPrete(s)) { quand[FORET[n - 1]] = promeut(s).rang; g = s.camp.grade; assert.equal(R.promotionPrete(s), 0, 'deux grades d’un coup'); }
    }
    assert.deepEqual(quand, { g1: 1, g2: 2, g3: 3, g4: 4, f9: 5 });
  });
  test('les à-côtés avancent les premiers ; les trois derniers attendent leur quête', () => {
    const s = partie(avant('g3'), {}, { camp: { grade: 2, contrats: 100 } });
    assert.equal(R.promotionPrete(s), 0);
    const e = R.etatCamp(s);
    assert.ok(e.manque.includes(QUETES.g3.titre) && !e.prete && e.suivant.rang === 3);
    s.quetes.faites.push('g3'); assert.equal(R.promotionPrete(s), 3);
  });
  test('plusieurs grades en retard se donnent un par un', () => {
    const s = partie(FORET), l = [];
    while (R.promotionPrete(s)) { l.push(promeut(s).rang); assert.ok(l.length < 9); }
    assert.deepEqual(l, [1, 2, 3, 4, 5]);
    assert.equal(promeut(s).ok, false);
    assert.equal(R.etatCamp(s).suivant, null);
  });
  test('l’écran sait où l’on en est : la barre va d’un grade à l’autre', () => {
    for (let n = 0; n <= FORET.length; n++) for (const grade of [0, 1, 2, 3, 4, 5]) {
      const e = R.etatCamp(partie(FORET.slice(0, n), {}, { camp: { grade } }));
      assert.ok(e.a >= e.de && Number.isFinite(e.renom) && e.grade === GRADES[grade] && typeof e.manque === 'string');
    }
  });
  test('la renommée : histoire 10, annexe 6, camp 15, contrat 3 ; elle ne se perd jamais', () => {
    assert.deepEqual(['f1', 'f6', 'g1', 'kf1'].map(renomDe), [10, 6, 15, 3]);
    const s = partie(['f1', 'f6', 'g1'], { f4: { compte: [0, 0] } }, { camp: { contrats: 2 } });
    assert.equal(R.renom(s), 37);
    R.abandonneQuete(s, 'f4'); assert.equal(R.renom(s), 37);
  });
  test('rendre une quête à la main dit la renommée gagnée, et donne ce que vaut le grade', () => {
    for (const [grade, repas, solde] of [[0, 0, 0], [2, 0, 0], [3, 1, 0], [4, 1, CAMP.solde]]) {
      const s = partie(avant('f5'), {}, { camp: { grade } }), t = partie(avant('f5'), {}, { camp: { grade: 0 } });
      s.repas = t.repas = 0;
      const ev = [s, t].map((u) => { prend(u, 'f5'); accomplit(u, 'f5'); u.repas = 0; u.pieces = 0; return rends(u, 'f5'); })[0];
      assert.equal(s.repas - t.repas, repas, `grade ${grade}`);
      assert.equal(s.pieces - t.pieces, solde, `grade ${grade}`);
      assert.deepEqual(ev.filter((e) => e.type === 'renom').map((e) => e.n), [10]);
      assert.equal(ev.filter((e) => e.type === 'repas_offert').length, repas);
      assert.equal(ev.filter((e) => e.type === 'solde').length, solde ? 1 : 0);
    }
  });
  test('le repas offert ne déborde pas du sac, et ne vaut que pour la forêt', () => {
    const s = partie(avant('f5'), {}, { camp: { grade: 3 } });
    prend(s, 'f5'); accomplit(s, 'f5'); s.repas = R.REPAS.max;
    assert.equal(rends(s, 'f5').filter((e) => e.type === 'repas_offert').length, 0);
    assert.equal(s.repas, R.REPAS.max);
    const m = partie(FORET, {}, { zone: 'marais', veilleuses: ['foret'], camp: { grade: 5 } });
    prend(m, 'm1'); accomplit(m, 'm1'); m.repas = 0;
    const ev = rends(m, 'm1');
    assert.equal(ev.filter((e) => e.type === 'repas_offert').length, 0);
    assert.equal(ev.filter((e) => e.type === 'solde').length, 1);
  });
  test('le prix d’un repas et ce que paient les marchands suivent le grade', () => {
    const a = (grade) => partie(FORET, {}, { camp: { grade } }), prix = (g, z) => R.prixRepas(z, a(g)), objet = R.nouvelObjet({ prochainUid: 1 }, Object.keys(R.OBJETS).find((k) => R.prixDe({ objet: k, id: k, niveau: 5 }, null) > 40) || Object.keys(R.OBJETS)[0]);
    assert.ok(prix(1, 'foret') <= Math.ceil(prix(0, 'foret') / 2) && prix(1, 'foret') > 0);
    assert.equal(prix(4, 'marais'), prix(0, 'marais'));
    assert.ok(prix(5, 'marais') < prix(4, 'marais') && prix(5, 'cols') < prix(4, 'cols'));
    if (objet) { assert.ok(R.prixDe(objet, a(5)) >= R.prixDe(objet, a(4))); assert.equal(R.prixDe(objet, a(4)), R.prixDe(objet, a(0))); }
  });
  test('Bras droit choisit couleurs et remparts, pas avant, et seulement ce qui existe', () => {
    const s = partie(G4, {}, { camp: { grade: 3 } });
    assert.equal(R.choisitCamp(s, 'couleur', 'bleu').ok, false);
    s.camp.grade = 4;
    assert.ok(R.choisitCamp(s, 'couleur', 'bleu').ok && s.camp.couleur === 'bleu');
    for (const [q, id] of [['couleur', 'rose'], ['grade', '5'], ['rempart', 'bleu'], ['__proto__', 'x']]) assert.equal(R.choisitCamp(s, q, id).ok, false);
    assert.equal(s.camp.grade, 4);
  });
  test('un grade attend, mais on a mis une autre quête devant : le cap la suit ; relâchée, il revient à Brune', () => {
    const s = partie(avant('f4'), { f6: {} }), { epingles } = s.quetes;
    assert.equal(R.cap(s).quoi, 'promotion');
    epingles.push('f6'); s.monde.change = true; passe(s, PAS);
    assert.deepEqual([R.cap(s).quoi, R.cap(s).id], ['quete', 'f6']);
    epingles.length = 0; s.monde.change = true; passe(s, PAS);
    assert.equal(R.cap(s).quoi, 'promotion');
  });
  test('Brune annonce le grade avant tout le reste, et le cap mène à elle', () => {
    const s = partie(avant('f4'));
    assert.equal(R.cap(s).quoi, 'promotion');
    assert.equal(R.dialogue(s, 'brune').promotion.rang, 1);
    assert.ok(promeut(s).ok); passe(s, PAS);
    assert.equal(R.dialogue(s, 'brune').promotion, null);
    assert.equal(R.cap(s).quoi, 'pas');
    assert.ok(s.map.evolutions.includes('tableau'), 'le tableau du Guet est posé');
  });
});

// ───────────────────────── Ce qui se construit, qui est là ─────────────────────────

describe('Le camp au fil de l’histoire', () => {
  test('chaque évolution arrive quand il faut, et part quand il faut', () => {
    const vient = (id) => { for (let n = 0; n <= FORET.length; n++) if (partie(FORET.slice(0, n)).map.evolutions.includes(id)) return FORET[n - 1]; return null; };
    const quand = { feu: 'f1', banniere: 'f1', peaux: 'f2', route: 'f2', cuisine: 'f3', bucheron: 'g1', forge: 'g2', recrues: 'g3', tour_guet: 'g4', huile: 'f5', grand_camp: 'g5', bannieres: 'g5', reveil: 'f9' };
    for (const [id, q] of Object.entries(quand)) assert.equal(vient(id), q, id);
    for (const [id, q] of Object.entries({ borne: 'f6', chandelles: 'f7', saucisses: 'f10', gamelle: 'f16', louve: 'f12' })) { assert.ok(!partie(FORET).map.evolutions.includes(id), id); assert.ok(partie([...FORET, q]).map.evolutions.includes(id), id); }
    // rien de provisoire ne reste à la fin
    const fin = partie(FORET).map.evolutions;
    for (const e of Z.evolutions) assert.equal(fin.includes(e.id), !e.jusqua && vrai(partie(FORET), e.si), e.id);
  });
  test('un côté : un piquet, puis la palissade, puis un cordeau, puis le rempart, jamais deux à la fois', () => {
    for (let k = 1; k <= 5; k++) {
      const la = (f, e) => partie(f, e).map.evolutions.filter((id) => id.endsWith(`_${k}`));
      assert.deepEqual(la(avant('g1'), {}), []);
      assert.deepEqual(la(avant('g1'), pieux([])), [`piquet_${k}`]);
      assert.deepEqual(la(avant('g1'), pieux([`pieu_${k}`])), [`palissade_${k}`]);
      assert.deepEqual(la(G4, murs([])).sort(), [`cordeau_${k}`, `palissade_${k}`]);
      assert.deepEqual(la(G4, murs([`mur_${k}`])), [`rempart_${k}`]);
    }
  });
  test('ce qui s’en va attend qu’on ait le dos tourné : pas de charrette qui disparaît sous les yeux', () => {
    const s = partie(avant('f3'), { f3: { compte: [3] } }), route = Z.evolutions.find((e) => e.id === 'route').props[0];
    va(s, route, 4); avance(s, avant('g1')); passe(s, 0.5);
    assert.ok(s.map.evolutions.includes('route'));
    pose(s, 0, 0); passe(s, 0.5);
    assert.ok(!s.map.evolutions.includes('route'));
  });
  test('chacun est à un seul endroit, au bon moment', () => {
    for (let n = 0; n <= FORET.length; n++) {
      const l = partie(FORET.slice(0, n)).pnj.map((p) => p.id);
      assert.equal(new Set(l).size, l.length, `avant ${FORET[n]} : ${l}`);
      for (const [p, q] of Object.entries({ perrine: 'f2', colin: 'g1', mahaut: 'g2', odon: 'g3', ysolde: 'g3', petit_luc: 'g3', berthe: 'f9', anselme: 'f9' })) assert.equal(l.includes(p), n > FORET.indexOf(q), `${p} avant ${FORET[n]}`);
      assert.ok(l.includes('brune') && l.includes('tancrede'));
    }
    // pris une à une, les trois recrues : l'une au camp, les autres encore perdues
    const s = partie(avant('g3'), { g3: { compte: [0, 1, 0] } }), ou = Object.fromEntries(s.pnj.map((p) => [p.id, Math.hypot(p.x, p.z)]));
    assert.ok(ou.ysolde < 20 && ou.odon > 30 && ou.petit_luc > 30);
  });
});

// ───────────────────────── Les relais ─────────────────────────

describe('Après la forêt', () => {
  const evolutions = (faites, zone) => partie(faites, {}, { zone, camp: { grade: 5 } }).map.evolutions;
  test('le camp bouge encore : m9, puis c9', () => {
    const [f9, m9, c9] = [FORET, avant('c1'), HISTOIRE].map((f) => evolutions(f, 'foret'));
    assert.deepEqual(m9.filter((id) => !f9.includes(id)), ['poisson']);
    assert.deepEqual(c9.filter((id) => !m9.includes(id)), ['trois_feux']);
    // trois lanternes, une par Veilleuse, assez grandes pour dépasser du rempart où elles sont plantées
    const m = partie(HISTOIRE, {}, { camp: { grade: 5 } }).map, l = m.constructions.filter((p) => p.evolution === 'trois_feux');
    assert.equal(l.length, 3);
    for (const p of l) { assert.ok(R.ACCESSOIRES.lanterne.h * p.s > R.ACCESSOIRES.rempart.h + 0.6); assert.ok(m.constructions.some((q) => q.type === 'rempart' && ecart(p, q) < 1.8), 'à côté du rempart'); }
  });
  test('Tristelande s’éveille à chaque pas de l’histoire, les cols aussi, et chaque chose arrive avec sa phrase', () => {
    const quand = { marais: { m2: 'bac', m5: 'bougies', m8: 'volets', m9: 'voisins', m4: 'remede', m7: 'bouteilles', m10: 'cloche_bac' }, cols: { c3: 'insignes', c6: 'lanternes_du_col', c9: 'fete', c2: 'gamelle_cerise', c4: 'couvertures', c5: 'meules', c12: 'botte' } };
    for (const [zone, l] of Object.entries(quand)) {
      for (const [q, id] of Object.entries(l)) { const f = ORDRE_QUETES.slice(0, ORDRE_QUETES.indexOf(q)); assert.ok(!evolutions(f, zone).includes(id), `${id} avant ${q}`); assert.ok(evolutions([...f, q], zone).includes(id), `${id} après ${q}`); }
      const E = ZONES[zone].evolutions;
      assert.equal(new Set(E.map((e) => e.id)).size, E.length);
      for (const e of E) { assert.ok(e.texte && e.texte.length < 100, `${e.id} : « ${e.texte} »`); for (const p of e.props) assert.ok(R.ACCESSOIRES[p.type], `${e.id} : ${p.type}`); }
    }
  });
  test('aux Pilotis, deux voisins sortent près du feu quand la Veilleuse brûle, chacun sur son billot', () => {
    assert.deepEqual(partie(avant('m9'), {}, { zone: 'marais', camp: { grade: 5 } }).pnj.map((p) => p.id), ['isaure', 'firmin', 'hermance']);
    const s = partie(avant('c1'), {}, { zone: 'marais', camp: { grade: 5 } }), feu = s.map.props.find((p) => p.type === 'feu_camp' && ecart(p, ZONES.marais.refuge) < 13);
    for (const id of ['basile', 'nanon']) {
      const p = s.pnj.find((q) => q.id === id), b = s.map.constructions.find((q) => q.type === 'billot' && ecart(p, q) < 0.01);
      assert.ok(b && Math.abs(R.angleDiff(b.rot, p.repos)) < 0.01, `${id} : pas de siège`);
      assert.ok(ecart(p, feu) < 3.2 && Math.abs(R.angleDiff(p.repos, Math.atan2(feu.x - p.x, feu.z - p.z))) < 0.5, `${id} ne regarde pas le feu`);
    }
  });
  test('à chaque étape, dans les deux refuges : on rejoint tout le monde, personne n’est dans le passage ni à portée d’une bête, rien n’est sur le sentier, aucune poche', () => {
    for (const zone of ['marais', 'cols']) for (const faites of [...HISTOIRE.filter((id) => QUETES[id].zone === zone).map(avant), HISTOIRE, ORDRE_QUETES]) {
      const nom = `${zone}, après ${faites.at(-1)}`, s = partie(faites, {}, { zone, camp: { grade: 5 } }), m = s.map, c = m.refuge, gens = s.pnj.filter((p) => ecart(p, c) < c.r + 2);
      assert.ok(gens.length >= (zone === 'marais' ? 3 : 2), nom);
      // la même carte, vue depuis le milieu du refuge ; les gens y comptent comme des poteaux
      const ici = { radius: 99, brume: null, base: { ouvert: (x, z) => m.base.ouvert(x + c.x, z + c.z) }, forNear(x, z, r, cb) { m.forNear(x + c.x, z + c.z, r, (o) => cb({ x: o.x - c.x, z: o.z - c.z, r: o.r })); for (const p of gens) cb({ x: p.x - c.x, z: p.z - c.z, r: 0.95 - RAYON }); } };
      const { pres, poches } = aPied(ici, { D: 26 });
      for (const p of gens) {
        assert.ok(pres(p.x - c.x, p.z - c.z, 1.6), `${nom} : ${p.id} hors d'atteinte`);
        m.forNear(p.x, p.z, 2, (o) => assert.ok(ecart(o, p) - o.r > 0.28, `${nom} : ${p.id} est dans ${o.accessoire || 'un arbre'}`));
        assert.ok(m.estRefuge(p.x, p.z), `${nom} : ${p.id} est hors du refuge`);
        for (const w of ZONES[zone].meutes) assert.ok(ecart(p, w) > w.r + 9, `${nom} : ${p.id} à portée de ${w.espece}`);
        for (const q of [...gens, { id: 'tableau', ...ZONES[zone].tableau }]) if (q.id !== p.id) assert.ok(ecart(p, q) > 2, `${nom} : ${p.id} et ${q.id} se marchent dessus`);
      }
      for (const id of ['basile', 'nanon']) { const p = gens.find((q) => q.id === id); if (p) assert.ok(m.trailDistance(p.x, p.z) > 1.6, `${id} est au milieu du sentier`); }
      for (const p of m.constructions) if (R.ACCESSOIRES[p.type].ronds.length) assert.ok(m.trailDistance(p.x, p.z) > 1.2, `${nom} : ${p.evolution} (${p.type}) est sur le sentier`);
      assert.deepEqual(poches(18), [], `${nom} : poches`);
    }
  });
});

describe('Les relais', () => {
  const vigie = (grade = 3, o = {}) => partie(avant('g4'), {}, { camp: { grade, ...o } }), codes = (s, id) => R.choixRelais(s, id)?.choix.map((c) => c.code) ?? null;
  test('rien avant Vigie ; Vigie plante et reprend ; Chef de ronde poste', () => {
    assert.equal(codes(vigie(1), 'relais_sud'), null);
    assert.equal(relaisUtile(vigie(1)), false);
    const s = vigie(2);
    assert.deepEqual(codes(s, 'relais_sud'), ['planter']);
    assert.ok(R.agitRelais(s, 'relais_sud', 'planter').ok);
    assert.deepEqual(codes(s, 'relais_sud'), ['reprendre']);
    s.camp.grade = 3;
    assert.deepEqual(codes(s, 'relais_sud'), ['poster:odon', 'poster:ysolde', 'poster:petit_luc', 'reprendre']);
    assert.equal(R.agitRelais(s, 'relais_sud', 'planter').ok, false);
    assert.equal(R.agitRelais(s, 'nulle_part', 'planter')?.ok, false);
  });
  test('trois lanternes, pas quatre ; en reprendre une en rend une', () => {
    const s = vigie(2);
    for (const id of ['relais_sud', 'relais_coupes', 'relais_nord']) assert.ok(R.agitRelais(s, id, 'planter').ok);
    assert.deepEqual(codes(s, 'relais_ouest'), []);
    assert.equal(R.agitRelais(s, 'relais_ouest', 'planter').ok, false);
    assert.ok(R.agitRelais(s, 'relais_sud', 'reprendre').ok && R.agitRelais(s, 'relais_ouest', 'planter').ok);
    assert.equal(R.lanternes(s).length, 3);
  });
  test('une recrue n’est qu’à un endroit : postée ailleurs, elle laisse sa lanterne ; rappelée, elle rentre', () => {
    const s = vigie();
    for (const id of ['relais_sud', 'relais_nord']) R.agitRelais(s, id, 'planter');
    R.agitRelais(s, 'relais_sud', 'poster:odon'); passe(s, 0.3);
    const ou = () => s.pnj.filter((p) => p.id === 'odon');
    assert.ok(ou().length === 1 && ecart(ou()[0], Z.relais[0]) < 2);
    assert.deepEqual([R.placePnj(s, 'odon')].map((p) => ecart(p, Z.relais[0]) < 2), [true]);
    R.agitRelais(s, 'relais_nord', 'poster:odon'); passe(s, 0.3);
    assert.deepEqual(s.camp.relais, { relais_sud: 'lanterne', relais_nord: 'odon' });
    assert.ok(ou().length === 1 && ecart(ou()[0], Z.relais.find((r) => r.id === 'relais_nord')) < 2);
    R.agitRelais(s, 'relais_nord', 'poster:ysolde'); passe(s, 0.3);
    assert.ok(ou().length === 1 && Math.hypot(ou()[0].x, ou()[0].z) < 20, 'remplacé, il rentre');
    R.agitRelais(s, 'relais_nord', 'rappeler'); passe(s, 0.3);
    assert.ok(Math.hypot(...['x', 'z'].map((k) => s.pnj.find((p) => p.id === 'ysolde')[k])) < 20);
    assert.equal(s.camp.relais.relais_nord, 'lanterne');
  });
  test('au bord du sentier, le bouton d’action ouvre le choix', () => {
    const s = vigie();
    va(s, Z.relais[0], 2.5); appuie(s, 'relais', 'relais_sud');
  });
  test('trois lanternes plantées : devant un quatrième poteau, le bouton est là quand même, et la feuille n’a rien à proposer', () => {
    const s = vigie(2);
    va(s, Z.relais[0], 2.5); assert.equal(R.interactionProche(s).action, 'Planter');
    for (const id of ['relais_nord', 'relais_coupes', 'relais_ouest']) R.agitRelais(s, id, 'planter');
    passe(s, PAS); assert.equal(R.interactionProche(s).action, 'Regarder');
    appuie(s, 'relais', 'relais_sud');
    assert.deepEqual([R.choixRelais(s, 'relais_sud').reste, codes(s, 'relais_sud')], [0, []]);
  });
  test('on bute dans un poteau de relais, une fois Vigie ; avant, on ne le voit pas', () => {
    for (const grade of [1, 2]) {
      const s = partie(FORET, {}, { camp: { grade } }); s.mobs = []; s.monde.attend = false;
      for (const r of Z.relais) {
        const c = { x: r.x + Math.sin(r.yaw) * 2, z: r.z + Math.cos(r.yaw) * 2 };
        pose(s, c.x, c.z); s.hero.yaw = r.yaw + Math.PI;
        let d = 9; for (let k = 0; k < 60; k++) { passe(s, PAS, { avance: 1 }); d = Math.min(d, ecart(s.hero, r)); }
        assert.ok(grade < 2 ? d < 0.45 : d > RAYON + 0.15, `grade ${grade}, ${r.id} : ${d.toFixed(2)} m`);
      }
    }
  });
  test('poster quelqu’un ne ramène jamais une bête, nulle part ; chaque relais sert à quelque chose ; et la feuille dit vrai', () => {
    const meutes = (s) => Z.meutes.filter((m) => R.existe(s, 'foret', m));
    for (const faites of [avant('g4'), avant('g5'), FORET, ORDRE_QUETES.filter((id) => QUETES[id].zone === 'foret')]) {
      const s = partie(faites, {}, { camp: { grade: 5 } }), l = Z.relais.filter((r) => s.map.ouvert(r.x, r.z)).map((r) => r.id);
      for (const a of [null, ...l]) for (const b of l) {
        if (a === b) continue;
        s.camp.relais = a ? { [a]: 'odon', [b]: 'lanterne' } : { [b]: 'lanterne' };
        const nom = `${faites.at(-1)}, ${a} puis ${b}`, la = meutes(s), dit = R.choixRelais(s, b).choix.find((c) => c.code === 'poster:ysolde').detail;
        assert.ok(R.agitRelais(s, b, 'poster:ysolde').ok);
        const reste = meutes(s);
        assert.ok(reste.every((m) => la.includes(m)), nom);
        assert.equal(dit, reste.length < la.length ? 'Les bêtes s’éloignent de ce coin.' : 'Le coin est déjà calme.', nom);
        if (!a && faites.length > FORET.length) assert.ok(reste.length < la.length, `${b} ne sert à rien`);
      }
    }
    // déjà postée ailleurs, ou à la place de quelqu'un : on dit ce que ça change
    const s = vigie(); for (const id of ['relais_sud', 'relais_nord']) R.agitRelais(s, id, 'planter');
    const mot = (id, code) => R.choixRelais(s, id).choix.find((c) => c.code === code).detail;
    R.agitRelais(s, 'relais_sud', 'poster:odon');
    assert.equal(mot('relais_nord', 'poster:odon'), 'En ce moment\u00a0: le relais du sous-bois.');
    assert.equal(mot('relais_sud', 'poster:ysolde'), 'Odon rentre au camp.');
  });
  test('là où quelqu’un veille, les bêtes s’en vont ; une lanterne seule n’y change rien ; et elles reviennent', () => {
    const faites = ORDRE_QUETES.filter((id) => QUETES[id].zone === 'foret'), s = partie(faites, {}, { camp: { grade: 5 } }), r = Z.relais.find((x) => x.id === 'relais_nord');
    pose(s, 0, 0); passe(s, 0.3);
    const la = () => vivants(s).filter((w) => !w.unique && !['elite', 'chef'].includes(w.rang) && Math.hypot(w.homeX - r.x, w.homeZ - r.z) < CAMP.ronde).length, n = la();
    assert.ok(n > 0);
    R.agitRelais(s, 'relais_nord', 'planter'); passe(s, 1); assert.equal(la(), n);
    R.agitRelais(s, 'relais_nord', 'poster:odon'); passe(s, 1); assert.ok(la() < n);
    R.agitRelais(s, 'relais_nord', 'rappeler'); passe(s, 1); assert.equal(la(), n);
  });
  test('où que l’on poste les trois recrues, il reste toujours de chaque espèce, et toujours les bêtes qui ont un nom', () => {
    const faites = ORDRE_QUETES.filter((id) => QUETES[id].zone === 'foret'), s = partie(faites, {}, { camp: { grade: 5 } }), especes = (l) => [...new Set(l.map((m) => m.espece))].sort();
    const toutes = Z.meutes.filter((m) => R.existe(s, 'foret', m)), noms = toutes.filter((m) => m.nom || m.rang);
    const l = Z.relais.map((r) => r.id);
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) for (let c = b + 1; c < l.length; c++) {
      s.camp.relais = { [l[a]]: 'odon', [l[b]]: 'ysolde', [l[c]]: 'petit_luc' };
      const reste = Z.meutes.filter((m) => R.existe(s, 'foret', m));
      assert.deepEqual(especes(reste), especes(toutes), `${l[a]} ${l[b]} ${l[c]}`);
      for (const m of noms) assert.ok(reste.includes(m), m.nom || m.espece);
      assert.ok(R.quetesDuPnj(s, Z.tableau.id).proposees.length >= 1, 'le tableau n’est jamais vide');
    }
  });
  test('on se relève au plus près : au refuge, ou à la lanterne', () => {
    const s = vigie(2), l = Z.relais[0];
    R.agitRelais(s, l.id, 'planter');
    pose(s, l.x + 6, l.z + 8); assert.ok(Math.abs(ecart(ouRevenir(s), l) - 1.3) < 0.01, 'au pied du poteau, pas dedans');
    for (const r of Z.relais) { s.camp.relais = { [r.id]: 'odon' }; const p = ouRevenir(s, r); assert.ok(s.map.trailDistance(p.x, p.z) < s.map.trailDistance(r.x, r.z) + 0.05, `${r.id} : du côté du sentier`); assert.ok(ecart(p, R.placePnj(s, 'odon')) > 1, `${r.id} : pas sur les pieds d'Odon`); }
    s.camp.relais = { [l.id]: 'lanterne' };
    pose(s, 5, 5); assert.deepEqual(ouRevenir(s), { x: s.map.refuge.x, z: s.map.refuge.z });
    va(s, { x: l.x + 2, z: l.z + 14 }, 5);
    hurtHero(s, 1e9, null); R.update(s, {}, PAS);
    assert.equal(s.hero.alive, false);
    for (let k = 0; k < 60; k++) R.update(s, {}, PAS);
    R.revive(s);
    assert.ok(s.hero.alive && ecart(s.hero, l) < 4, 'relevé à la lanterne');
    assert.ok(ecart(R.collide(s.map, { x: s.hero.x, z: s.hero.z }, RAYON), s.hero) < 0.05);
  });
  test('le jeu fermé sur l’écran de mort, ou en plein danger : on reprend là où l’on se serait relevé', () => {
    const r = Z.relais.find((o) => o.id === 'relais_mare'), s = partie(FORET, {}, { camp: { grade: 5, relais: { relais_mare: 'lanterne' } } });
    va(s, { x: 9, z: 58 }, 4); hurtHero(s, 1e9, null); R.update(s, {}, PAS); assert.equal(s.hero.alive, false);
    let t = R.reprend(R.sauvePartie(s)); assert.ok(t.hero.alive && ecart(t.hero, r) < 2, `en ${t.hero.x}, ${t.hero.z}`);
    // vivant, mais une bête tout près : la lanterne si elle est plus proche que le camp, sinon le camp
    const w = Z.meutes.find((m) => m.x === -4 && m.z === 60), u = partie(FORET, {}, { camp: { grade: 5, relais: { relais_mare: 'lanterne' } } });
    va(u, w, 6); t = R.reprend(R.sauvePartie(u)); assert.ok(ecart(t.hero, r) < 2, `en ${t.hero.x}, ${t.hero.z}`);
    R.agitRelais(u, 'relais_mare', 'reprendre'); t = R.reprend(R.sauvePartie(u)); assert.ok(Math.hypot(t.hero.x, t.hero.z) < 2);
  });
  test('sous une lanterne, rien n’attaque', () => {
    const s = partie(avant('g4'), {}, { camp: { grade: 2, relais: { relais_sud: 'lanterne' } } }), l = Z.relais[0];
    assert.ok(sousLanterne(s, l.x, l.z) && !sousLanterne(s, l.x + CAMP.sur + 0.5, l.z));
    const mord = (x, z) => {
      s.mobs = []; s.monde.attend = false;
      va(s, { x, z }, 2.5);
      const w = R.poseMob(s, 'loup', s.hero.x + 3.5, s.hero.z + 1), vie = s.hero.hp;
      s.mobs.push(w);
      for (let k = 0; k < 500; k++) R.update(s, {}, PAS);
      return s.hero.hp < vie;
    };
    assert.equal(mord(l.x, l.z), false);
    assert.equal(mord(4, 24), true, 'un peu plus loin, si');
  });
});

// ───────────────────────── Les braises ─────────────────────────

describe('Le chemin de braises', () => {
  /** La réponse, en laissant au calcul ses quelques images. */
  const guide = (s) => { let g = null; for (let k = 0; !g && k < 40; k++) { g = R.guide(s); s.time += PAS; } return g; };
  test('de partout, à chaque étape : jamais dans un tronc, jamais dans la Blême, et vers le but', () => {
    const des = R.createRng(4);
    let vus = 0;
    for (const id of FORET) for (const enCours of [false, true]) {
      const s = partie(avant(id), enCours ? { [id]: { compte: QUETES[id].buts.map(() => 0) } } : {}, { camp: { grade: 5 } }), n = navDe(s.map), d = n.vers(0, 0, 2), libres = [];
      for (let c = 0; c < d.length; c += 7) if (Number.isFinite(d[c])) libres.push(c);
      for (let k = 0; k < 14; k++) {
        const c = libres[Math.floor(des.next() * libres.length)];
        pose(s, n.x(c), n.z(c)); s.time += 1;
        const but = R.cap(s), loin = ecart(but, s.hero), g = guide(s);
        if (loin < Math.max(3.2, but.r > 6 ? but.r : 0)) { assert.equal(g, null); continue; }
        assert.ok(g && g.n > 0 && g.n <= g.x.length, `${id} : rien à suivre depuis ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
        vus++;
        for (let i = 0; i < g.n; i++) {
          const p = { x: g.x[i], z: g.z[i] };
          assert.ok(ecart(R.collide(s.map, { ...p }, 0.05), p) < 0.35, `${id} : une braise dans un obstacle en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
          assert.ok(!s.map.brume || s.map.brume.dist(p.x, p.z) < -0.2, `${id} : une braise dans la Blême en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}, depuis ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
        }
      }
    }
    assert.ok(vus > 250, `${vus} chemins`);
  });
  test('rien à suivre en combat, ni mort, ni arrivé', () => {
    const s = partie();
    assert.ok(guide(s));
    s.hero.inCombat = true; s.time += 1; assert.equal(guide(s), null);
    s.hero.inCombat = false; s.time += 1; assert.ok(guide(s));
    s.hero.alive = false; s.time += 1; assert.equal(guide(s), null);
    s.hero.alive = true; const c = R.cap(s); pose(s, c.x + 1, c.z); s.time += 1; assert.equal(guide(s), null);
  });
  test('en ne suivant qu’elles, on va prendre, faire et rendre les quatre premières quêtes et la palissade', () => {
    const s = partie(), h = s.hero;
    const suis = (quoi) => {
      for (let t = 0; t < 90; t += PAS) {
        for (const w of vivants(s)) Object.assign(w, { x: w.homeX, z: w.homeZ, mode: 'idle', modeT: 9, bite: null, technique: null });
        h.inCombat = false; h.lastFight = -99;
        const c = R.cap(s), g = R.guide(s);
        if (ecart(c, h) < Math.max(3.2, c.r > 6 ? c.r : 0) + 0.3) return;
        if (g) { const i = Math.min(1, g.n - 1); h.yaw = Math.atan2(g.x[i] - h.x, g.z[i] - h.z); }
        R.update(s, { avance: g ? 1 : 0 }, PAS);
      }
      assert.fail(`${quoi} : jamais arrivé, resté en ${h.x.toFixed(1)}, ${h.z.toFixed(1)}`);
    };
    for (const id of FORET.slice(0, 5)) {
      suis(`prendre ${id}`); prend(s, id);
      while (!R.estPrete(s, id)) { suis(id); unPas(s, id, prochainBut(s, id)); }
      suis(`rendre ${id}`); rends(s, id);
      if (R.promotionPrete(s)) { assert.equal(R.cap(s).quoi, 'promotion'); suis('grade'); grades(s); }
    }
  });
  test('il ne bloque pas l’image : un nouveau but se calcule en plusieurs fois, le même but ne coûte presque rien', () => {
    const s = partie(avant('f9'), {}, { camp: { grade: 4 } }), un = [], suite = [];
    pose(s, 0, 5);
    for (let tour = 0; tour < 3; tour++) for (const b of [...Z.relais, ...Z.lieux]) {
      s.monde.suivi = [{ id: 'f9', ou: { x: b.x, z: b.z, r: 2, nom: '', ici: true } }]; s.guide = null;
      for (let k = 0, g = null; !g && k < 40; k++) { const t = performance.now(); g = R.guide(s); un.push(performance.now() - t); s.time += PAS; }
    }
    for (let k = 0; k < 300; k++) { s.time += 0.21; const t = performance.now(); R.guide(s); suite.push(performance.now() - t); }
    const p = (l, q) => [...l].sort((a, b) => a - b)[Math.floor(l.length * q)];
    assert.ok(p(un, 0.5) < 6, `${p(un, 0.5).toFixed(1)} ms par image pour un nouveau but`);                 // larges : la machine d'essai peut être chargée
    assert.ok(p(suite, 0.5) < 1, `${p(suite, 0.5).toFixed(2)} ms ensuite`);
  });
});

// ───────────────────────── Garder, reprendre ─────────────────────────

describe('La sauvegarde du camp', () => {
  test('aller-retour : grade, contrats, coins ouverts, relais, choix, constructions', () => {
    const s = partie([...G4, 'f7'], murs(['mur_2']), { camp: { grade: 4, contrats: 3 } });
    R.choisitCamp(s, 'rempart', 'pierre'); R.choisitCamp(s, 'couleur', 'violet');
    R.agitRelais(s, 'relais_nord', 'planter'); R.agitRelais(s, 'relais_sud', 'planter'); R.agitRelais(s, 'relais_nord', 'poster:petit_luc');
    passe(s, 0.3);
    const t = R.reprend(R.sauvePartie(s));
    assert.deepEqual(t.camp, s.camp);
    assert.deepEqual(t.map.evolutions, s.map.evolutions);
    assert.equal(t.map.brume.cle, s.map.brume.cle);
    assert.deepEqual(t.map.constructions, s.map.constructions);
    assert.equal(R.renom(t), R.renom(s));
    assert.deepEqual(t.pnj.map((p) => [p.id, p.x, p.z]), s.pnj.map((p) => [p.id, p.x, p.z]));
  });
  test('sauvée au milieu d’un chantier, la partie rouvre avec un côté bâti et quatre à faire', () => {
    const t = R.reprend(R.sauvePartie(partie(avant('g1'), pieux(['pieu_3']))));
    assert.deepEqual(t.map.evolutions.filter((id) => /^(piquet|palissade)_\d/.test(id)).sort(), ['palissade_3', 'piquet_1', 'piquet_2', 'piquet_4', 'piquet_5']);
    accomplit(t, 'g1'); rends(t, 'g1'); assert.deepEqual(grades(t), [1]);
  });
  test('un camp abîmé se répare, et l’on peut toujours jouer la suite', () => {
    const casse = ['x', 12, [], true, null, { grade: NaN }, { grade: 'chef' }, { grade: 99, contrats: -4 }, { grade: -2, contrats: Infinity }, { ouverts: 'tout' }, { ouverts: ['nulle_part', null, {}, '__proto__'] },
      { relais: 'x' }, { relais: { nulle_part: 'odon', relais_sud: 'odon', relais_nord: 'odon', relais_ouest: 7, relais_mare: 'ysolde' } }, { rempart: 'or', couleur: {} }, { relais: [1, 2] }];
    for (const camp of casse) for (const faites of [[], ['f1'], avant('g2'), FORET]) {
      const s = R.createGame({ seed: 7, quetes: { faites: [...faites], encours: {} }, camp }), c = s.camp, nom = JSON.stringify(camp);
      assert.ok(Number.isInteger(c.grade) && GRADES[c.grade] && Number.isInteger(c.contrats) && c.contrats >= 0, nom);
      assert.ok(c.ouverts.includes('clairiere') && c.ouverts.every((id) => T.some((t) => t.id === id)), nom);
      const q = Object.values(c.relais);
      assert.ok(q.length <= CAMP.lanternes && q.every((x) => x === 'lanterne' || RECRUES.includes(x)) && Object.keys(c.relais).every((id) => Z.relais.some((r) => r.id === id)), nom);
      assert.equal(q.filter((x) => x === 'odon').length <= 1, true, nom);
      assert.ok(R.REMPARTS.some((r) => r.id === c.rempart) && R.COULEURS.some((r) => r.id === c.couleur), nom);
      passe(s, 0.1); juge(s, nom);
      const t = R.reprend(JSON.stringify({ jeu: 'petit-soldat', version: 2, sac: [], zone: 'foret', quetes: { faites, encours: {} }, camp }));
      assert.ok(t); passe(t, 0.1); juge(t, `rechargé ${nom}`);
    }
  });

  // les parties d'avant le camp : ce que demandait chaque quête en ce temps-là
  const VIEUX = { f1: [], f2: ['f1'], f3: ['f1'], f4: ['f2'], f6: ['f1'], f14: ['f4'], f11: ['f6'], f7: ['f3'], f10: ['f3'], f16: ['f11'], f5: ['f4'], f13: ['f5'], f8: ['f5'], f12: ['f8'], f9: ['f8'] };
  const vieille = (faites, encours = [], o = {}) => R.reprend(JSON.stringify({ jeu: 'petit-soldat', version: 2, sac: [], classe: 'soldat', niveau: 5, zone: 'foret', quetes: { faites, encours: Object.fromEntries(encours.map((id) => [id, { compte: QUETES[id].buts.map(() => 0) }])) }, decouvertes: [], ...o }));
  /** Peut-on rentrer au camp à pied de là où l'on est ? */
  const relie = (s) => { const n = navDe(s.map), d = n.vers(0, 0, 2), c = n.pres(s.hero.x, s.hero.z, 2); return c >= 0 && Number.isFinite(d[c]); };
  /** Joue l'histoire jusqu'à la porte de Tristelande. Ce qui doit attendre que la forêt s'ouvre attend. */
  function finit(s, quoi) {
    for (let k = 0; ; k++) {
      assert.ok(k < 30, `${quoi} : bloquée, faites ${s.quetes.faites}`);
      grades(s); juge(s, quoi);
      const id = HISTOIRE.find((q) => s.quetes.encours[q]) || HISTOIRE.find((q) => R.disponible(s, q));
      assert.ok(id, `${quoi} : plus rien`);
      if (id === 'm1') return;
      if (!s.quetes.encours[id]) prend(s, id);
      accomplit(s, id); rends(s, id);
    }
  }
  test('f2 en cours : le tas de peaux n’est pas là, le sous-bois est ouvert, et l’histoire se finit', () => {
    const s = vieille(['f1'], ['f2']);
    assert.equal(s.camp.grade, 0);
    assert.ok(!s.map.evolutions.includes('peaux') && s.camp.ouverts.includes('sous_bois'));
    finit(s, 'f2 en cours');
  });
  test('f2 et f3 en cours à la fois, ou f3 toute seule : chacune mène quelque part, et l’histoire se finit', () => {
    for (const encours of [['f3', 'f2'], ['f3']]) {
      const s = vieille(['f1'], encours);
      for (const q of R.suivi(s)) assert.ok(q.ou.zone === 'foret' && q.ou.nom && q.ou.but === 0, `${encours} : ${q.id} ne mène nulle part`);
      finit(s, `${encours} en cours`);
    }
    const s = vieille(['f1', 'f6'], ['f2', 'f3'], { quetes: { faites: ['f1', 'f6'], encours: { f2: { compte: [1] }, f3: { compte: [4] } } } });
    const p = R.placePnj(s, 'perrine'), q = R.suivi(s).find((o) => o.id === 'f3');
    assert.ok(p && q.prete && q.ou.x === p.x && q.ou.z === p.z, 'Perrine attend ses saucisses');
    assert.ok(!s.mobs.some((m) => m.espece === 'loup' && m.mode !== 'dead' && Math.hypot(m.homeX - p.x, m.homeZ - p.z) < 12), 'pas de loup sur Perrine'); rends(s, 'f3');
  });
  test('un contrat pris avant le camp : le tableau est là, il le reprend, n’en propose pas d’autre, et ne s’envole pas', () => {
    assert.equal(R.placePnj(partie(['f1']), Z.tableau.id), null, 'pas de tableau, pas de repère');
    for (const n of [0, QUETES.kf1.buts[0].n]) {
      const s = vieille(['f1'], [], { quetes: { faites: ['f1'], encours: { kf1: { compte: [n] } } } });
      assert.equal(s.camp.grade, 0); assert.ok(s.map.evolutions.includes('tableau'));
      assert.deepEqual(R.quetesDuPnj(s, Z.tableau.id).proposees, []);
      va(s, Z.tableau, 3); appuie(s, 'pnj', Z.tableau.id);
      if (!n) continue;
      const q = R.suivi(s)[0]; assert.deepEqual([q.prete, q.ou.x, q.ou.z], [true, Z.tableau.x, Z.tableau.z]);
      rends(s, 'kf1'); passe(s, 0.3); assert.ok(s.map.evolutions.includes('tableau'), 'il ne disparaît pas sous nos yeux');
    }
  });
  test('ce qui a été rattrapé se dit une fois, reste noté, et f2 ou f3 sautée donne quand même ce qu’elle devait', () => {
    assert.equal(partie(['f1']).monde.rattrape, null); assert.equal(R.createGame({ seed: 7 }).monde.rattrape, null);
    assert.deepEqual(vieille(['f1']).monde.rattrape, { grade: 0, ajoutees: [], debut: true, donne: [] });
    const s = vieille(['f1', 'f2', 'f4'], ['f5'], { niveau: 2, xp: 0 }), g = s.monde.rattrape;
    assert.deepEqual([g.grade, [...g.ajoutees].sort(), g.debut], [s.camp.grade, ['f3', 'g1', 'g2', 'g3', 'g4'], false]);
    assert.deepEqual(s.camp.rattrapees, g.ajoutees);
    assert.deepEqual([s.sac.length, s.hero.xp], [1, R.xpDe(s, 'f3')], 'l’expérience et l’objet de f3');
    assert.deepEqual(g.donne, [{ id: 'f3', xp: R.xpDe(s, 'f3'), objet: s.sac[0] }], 'et l’écran sait le dire');
    assert.ok(R.peutPorter ? R.peutPorter('soldat', R.OBJETS[s.sac[0].base]) : true);
    const t = R.reprend(R.sauvePartie(s));
    assert.equal(t.monde.rattrape, null); assert.deepEqual(t.camp.rattrapees, s.camp.rattrapees);
    assert.deepEqual([t.sac.length, t.hero.xp], [1, s.hero.xp], 'une seule fois');
    // rien de sauté parmi les vieilles quêtes : rien de donné ; une liste abîmée ne garde que ce qui est fait
    assert.equal(vieille(['f1', 'f2', 'f3', 'f4'], ['f5']).sac.length, 0);
    assert.deepEqual(partie(['f1', 'f2'], {}, { camp: { rattrapees: ['f2', 'g5', 7, null] } }).camp.rattrapees, ['f2']);
  });
  test('f5 faite : palissade, forge, recrues, tour sont là, grade Bras droit sans cérémonie, gens présents', () => {
    const s = vieille(['f1', 'f2', 'f4', 'f5']);
    assert.equal(s.camp.grade, 4);
    assert.equal(R.promotionPrete(s), 0);
    for (const id of ['palissade_1', 'forge', 'recrues', 'tour_guet', 'cuisine', 'tableau']) assert.ok(s.map.evolutions.includes(id), id);
    for (const p of ['brune', 'tancrede', 'perrine', 'colin', 'mahaut', 'odon', 'ysolde', 'petit_luc']) assert.ok(s.pnj.some((x) => x.id === p), p);
    assert.ok(HISTOIRE.find((q) => R.disponible(s, q)) === 'g5');
    finit(s, 'f5 faite');
  });
  test('au marais, dans les cols, à la fin : Émissaire, camp entier, aucune Blême, et la suite est là', () => {
    const vieux = (z) => ORDRE_QUETES.filter((id) => QUETES[id].zone === z && id[0] !== 'g' && QUETES[id].histoire), foret = vieux('foret');
    const cas = [
      [foret, [], { zone: 'marais', veilleuses: ['foret'] }, 'm1'], [foret, ['m1'], { zone: 'marais', veilleuses: ['foret'] }, null], [[...foret, 'm1', 'm2'], [], { zone: 'marais', veilleuses: ['foret'] }, null],
      [[...foret, ...vieux('marais')], [], { zone: 'cols', veilleuses: ['foret', 'marais'] }, 'c1'], [[...foret, ...vieux('marais'), ...vieux('cols')], [], { zone: 'cols', veilleuses: ['foret', 'marais', 'cols'] }, null],
    ];
    for (const [faites, encours, o, suite] of cas) {
      const s = vieille(faites, encours, { niveau: 15, ...o });
      assert.equal(s.camp.grade, 5, `${faites.length} quêtes`);
      assert.equal(s.zone, o.zone);
      for (const id of faites) assert.ok(s.quetes.faites.includes(id));
      for (const id of encours) assert.ok(s.quetes.encours[id]);
      if (suite) assert.ok(R.disponible(s, suite), suite);
      if (o.veilleuses.length < 3) assert.ok(R.cap(s));
      range(s, o.zone === 'cols' ? 'marais' : o.zone); range(s, 'foret');
      assert.equal(s.map.brume, null);
      assert.equal(s.map.refuge.r, 18.6);
      for (const p of s.pnj) va(s, p, 3);
    }
  });
  test('au hasard : quarante vieilles parties, n’importe où, avec des à-côtés en cours ; aucune sur une île, aucune coincée', () => {
    const des = R.createRng(3), ids = Object.keys(VIEUX), prets = (faites) => ids.filter((id) => !faites.includes(id) && VIEUX[id].every((r) => faites.includes(r)));
    for (let g = 0; g < 40; g++) {
      const faites = [];
      for (let k = des.int(0, 14); k > 0; k--) { const l = prets(faites); if (l.length) faites.push(des.pick(l)); }
      const encours = prets(faites).filter(() => des.next() < 0.5), p = des.pick([{ x: 0, z: 0 }, ...Z.lieux, ...Z.meutes]);
      const s = vieille(faites, encours, { decouvertes: Z.lieux.filter(() => des.next() < 0.3).map((l) => l.id), veilleuses: faites.includes('f9') ? ['foret'] : [], lieu: { x: p.x + des.range(-6, 6), z: p.z + des.range(-6, 6), yaw: 0 } });
      const quoi = `vieille partie ${g} (faites ${faites}, en cours ${encours})`;
      assert.ok(relie(s), `${quoi} : sur une île, en ${s.hero.x.toFixed(1)}, ${s.hero.z.toFixed(1)}`);
      passe(s, 0.3);
      assert.equal(R.promotionPrete(s), 0, `${quoi} : un grade oublié`);
      for (const id of encours) assert.ok(s.quetes.encours[id], `${quoi} : ${id} perdue`);
      finit(s, quoi);
      for (const id of Object.keys(s.quetes.encours)) { accomplit(s, id); rends(s, id); }                  // la forêt est ouverte : tout ce qui attendait peut se faire
    }
  });
});

// ───────────────────────── L'histoire ─────────────────────────

describe('L’histoire de la forêt', () => {
  test('peu de bêtes d’abord, puis de plus en plus ; une quête à la fois, puis plusieurs ; et toujours un cap', () => {
    const s = partie(), monstres = {}, choix = {};
    passe(s, 0.3); monstres.depart = vivants(s).length; choix.depart = proposees(s).length;
    for (const id of FORET) {
      const p = R.prochainPas(s);
      assert.ok(p.id === id && p.pnj === QUETES[id].donneur && p.histoire, `avant ${id} : ${JSON.stringify(p)}`);
      assert.deepEqual([R.cap(s).quoi, R.cap(s).id], ['pas', QUETES[id].donneur], `avant ${id}`);
      prend(s, id); passe(s, 0.5); juge(s, `${id} prise`); monstres[id] = vivants(s).length;
      accomplit(s, id, (u) => { passe(u, 0.05); const c = R.cap(u); assert.deepEqual([c.quoi, c.id], ['quete', id]); juge(u, id); });
      passe(s, 0.05);
      const r = R.placePnj(s, QUETES[id].rend), c = R.cap(s);
      assert.ok(c.quoi === 'quete' && c.x === r.x && c.z === r.z, `${id} : à rendre`);
      rends(s, id); if (R.promotionPrete(s)) assert.equal(R.cap(s).quoi, 'promotion');
      grades(s); passe(s, 0.3); choix[id] = proposees(s).length; juge(s, `${id} rendue`);
    }
    assert.equal(monstres.depart, 0); assert.equal(monstres.f1, 0); assert.equal(monstres.f2, 3);
    for (const id of ['f3', 'g1', 'f4', 'g2']) assert.ok(monstres[id] <= 4, `${id} : ${monstres[id]} bêtes`);
    assert.ok(monstres.g3 >= 5 && monstres.f8 >= 9 && monstres.f8 <= 16, JSON.stringify(monstres));
    assert.deepEqual([choix.depart, choix.f1, choix.f2, choix.f3], [1, 1, 1, 1]);
    assert.ok(choix.g1 >= 2 && choix.g3 > choix.g1 && choix.g4 >= choix.g2, JSON.stringify(choix));
    assert.equal(s.camp.grade, 5);
    assert.ok(R.disponible(s, 'm1') && R.prochainPas(s).id === 'm1', 'nommé Émissaire, puis envoyé à Tristelande');
  });
  test('personne à qui l’on doit parler n’est à portée d’une bête, à aucune étape, dans aucune région', () => {
    let vus = 0;
    for (const id of HISTOIRE) for (let k = 0; k <= QUETES[id].buts.length; k++) {
      const s = partie(avant(id), { [id]: { compte: QUETES[id].buts.map((b, i) => (i < k ? b.n || 1 : 0)) } }, { camp: { grade: 5 } });
      for (const z in ZONES) for (const p of [...new Set([ZONES[z].tableau.id, ...ZONES[z].pnj.map((o) => o.id)])]) {
        const o = R.placePnj(s, p);
        if (o?.zone !== z || !['prete', 'nouvelle'].includes(R.marqueur(s, p))) continue;
        vus++;
        for (const m of ZONES[z].meutes) {
          if (!R.existe(s, z, m) || (m.revient && !vrai(s, m.revient))) continue;       // les gardiens de la cage : il a fallu les battre pour lui parler, et ils ne reviennent pas (essai suivant)
          const reste = ecart(o, m) - m.r - R.BESTIAIRE[m.espece].vision;
          assert.ok(reste > 3, `${id}, but ${k} : ${p} est à ${reste.toFixed(1)} m de ce que voit ${m.espece} (${m.x}, ${m.z})`);
        }
      }
    }
    assert.ok(vus > 300, `${vus}`);
  });
  test('battus, ceux du début ne reviennent pas tant que la quête n’est pas rendue ; rendue, il y a de quoi remplir un contrat', () => {
    const tue = (s) => { for (const w of vivants(s)) if (w.meute.revient) hurtMob(s, w, 1e7, 'auto'); passe(s, 1); }, la = (s) => vivants(s).filter((w) => w.meute.revient && !vrai(s, w.meute.revient)).length;
    // f3 : le sentier du sud n'a que ses trois renards, une seule fois
    let s = partie(avant('f3')); prend(s, 'f3'); pose(s, 0, 0); passe(s, 0.5);
    assert.deepEqual(vivants(s).map((w) => w.espece), ['renard', 'renard', 'renard']);
    s.quetes.encours.f3.compte[0] = QUETES.f3.buts[0].n; s.monde.change = true; tue(s); pose(s, 0, 0); passe(s, 150);
    assert.deepEqual(vivants(s).map((w) => w.espece), []);
    // la réserve, puis la cage de Mahaut : elle raconte son histoire sans personne dans le dos
    for (const [id, compte] of [['f4', [2, 0]], ['g2', [2, 1, 0]]]) {
      s = partie(avant(id), { [id]: { compte } }); pose(s, 0, 0); passe(s, 0.5); assert.ok(la(s) > 0, id);
      tue(s); passe(s, 150); assert.equal(la(s), 0, id);
      s = partie([...avant(id), id]); passe(s, 0.5); assert.ok(vivants(s).filter((w) => w.meute.revient === id).length > 0, `${id} rendue`);
    }
    s = partie([...avant('g1'), 'g1'], {}, { camp: { grade: 1 } });
    for (const id of R.quetesDuPnj(s, Z.tableau.id).proposees) { prend(s, id); accomplit(s, id); rends(s, id); }
  });
  test('jusqu’à la forge, peu de combats : un par bête au pire, aucun loup sur le chemin des saucisses, et personne ne tombe', () => {
    for (const classe of Object.keys(R.CLASSES)) for (const graine of [7, 2]) {
      const s = partieA('foret', { classe, graine }), robot = creeJoueur(s, { classe, joueur: 'maladroit' }), n = {}, loups = [];
      let etape = 'f1';
      robot.onEv = (e) => {
        if (e.type === 'quete_prise' && QUETES[e.id].histoire) etape = e.id;
        if (e.type === 'combat' && e.on) n[etape] = (n[etape] || 0) + 1;
        if (e.type === 'mob_mort' && e.espece === 'loup') loups.push(etape);
        if (e.type === 'quete_rendue' && e.id === 'g2') throw 'fin';
      };
      try { robot.joue(['foret'], 14); assert.fail('g2 jamais rendue'); } catch (e) { if (e !== 'fin') throw e; }
      const nom = `${classe}, graine ${graine} : ${JSON.stringify(n)}`, tout = Object.values(n).reduce((a, b) => a + b, 0);
      assert.ok((n.f1 || 0) === 0 && n.f2 <= 3 && n.f3 <= 4 && n.g1 <= 2 && tout <= 14, nom);
      assert.ok(!loups.includes('f3') && !loups.includes('g1'), `${nom}, loups pendant ${loups}`);
      assert.equal(robot.morts, 0, nom);
    }
  });
  test('tout près de ce qu’une quête attend, le bouton le propose, de quelque côté qu’on vienne', () => {
    let essais = 0;
    for (const zone of Object.keys(ZONES)) for (const id of ORDRE_QUETES.filter((q) => QUETES[q].zone === zone)) {
      const tout = (q) => [...new Set(QUETES[q].requiert.flatMap((r) => [...tout(r), r]))], q = QUETES[id];
      q.buts.forEach((b, i) => {
        if (!['activer', 'ramasser'].includes(b.type) || b.lieu === 'veilleuse') return;
        const s = R.createGame({ seed: 7, zone: b.zone || zone, veilleuses: ['foret', 'marais'], camp: { grade: 1 }, quetes: { faites: tout(id), encours: { [id]: { compte: q.buts.map((x, k) => (k < i ? x.n || 1 : 0)) } } } });
        if (R.butsDe(s, id)[i].ferme) return;
        s.mobs = []; s.monde.attend = false;
        const la = b.type === 'ramasser' ? s.objetsSol.filter((o) => o.objet === b.objet) : ZONES[s.zone].points.filter((p) => (b.lieux || [b.lieu]).includes(p.id));
        for (const p of la) for (let a = 0; a < 6.2; a += 0.52) for (const d of [0.7, 1.3]) {
          const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
          if (ecart(R.collide(s.map, { x, z }, RAYON), { x, z }) > 0.02 || !s.map.ouvert(x, z)) continue;
          pose(s, x, z); s.time += 1; essais++;
          const o = R.interactionProche(s);
          assert.ok(o && (o.type === 'point' || o.type === 'objet' || (o.type === 'pnj' && ['prete', 'nouvelle'].includes(R.marqueur(s, o.id)))), `${id}, ${p.nom || p.id} : on a « ${o?.action} ${o?.nom} » en ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
      });
    }
    assert.ok(essais > 400, `${essais} essais`);
  });
  test('m1 attend qu’on soit Émissaire ; en attendant, tout mène à Brune', () => {
    const s = partie(FORET, {}, { camp: { grade: 4 } });
    assert.ok(!R.disponible(s, 'm1') && R.cap(s).quoi === 'promotion');
    promeut(s); passe(s, 0.1); assert.ok(R.disponible(s, 'm1'));
    prend(s, 'm1'); const c = R.cap(s), porte = Z.passages.find((p) => p.vers === 'marais');
    assert.ok(!c.ici && c.x === porte.x && c.z === porte.z, 'le cap mène à la porte du sud');
  });
  test('recharger après chaque pas, dans toute la forêt : on retrouve tout, et on finit', () => {
    let s = partie();
    for (const id of FORET) {
      prend(s, id);
      s = accomplit(s, id, (u) => { const t = R.reprend(R.sauvePartie(u)); assert.deepEqual(t.quetes.encours[id].compte, u.quetes.encours[id].compte, id); assert.deepEqual(t.camp, u.camp); passe(t, 0.1); juge(t, id); return t; });
      rends(s, id); s = R.reprend(R.sauvePartie(s)); passe(s, 0.1); grades(s);
    }
    assert.ok(R.disponible(s, 'm1'));
  });
  test('un à-côté ou un contrat proposé peut toujours se faire tout de suite', () => {
    const vus = new Set();
    for (let n = 0; n <= FORET.length; n++) for (const grade of [0, 1, 5]) {
      const s0 = partie(FORET.slice(0, n), {}, { camp: { grade } }), l = [...proposees(s0).filter((id) => QUETES[id].zone === 'foret'), ...(grade ? R.quetesDuPnj(s0, Z.tableau.id).proposees : [])];
      for (const id of l) {
        const cle = `${id} ${n}`;
        if (vus.has(cle)) continue;
        vus.add(cle);
        const s = partie(FORET.slice(0, n), {}, { camp: { grade: Math.max(1, grade) } });
        prend(s, id);
        assert.ok(R.suivi(s).find((q) => q.id === id).ou.nom, `${cle} : nulle part où aller`);
        accomplit(s, id); rends(s, id); juge(s, cle);
      }
    }
  });
  test('un à-côté pris dès qu’il se propose, sans rien d’autre de fait que ce qu’il demande, se finit', () => {
    const tout = (id) => [...new Set(QUETES[id].requiert.flatMap((r) => [...tout(r), r]))];
    for (const id of ORDRE_QUETES.filter((q) => QUETES[q].zone === 'foret' && !QUETES[q].contrat)) {
      const s = partie(tout(id));
      assert.ok(R.disponible(s, id), id);
      prend(s, id); accomplit(s, id, (u) => juge(u, id)); rends(s, id);
    }
  });
  test('dans n’importe quel ordre, en abandonnant, en mourant, en voyageant, en rechargeant : l’histoire va toujours au bout', () => {
    for (let g = 0; g < 6; g++) {
      const des = R.createRng(g * 77 + 5), trace = [];
      let s = R.createGame({ seed: 7, graineButin: g, classe: Object.keys(R.CLASSES)[g % 3] });
      const cours = (prete) => des.pick(Object.keys(s.quetes.encours).filter((id) => R.estPrete(s, id) === prete));
      const gestes = {
        prend() { const l = ORDRE_QUETES.filter((id) => R.disponible(s, id) && R.placePnj(s, QUETES[id].donneur)?.zone === s.zone), id = des.pick([...l.filter((x) => !QUETES[x].histoire), ...l, ...(s.zone === 'foret' && s.camp.grade ? R.quetesDuPnj(s, Z.tableau.id).proposees : [])]); if (id && QUETES[id].zone === 'foret') prend(s, id); return id; },
        avance() { const id = cours(false); if (id) unPas(s, id, des.pick(R.butsDe(s, id).map((b, i) => (!b.fait && !b.ferme ? i : -1)).filter((i) => i >= 0))); return id; },
        rend() { const id = cours(true); if (id) rends(s, id); return id; },
        abandonne() { const id = des.next() < 0.3 && cours(des.next() < 0.5); if (id) R.abandonneQuete(s, id); return id; },
        meurt() { hurtHero(s, 1e9, null); R.update(s, {}, PAS); if (des.next() < 0.3) s = R.reprend(R.sauvePartie(s)); else { for (let k = 0; k < 60; k++) R.update(s, {}, PAS); R.revive(s); } return 'mort'; },
        voyage() { if (!s.veilleuses.includes('foret')) return null; range(s, 'marais'); range(s, 'foret'); return 'marais'; },
        recharge() { s = R.reprend(R.sauvePartie(s)); return 'recharge'; },
        grade() { return des.next() < 0.6 && grades(s).length; },
        relais() { const r = des.pick(Z.relais), k = des.pick(R.choixRelais(s, r.id)?.choix || []); if (!k || s.map.brume?.dist(r.x, r.z) > -1) return null; va(s, r, 2.5); R.agitRelais(s, r.id, k.code); return `${r.id} ${k.code}`; },
        flane() { s.hero.yaw = des.range(-3, 3); passe(s, des.range(1, 5), { avance: 1 }); return 'flâne'; },
        epingle() { const id = cours(false); if (id) R.epingle(s, id); return id; },
      };
      const noms = ['prend', 'prend', 'prend', 'avance', 'avance', 'avance', 'avance', 'avance', 'avance', 'rend', 'rend', 'abandonne', 'meurt', 'voyage', 'recharge', 'grade', 'relais', 'flane', 'epingle'];
      try {
        for (let k = 0; k < 90; k++) { const n = des.pick(noms), r = gestes[n](); if (r) { trace.push(`${n} ${r}`); passe(s, 0.1); juge(s, `${n} ${r}`); } }
        finit(s, 'la fin');
      } catch (e) { e.message = `partie ${g} : ${e.message}\n  derniers gestes : ${trace.slice(-6).join(' | ')}\n  faites ${s.quetes.faites} ; en cours ${Object.keys(s.quetes.encours)} ; relais ${JSON.stringify(s.camp.relais)}`; throw e; }
    }
    function finit(s, quoi) {
      for (let k = 0; !R.disponible(s, 'm1') && !s.quetes.encours.m1 && !s.quetes.faites.includes('m1'); k++) {
        assert.ok(k < 30, `${quoi} : bloquée`);
        grades(s);
        const id = HISTOIRE.find((q) => s.quetes.encours[q]) || HISTOIRE.find((q) => R.disponible(s, q));
        if (!id || id === 'm1') continue;
        if (!s.quetes.encours[id]) prend(s, id);
        accomplit(s, id, (u) => juge(u, `${quoi} ${id}`)); rends(s, id);
      }
    }
  });
});

// ───────────────────────── Les mots ─────────────────────────

describe('Les mots du camp', () => {
  const textes = [
    ...GRADES.flatMap((g) => [g.nom, g.charge, g.avantage, ...g.dit]), ...[...R.REMPARTS, ...R.COULEURS].flatMap((r) => [r.nom, r.dit || '']),
    ...Z.relais.map((r) => r.nom), ...R.RECRUES.map((p) => R.PNJS[p].nom),
    ...['g1', 'g2', 'g3', 'g4', 'g5', 'm1'].flatMap((id) => JSON.stringify(QUETES[id]).match(/"(?:[^"\\]|\\.)*"/g).map((t) => t.slice(1, -1)).filter((t) => / /.test(t))),
  ];
  test('vraies apostrophes, espaces insécables, pas de majuscule oubliée ni d’espace en trop', () => {
    assert.ok(textes.length > 80);
    for (const t of textes) { assert.ok(!/'/.test(t), t); assert.ok(!/ [:;!?»]|« /.test(t), t); assert.ok(!/ {2}|\s$|^\s|\.\.\./.test(t), t); }
  });
  test('chaque avantage annoncé par un grade existe : il est dit là où il est donné', () => {
    const dit = (n, re) => assert.match(`${GRADES[n].charge} ${GRADES[n].avantage}`, re);
    dit(1, /moitié prix/); dit(2, /Trois lanternes/); dit(2, /tu te relèves/); dit(3, /trois recrues/); dit(3, /un repas/); dit(4, /couleurs/); dit(4, /remparts/); dit(4, /solde/); dit(5, /moitié prix/); dit(5, /paient mieux/);
    assert.ok(CAMP.lanternes === 3 && CAMP.repas === 0.5 && CAMP.vente > 1 && CAMP.solde > 0 && RECRUES.length === 3);
  });
  test('Brune et Tancrède nomment Tristelande avant d’y envoyer', () => {
    assert.match(GRADES[5].dit.join(' '), /Tristelande/);
    assert.match(JSON.stringify(QUETES.m1.propose ?? QUETES.m1.textes), /Tristelande/);
  });
});
