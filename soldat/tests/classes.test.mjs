// Les trois classes, leurs sorts, les niveaux et les 54 talents : « node --test tests/classes.test.mjs ».
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../src/core/index.js';
import { RANGS } from '../src/core/data.js';
import { VITESSE_INCANTE } from '../src/core/classes.js';
import { poseMob } from '../src/core/mobs.js';
import { pointsRequis, rangeTalents } from '../src/core/talents.js';
import { poseEffet, vitesseDe } from '../src/core/effets.js';
import { MALADROIT, mesure, normaux } from './balance.mjs';

const { SORTS, CLASSES, SPECIALISATIONS, TALENTS } = R;
const DT = 1 / 60;
const PRE = { ...R.createMap('foret', 7), forNear: () => {}, estRefuge: () => false, profondeur: () => 0, radius: 200 };

/** Un héros au milieu d'un pré vide, sans hasard de coup décisif sauf si on le demande. */
function pre({ classe = 'soldat', spe = null, niveau = 1, talents = {}, seed = 1 } = {}) {
  const s = R.createGame({ seed, map: PRE, classe, spe, niveau });
  s.mobs = []; s.pnj = []; s.coffres = [];
  s.hero.talents = { ...talents };
  R.recalcule(s);
  Object.assign(s.hero, { x: 0, z: 0, yaw: 0, hp: s.hero.maxHp });
  return s;
}
/** Un sac de sable : un loup qui ne bouge pas, ne frappe pas, et ne meurt pas. */
function sac(s, x, z, { espece = 'loup', niveau = 1, pv = 1e6, ...reste } = {}) {
  const m = poseMob(s, espece, x, z, { niveau });
  Object.assign(m, { hp: pv, maxHp: pv, mode: 'chase', force: 0, forceT: 0, ...reste });
  s.prochainMob = Math.max(s.prochainMob || 1, m.id + 1);
  return m;
}
const IMMOBILE = { avance: 0, cote: 0, tourne: 0 };
function joue(s, t, input = IMMOBILE, chaque) {
  const ev = [];
  for (let k = Math.round(t / DT); k > 0; k--) { chaque?.(); ev.push(...R.update(s, input, DT)); }
  return ev;
}
/** Tient les sacs de sable à leur place, pour mesurer. */
const fige = (s) => { const p = s.mobs.map((m) => [m, m.x, m.z]); return () => { for (const [m, x, z] of p) { m.x = x; m.z = z; m.semeT = 0; m.homeX = x; m.homeZ = z; } }; };
const degats = (ev, source, cible) => ev.filter((e) => e.type === 'hit' && e.target !== 'hero' && (!source || e.source === source) && (!cible || e.target === cible)).reduce((a, e) => a + e.amount, 0);
const lance = (s, id) => { const o = R.castSpell(s, id); assert.ok(o.ok, `${id} : ${o.reason}`); return o; };
const proche = (a, b, tol, quoi = '') => assert.ok(Math.abs(a - b) <= tol, `${quoi} ${a} au lieu de ${b}`);

describe('les classes', () => {
  test('trois classes, cinq sorts et deux spécialisations chacune, une signature au niveau 10', () => {
    assert.deepEqual(Object.keys(CLASSES), ['soldat', 'rodeur', 'mage']);
    for (const c of Object.values(CLASSES)) {
      assert.equal(c.sorts.length, 5);
      assert.deepEqual([...c.barre].sort(), [...c.sorts].sort());
      assert.equal(c.specialisations.length, 2);
      assert.ok(c.nom && c.idee && c.texte);
      for (const id of c.sorts) assert.ok(SORTS[id].niveau <= 4 && SORTS[id].texte, id);
      for (const spe of c.specialisations) {
        assert.equal(SPECIALISATIONS[spe].classe, c.id);
        assert.equal(SORTS[SPECIALISATIONS[spe].signature].niveau, 10);
        const s = pre({ classe: c.id, spe, niveau: 10 });
        assert.equal(s.hero.sorts.length, 6);
        assert.equal(R.barreSorts(s).length, 6);
      }
      assert.equal(pre({ classe: c.id }).hero.sorts.length, 2, 'deux sorts au premier niveau');
    }
  });

  test('le rôdeur et le mage touchent de loin, chacun avec son projectile ; le soldat au contact', () => {
    for (const [classe, genre] of [['rodeur', 'fleche'], ['mage', 'etincelle']]) {
      const s = pre({ classe }), m = sac(s, 0, 12);
      R.selectTarget(s, m.id);
      const ev = joue(s, 4, IMMOBILE, fige(s));
      assert.ok(ev.some((e) => e.type === 'tir' && e.genre === genre), `${classe} tire`);
      assert.ok(degats(ev) > 0, `${classe} touche`);
    }
    const s = pre(), m = sac(s, 0, 12);
    R.selectTarget(s, m.id);
    assert.equal(degats(joue(s, 4, IMMOBILE, fige(s))), 0);
  });

  test('rien n’oriente le joueur à sa place : dos à la cible, ni attaque ni sort', () => {
    for (const classe of Object.keys(CLASSES)) {
      const s = pre({ classe, niveau: 4 }), m = sac(s, 0, -CLASSES[classe].portee + 1);
      R.selectTarget(s, m.id);
      const ev = joue(s, 3, IMMOBILE, fige(s));
      assert.equal(s.hero.yaw, 0, classe);
      assert.equal(degats(ev), 0, classe);
      const sort = { soldat: 'entaille', rodeur: 'tir_appuye', mage: 'boule_braise' }[classe];
      assert.equal(R.castSpell(s, sort).ok, false, `${classe} : ${sort} dans le dos`);
    }
  });
});

describe('incanter et tirer', () => {
  test('on incante en marchant, moins vite ; la flèche part à la fin de la visée', () => {
    const marche = (id) => {
      const s = pre({ classe: 'rodeur' }), m = sac(s, 0, 14);
      R.selectTarget(s, m.id);
      if (id) lance(s, id);
      joue(s, 0.3, { avance: 0, cote: 1, tourne: 0 });
      const x = s.hero.x;
      joue(s, 0.5, { avance: 0, cote: 1, tourne: 0 });
      return Math.abs(s.hero.x - x);
    };
    proche(marche('tir_appuye') / marche(null), VITESSE_INCANTE, 0.03, 'vitesse en visant');
    const s = pre({ classe: 'rodeur' }), m = sac(s, 0, 14);
    R.selectTarget(s, m.id);
    lance(s, 'tir_appuye');
    const avant = joue(s, SORTS.tir_appuye.incantation - 0.1, IMMOBILE, fige(s));
    assert.ok(avant.some((e) => e.type === 'incante') || s.hero.incante);
    assert.equal(degats(avant, 'tir_appuye'), 0);
    assert.ok(degats(joue(s, 1, IMMOBILE, fige(s)), 'tir_appuye') >= SORTS.tir_appuye.degats[0]);
  });

  test('un projectile suit sa cible', () => {
    const s = pre({ classe: 'mage' }), m = sac(s, 0, 14);
    R.selectTarget(s, m.id);
    lance(s, 'eclat_givre');
    const ev = joue(s, 1.2, IMMOBILE, () => { m.x += 3 * DT; m.z = 14; });
    assert.ok(degats(ev, 'eclat_givre') > 0);
    assert.ok(m.effets.ralenti && vitesseDe(m) <= 0.5);
  });

  test('fuir en tirant marche : un loup ralenti ne rattrape ni le rôdeur ni le mage', () => {
    for (const [classe, ralentit] of [['rodeur', 'fleche_plombee'], ['mage', 'eclat_givre']]) {
      const s = pre({ classe }), m = poseMob(s, 'loup', 0, 9, { niveau: 1 });
      m.mode = 'chase'; m.hp = m.maxHp = 1e5;
      R.selectTarget(s, m.id);
      lance(s, ralentit);
      let mini = 99;
      const ev = joue(s, 5, { avance: -1, cote: 0, tourne: 0 }, () => { m.homeX = m.x; m.homeZ = m.z; if (s.time > 1) mini = Math.min(mini, R.targetDistance(s)); });
      assert.ok(mini > 2, `${classe} rattrapé à ${mini}`);
      assert.ok(!ev.some((e) => e.type === 'hit' && e.target === 'hero'), `${classe} mordu`);
      assert.ok(degats(ev) > 0, `${classe} tire en reculant`);
    }
  });
});

describe('les sorts du rôdeur', () => {
  test('la Dérobade recule de 8 m et esquive tout en l’air', () => {
    const s = pre({ classe: 'rodeur', niveau: 2 });
    lance(s, 'derobade');
    joue(s, 0.8);
    proche(s.hero.z, -SORTS.derobade.distance, 0.3, 'recul');
  });
  test('le Piège attend, puis retient le premier qui passe ; un deuxième remplace le premier', () => {
    const s = pre({ classe: 'rodeur', niveau: 3 });
    lance(s, 'piege');
    joue(s, 1);
    const pieges = () => s.zonesSol.filter((z) => z.genre === 'piege');
    assert.equal(pieges().length, 1);
    s.hero.z = -10;
    s.hero.cds.piege = 0;
    lance(s, 'piege'); joue(s, 1);
    assert.equal(pieges().length, 1, 'un seul à la fois');
    proche(pieges()[0].z, -10, 0.1);
    const m = sac(s, 0, -10);
    const ev = joue(s, 0.2);
    assert.ok(ev.some((e) => e.type === 'piege_ferme'));
    assert.ok(m.effets.racine);
    assert.equal(vitesseDe(m), 0);
    assert.equal(pieges().length, 0);
  });
  test('la Pluie de flèches touche tout ce qui entoure la cible, six fois', () => {
    const s = pre({ classe: 'rodeur', niveau: 4 }), a = sac(s, 0, 12), b = sac(s, 2, 13), c = sac(s, 12, 12);
    R.selectTarget(s, a.id);
    lance(s, 'pluie_fleches');
    const ev = joue(s, 5, IMMOBILE, fige(s)), n = (id) => ev.filter((e) => e.type === 'hit' && e.source === 'pluie_fleches' && e.target === id).length;
    assert.equal(n(a.id), 6); assert.equal(n(b.id), 6); assert.equal(n(c.id), 0);
  });
  test('la Nasse immobilise et empoisonne tout un groupe ; le Perce-cœur marque sa cible', () => {
    const s = pre({ classe: 'rodeur', spe: 'trappeur', niveau: 10 }), a = sac(s, 0, 12), b = sac(s, 2, 12);
    R.selectTarget(s, a.id);
    lance(s, 'nasse'); joue(s, 1.5, IMMOBILE, fige(s));
    for (const m of [a, b]) assert.ok(m.effets.racine && m.effets.poison);
    const t = pre({ classe: 'rodeur', spe: 'traqueur', niveau: 10 }), m = sac(t, 0, 12);
    R.selectTarget(t, m.id);
    lance(t, 'perce_coeur'); joue(t, 2.4, IMMOBILE, fige(t));
    assert.equal(m.effets.marque.k, 1.15);
  });
});

describe('les sorts du mage', () => {
  test('la Boule de braise fait brûler ; le Voile encaisse à sa place', () => {
    const s = pre({ classe: 'mage', niveau: 2 }), m = sac(s, 0, 12);
    R.selectTarget(s, m.id);
    lance(s, 'boule_braise');
    const ev = joue(s, 9, IMMOBILE, fige(s));
    proche(degats(ev, 'brulure'), 18 * s.hero.force, 5, 'brûlure');
    s.hero.hp = s.hero.maxHp;
    lance(s, 'voile');
    m.force = 1; m.x = s.hero.x; m.z = s.hero.z + 1.5;
    const vie = s.hero.hp;
    joue(s, 4);
    assert.equal(s.hero.hp, vie, 'le voile a pris les coups');
  });
  test('l’Onde froide gèle tout ce qui est à moins de 5 m ; le Saut de brume suit la marche', () => {
    const s = pre({ classe: 'mage', niveau: 4 }), a = sac(s, 0, 4), b = sac(s, -3, -2), c = sac(s, 0, 9);
    lance(s, 'onde_froide'); joue(s, 0.4, IMMOBILE, fige(s));
    assert.ok(a.effets.racine && b.effets.racine && !c.effets.racine);
    s.mobs = [];
    joue(s, 0.3, { avance: 0, cote: 1, tourne: 0 });
    const x = s.hero.x;
    lance(s, 'saut_brume'); joue(s, 0.12, { avance: 0, cote: 1, tourne: 0 });
    proche(Math.abs(s.hero.x - x), SORTS.saut_brume.distance, 1, 'saut');
  });
  test('la Colonne de feu jaillit une seconde plus tard ; le Tombeau de glace se brise au coup suivant', () => {
    const s = pre({ classe: 'mage', spe: 'braise', niveau: 10 }), m = sac(s, 0, 12);
    R.selectTarget(s, m.id);
    lance(s, 'colonne_feu');
    assert.equal(degats(joue(s, 0.9, IMMOBILE, fige(s)), 'colonne_feu'), 0);
    assert.ok(degats(joue(s, 1, IMMOBILE, fige(s)), 'colonne_feu') >= SORTS.colonne_feu.degats[0]);
    const g = pre({ classe: 'mage', spe: 'givre', niveau: 10 }), o = sac(g, 0, 12);
    R.selectTarget(g, o.id);
    lance(g, 'tombeau_glace');
    const ev = joue(g, 5, IMMOBILE, fige(g));
    assert.ok(ev.some((e) => e.type === 'brise'), 'la glace se brise');
  });
});

describe('niveaux et expérience', () => {
  test('quinze niveaux ; la vie et les dégâts montent, un point de talent par niveau à partir du 2', () => {
    let avant = 0;
    for (let n = 1; n <= 15; n++) {
      const s = pre({ niveau: n });
      assert.ok(s.hero.maxHp > avant); avant = s.hero.maxHp;
      assert.equal(s.hero.points, n - 1);
    }
  });
  test('gagner un niveau soigne, apprend les sorts, et l’expérience en trop passe au niveau suivant', () => {
    const s = pre();
    s.hero.hp = 10;
    R.gagneXp(s, R.XP_NIVEAUX[1] + 20, 'quete');
    assert.equal(s.hero.niveau, 2);
    assert.equal(s.hero.xp, 20);
    assert.equal(s.hero.hp, s.hero.maxHp);
    assert.ok(s.hero.sorts.includes('bouclier'));
    const ev = R.update(s, IMMOBILE, DT);
    assert.equal(ev.find((e) => e.type === 'niveau').n, 2);
    R.gagneXp(s, 1e6);
    assert.equal(s.hero.niveau, 15);
    R.gagneXp(s, 1e6);
    assert.equal(s.hero.niveau, 15);
  });
  test('un monstre trop faible ne rapporte plus rien, un élite cinq fois plus, un renfort jamais rien', () => {
    const m = { niveau: 5, rang: 'normal' };
    assert.ok(R.xpMonstre(m, 5) > R.xpMonstre(m, 6) && R.xpMonstre(m, 6) > R.xpMonstre(m, 8));
    assert.equal(R.xpMonstre(m, 10), 0);
    assert.ok(R.xpMonstre(m, 4) > R.xpMonstre(m, 5));
    assert.equal(R.xpMonstre({ ...m, rang: 'elite' }, 5), R.xpMonstre(m, 5) * RANGS.elite.xp);
    assert.equal(R.xpMonstre({ ...m, renfort: true }, 5), 0);
    const c = (d) => R.couleurNiveau({ hero: { niveau: 8 } }, { niveau: 8 + d });
    assert.deepEqual([-5, -3, 0, 2, 4].map(c), ['gris', 'vert', 'jaune', 'orange', 'rouge']);
  });
});

describe('les 54 talents', () => {
  const tous = Object.values(TALENTS);
  test('quatre au tronc de chaque classe, sept par spécialisation, bien rangés', () => {
    assert.equal(tous.length, 54);
    for (const c of Object.keys(CLASSES)) assert.equal(R.talentsDe(c).length, 4);
    for (const s of Object.keys(SPECIALISATIONS)) assert.equal(R.talentsDe(s).length, 7);
    for (const t of tous) {
      assert.ok(t.nom && t.rangs >= 1 && t.rangs <= 3, t.id);
      for (const v of Object.values(t.effets)) assert.equal(v.length, t.rangs, `${t.id} : une valeur par rang`);
      if (t.requiert) assert.ok(TALENTS[t.requiert].arbre === t.arbre && TALENTS[t.requiert].etage < t.etage, t.id);
    }
    const places = tous.map((t) => `${t.arbre}/${t.etage}/${t.colonne}`);
    assert.equal(new Set(places).size, 54, 'deux talents à la même place');
    for (const s of Object.keys(SPECIALISATIONS)) assert.ok(R.talentsDe(s).reduce((a, t) => a + t.rangs, 0) >= 10, `${s} : assez de rangs pour monter au dernier étage`);
  });

  test('chaque effet est vraiment lu par les règles', () => {
    const regles = ['heros', 'sorts', 'effets', 'mobs', 'niveaux'].map((f) => readFileSync(new URL(`../src/core/${f}.js`, import.meta.url), 'utf8')).join('\n');
    const cles = new Set([...tous.flatMap((t) => Object.keys(t.effets)), ...Object.values(SPECIALISATIONS).flatMap((s) => Object.keys(s.passif.effets))]);
    for (const c of cles) assert.match(regles, new RegExp(`(mods|\\bm)\\.${c}\\b`), `personne ne lit mods.${c}`);
  });

  test('le texte dit les vrais chiffres de chaque rang', () => {
    for (const t of tous) {
      const dits = [];
      for (let r = 1; r <= t.rangs; r++) {
        const texte = t.texte(r);
        assert.ok(texte.length > 20 && texte.endsWith('.') && !/undefined|NaN|\d\.\d/.test(texte), `${t.id} : ${texte}`);
        dits.push(texte);
      }
      assert.equal(new Set(dits).size, t.rangs, `${t.id} : chaque rang doit dire un chiffre différent`);
    }
    assert.match(TALENTS.cuir_tanne.texte(2), /10\s%/);
    assert.match(TALENTS.pointe_lourde.texte(3), /24\s%/);
  });

  test('un point à la fois, les étages s’ouvrent peu à peu, et on peut tout reprendre', () => {
    const s = pre({ spe: 'rempart', niveau: 15 });
    assert.equal(R.prendTalent(s, 'forteresse').code, 'talent_verrouille');
    assert.equal(R.prendTalent(s, 'braises_vives').code, 'talent_inconnu');
    assert.equal(R.prendTalent(s, 'fil_aiguise').code, 'autre_spe');
    for (let i = 0; i < 3; i++) assert.ok(R.prendTalent(s, 'bois_double').ok);
    assert.equal(R.prendTalent(s, 'bois_double').code, 'talent_plein');
    assert.equal(s.hero.points, 11);
    assert.ok(R.prendTalent(s, 'eclats').ok);
    // le combat dure encore quelques secondes après le dernier coup : seul un monstre qui nous poursuit empêche de relire ses talents
    const loup = { mode: 'chase' };
    s.hero.inCombat = true; s.mobs.push(loup);
    assert.equal(R.rendTalents(s).code, 'en_combat');
    assert.equal(R.prendTalent(s, 'pied_ferme').code, 'en_combat');
    loup.mode = 'dead';
    assert.ok(R.rendTalents(s).ok);
    assert.deepEqual(s.hero.talents, {});
    assert.equal(s.hero.points, 14);
    assert.ok(R.etatTalent(s, 'forteresse').reason);
  });

  test('on peut atteindre le dernier talent de chaque spécialisation avant le niveau 15', () => {
    for (const spe of Object.keys(SPECIALISATIONS)) {
      const s = pre({ classe: SPECIALISATIONS[spe].classe, spe, niveau: 15 }), fin = R.talentsDe(spe).find((t) => t.etage === 4), voulu = [];
      for (let t = fin; t; t = t.requiert && TALENTS[t.requiert]) voulu.unshift(t.id);
      for (let garde = 0; garde < 20 && !s.hero.talents[fin.id]; garde++) {
        const id = voulu.find((v) => !s.hero.talents[v] && R.etatTalent(s, v).possible) || R.talentsDe(spe).find((t) => t !== fin && R.etatTalent(s, t.id).possible)?.id;
        assert.ok(id && R.prendTalent(s, id).ok, `${spe} bloqué`);
      }
      assert.ok(s.hero.talents[fin.id], `${spe} : ${fin.nom}`);
      assert.ok(pointsRequis(fin) + 1 <= 14);
    }
  });

  test('on choisit sa spécialisation au niveau 5 ; en changer rend les points de l’ancien arbre', () => {
    const s = pre({ niveau: 4 });
    assert.equal(R.choisisSpe(s, 'lame').code, 'niveau_trop_bas');
    const h = pre({ niveau: 10 });
    assert.equal(R.choisisSpe(h, 'braise').code, 'autre_spe');
    assert.ok(R.choisisSpe(h, 'lame').ok);
    R.prendTalent(h, 'fil_aiguise'); R.prendTalent(h, 'cuir_tanne');
    assert.ok(h.hero.sorts.includes('coup_de_grace'));
    assert.equal(R.choisisSpe(h, 'rempart').code, 'hors_refuge');
    h.map = { ...PRE, estRefuge: () => true };
    assert.ok(R.choisisSpe(h, 'rempart').ok);
    assert.deepEqual(h.hero.talents, { cuir_tanne: 1 });
    assert.ok(h.hero.sorts.includes('mur_acier') && !h.hero.sorts.includes('coup_de_grace'));
  });

  test('une sauvegarde trafiquée ne donne pas de talents en trop', () => {
    assert.deepEqual(rangeTalents({ forteresse: 1 }, 'soldat', 'rempart', 15), {});
    assert.deepEqual(rangeTalents({ cuir_tanne: 99, braises_vives: 3, machin: 1 }, 'soldat', null, 15), { cuir_tanne: 2 });
    assert.deepEqual(rangeTalents({ cuir_tanne: 2, main_ferme: 2 }, 'soldat', null, 2), { cuir_tanne: 1 });
    assert.deepEqual(rangeTalents('oups', 'soldat', null, 15), {});
  });
});

describe('des talents qui changent la façon de jouer', () => {
  /** Joue la même scène sans, puis avec le talent. */
  const compare = (opts, talents, scene) => [scene(pre({ ...opts, talents: {} })), scene(pre({ ...opts, talents }))];

  test('Rempart : le Bouclier rend les coups et éclate, l’acier soigne', () => {
    const [sans, avec] = compare({ spe: 'rempart', niveau: 15 }, { bois_double: 3, eclats: 1 }, (s) => {
      const m = sac(s, 0, 1.6, { force: 3 });
      lance(s, 'bouclier');
      return degats(joue(s, 9, IMMOBILE, fige(s)), 'eclats', m.id);
    });
    assert.equal(sans, 0); assert.ok(avec > 0, `éclats ${avec}`);
    const [r0, r1] = compare({ spe: 'rempart', niveau: 15 }, { second_souffle: 1 }, (s) => { sac(s, 0, 1.6, { force: 1 }); s.hero.hp = s.hero.maxHp * 0.31; let max = 0; joue(s, 6, IMMOBILE, () => { max = Math.max(max, s.hero.hp); }); return max / s.hero.maxHp; });
    assert.ok(r1 > r0 + 0.2, `${r0} → ${r1}`);
  });

  test('Lame : l’Entaille large saigne tout le monde, l’Élan rouge rend la Charge', () => {
    const [un, tous] = compare({ spe: 'lame', niveau: 15 }, { entaille_large: 1 }, (s) => {
      const l = [sac(s, 0, 2), sac(s, 1.2, 1.7), sac(s, -1.2, 1.7)];
      R.selectTarget(s, l[0].id); lance(s, 'entaille'); joue(s, 0.4, IMMOBILE, fige(s));
      return l.filter((m) => m.effets.saigne).length;
    });
    assert.deepEqual([un, tous], [1, 3]);
    const [a, b] = compare({ spe: 'lame', niveau: 15 }, { elan_rouge: 1 }, (s) => {
      const m = sac(s, 0, 12, { pv: 1 });
      R.selectTarget(s, m.id); lance(s, 'charge'); joue(s, 3);
      const o = sac(s, s.hero.x, s.hero.z + 10); R.selectTarget(s, o.id);
      return R.spellStatus(s, 'charge').usable;
    });
    assert.deepEqual([a, b], [false, true]);
  });

  test('Rôdeur : deux pièges, un piège laissé en partant, un poison qui saute', () => {
    const poses = (s) => { lance(s, 'piege'); joue(s, 1); s.hero.cds.piege = 0; s.hero.z -= 6; lance(s, 'piege'); joue(s, 1); return s.zonesSol.filter((z) => z.genre === 'piege').length; };
    assert.deepEqual(compare({ classe: 'rodeur', spe: 'trappeur', niveau: 15 }, { deux_pieges: 1 }, poses), [1, 2]);
    assert.deepEqual(compare({ classe: 'rodeur', spe: 'trappeur', niveau: 15 }, { cadeau_de_depart: 1 }, (s) => { lance(s, 'derobade'); joue(s, 1); return s.zonesSol.filter((z) => z.genre === 'piege' && Math.hypot(z.x, z.z) < 1).length; }), [0, 1]);
    assert.deepEqual(compare({ classe: 'rodeur', spe: 'trappeur', niveau: 15 }, { contagion: 1 }, (s) => {
      const a = sac(s, 0, 12, { pv: 60 }), b = sac(s, 3, 12);
      poseEffet(s, a, 'poison', { parSeconde: 50, duree: 9 }); joue(s, 4, IMMOBILE, fige(s));
      return !!b.effets.poison;
    }), [false, true]);
  });

  test('Mage : le Brasier explose en chaîne, l’Onde part au bout du Saut, les étincelles rebondissent', () => {
    assert.deepEqual(compare({ classe: 'mage', spe: 'braise', niveau: 15 }, { brasier: 1 }, (s) => {
      const a = sac(s, 0, 12, { pv: 20 }), b = sac(s, 2.5, 12);
      poseEffet(s, a, 'brule', { parSeconde: 50, duree: 6 }); joue(s, 2, IMMOBILE, fige(s));
      return b.hp < b.maxHp;
    }), [false, true]);
    assert.deepEqual(compare({ classe: 'mage', spe: 'givre', niveau: 15 }, { grand_hiver: 1 }, (s) => {
      const m = sac(s, 0, 11); lance(s, 'saut_brume'); joue(s, 0.6, IMMOBILE, fige(s));
      return !!m.effets.racine;
    }), [false, true]);
    assert.deepEqual(compare({ classe: 'mage', niveau: 5 }, { etincelle_joueuse: 1 }, (s) => {
      const a = sac(s, 0, 12), b = sac(s, 3, 12); R.selectTarget(s, a.id); joue(s, 4, IMMOBILE, fige(s));
      return b.hp < b.maxHp;
    }), [false, true]);
  });
});

// ───────────────────────── Chaque talent sert à quelque chose ─────────────────────────
// Une petite scène par talent, jouée avec les vraies règles, au rang 0, puis 1, 2, 3 : le nombre mesuré doit s'améliorer à chaque rang.
// Une scène reçoit la partie et renvoie [ce qu'on mesure, dans quel sens c'est mieux]. `min` : l'écart le plus petit qui se sent (5 % par défaut).

const RONDE = [[0, 1.6], [1.3, 1], [-1.3, 1]];                    // trois monstres au contact
const FACE = (s, x = 0, z = 12, o = {}) => { const m = sac(s, x, z, o); if (s.hero.targetId == null) R.selectTarget(s, m.id); return m; };
/** Lance ce sort chaque fois qu'il est prêt, pendant t secondes. */
const enBoucle = (s, id, t, input = IMMOBILE) => { const f = fige(s); return joue(s, t, input, () => { f(); if (R.spellStatus(s, id).usable && !s.hero.queued) R.castSpell(s, id); }); };
const auto = (s, t = 60) => joue(s, t, IMMOBILE, fige(s));
const partDecisifs = (s) => { FACE(s, 0, s.hero.classe === 'soldat' ? 2 : 10); const l = auto(s, 900).filter((e) => e.type === 'hit' && e.source === 'auto'); return l.filter((e) => e.decisif).length / l.length; };
const soins = (ev) => ev.filter((e) => e.type === 'soin').reduce((a, e) => a + e.amount, 0);
const recus = (ev) => ev.filter((e) => e.type === 'hit' && e.target === 'hero').reduce((a, e) => a + e.amount, 0);
const chemin = (s, t, input) => { const x = s.hero.x, z = s.hero.z; joue(s, t, input); return Math.hypot(s.hero.x - x, s.hero.z - z); };
const pieges = (s) => s.zonesSol.filter((z) => z.genre === 'piege');

const SCENES = {
  // ── Soldat
  cuir_tanne: [(s) => s.hero.maxHp, 0.03],
  main_ferme: (s) => { FACE(s, 0, 2); return degats(auto(s), 'auto'); },
  deuxieme_corde: (s) => { FACE(s); FACE(s, 4, 12); lance(s, 'bolas'); joue(s, 1.5, IMMOBILE, fige(s)); return s.mobs.filter((m) => m.effets.ralenti).length; },
  epaule_en_avant: (s) => { const m = FACE(s); lance(s, 'charge'); joue(s, 0.9); return m.effets.etourdi ? 1 : 0; },
  // ── Rempart
  bois_double: (s) => { lance(s, 'bouclier'); return s.hero.shield.max; },
  pied_ferme: (s) => { FACE(s, 0, 1.6, { force: 6 }); s.hero.hp = s.hero.maxHp = 1e6; return -recus(auto(s)); },
  eclats: (s) => { FACE(s, 0, 1.6, { force: 3 }); lance(s, 'bouclier'); return degats(auto(s, 9), 'eclats'); },
  riposte: (s) => { FACE(s, 0, 1.6, { force: 1 }); s.hero.hp = s.hero.maxHp = 1e6; return degats(enBoucle(s, 'bouclier', 60), 'auto'); },
  tourbillon_de_fer: (s) => { for (const [x, z] of RONDE) sac(s, x, z, { force: 6 }); s.hero.hp = s.hero.maxHp = 1e6; lance(s, 'tourbillon'); return -recus(joue(s, 2.9, IMMOBILE, fige(s))); },
  second_souffle: (s) => { FACE(s, 0, 1.6, { force: 1 }); s.hero.hp = s.hero.maxHp * 0.31; return soins(auto(s, 8)); },
  forteresse: (s) => { FACE(s, 0, 1.6, { force: 0.2 }); s.hero.hp = s.hero.maxHp * 0.4; lance(s, 'mur_acier'); auto(s, 8); return s.hero.hp; },
  // ── Lame
  fil_aiguise: partDecisifs,
  plaie_ouverte: (s) => { FACE(s, 0, 2); lance(s, 'entaille'); return degats(auto(s, 14), 'saignement'); },
  entaille_large: (s) => { for (const [x, z] of RONDE) FACE(s, x, z); lance(s, 'entaille'); return degats(auto(s, 10), 'saignement'); },
  sang_chaud: (s) => { FACE(s, 0, 2); return enBoucle(s, 'entaille', 60).filter((e) => e.type === 'hit' && e.source === 'auto').length; },
  elan_rouge: (s) => { const m = FACE(s, 0, 2, { pv: 1 }); s.hero.cds.charge = 9; joue(s, 1, IMMOBILE, fige(s)); assert.equal(m.mode, 'dead'); return chemin(s, 1.5, { avance: 1, cote: 0, tourne: 0 }) + (s.hero.cds.charge === 0 ? 9 : 0); },
  soif_de_fer: (s) => { FACE(s, 0, 2); s.hero.hp = s.hero.maxHp * 0.2; return soins(auto(s, 40)); },
  danse_des_lames: (s) => { for (const [x, z] of RONDE) FACE(s, x, z); lance(s, 'tourbillon'); const ev = auto(s, 12); return degats(ev, 'tourbillon') + degats(ev, 'saignement'); },
  // ── Rôdeur
  oeil_vif: (s) => { let loin = 0; for (let d = 16; d <= 24; d += 0.25) { s.mobs = []; s.hero.targetId = null; s.hero.cds.fleche_plombee = 0; FACE(s, 0, d); if (R.spellStatus(s, 'fleche_plombee').usable) loin = d; } return loin; },
  jambes_legeres: [(s) => chemin(s, 4, { avance: 1, cote: 0, tourne: 0 }), 0.025],
  tir_en_marchant: (s) => { FACE(s); lance(s, 'tir_appuye'); return chemin(s, 1, { avance: 0, cote: 1, tourne: 0 }); },
  plume_au_vent: (s) => { FACE(s); poseEffet(s, s.hero, 'racine', { duree: 9 }); if (!R.castSpell(s, 'derobade').ok) return 0; joue(s, 0.5, IMMOBILE, fige(s)); lance(s, 'tir_appuye'); return degats(joue(s, 0.8, IMMOBILE, fige(s)), 'tir_appuye'); },
  // ── Traqueur
  pointe_lourde: (s) => { FACE(s); return degats(enBoucle(s, 'tir_appuye', 90), 'tir_appuye'); },
  patience: (s) => { FACE(s); return degats(auto(s), 'auto'); },
  fleche_traversante: (s) => { FACE(s, 0, 10); const b = sac(s, 0, 14); lance(s, 'tir_appuye'); return degats(joue(s, 2, IMMOBILE, fige(s)), 'tir_appuye', b.id); },
  au_defaut: partDecisifs,
  proie_marquee: (s) => { FACE(s); const ev = enBoucle(s, 'fleche_plombee', 90); return degats(ev); },
  dernier_souffle: (s) => { const m = FACE(s); m.hp = m.maxHp * 0.3; return degats(auto(s, 90), 'auto'); },
  fleche_suivante: (s) => { FACE(s, 0, 12, { pv: 5 }); s.hero.swingCd = 9; lance(s, 'tir_appuye'); joue(s, 1.7); return -s.hero.cds.tir_appuye; },
  // ── Trappeur
  machoires: (s) => { const m = sac(s, 0, 0.5); lance(s, 'piege'); return degats(joue(s, 1.2, IMMOBILE, fige(s)), 'piege', m.id); },
  fioles: (s) => { FACE(s); lance(s, 'fleche_plombee'); return degats(auto(s, 14), 'poison'); },
  deux_pieges: (s) => { let n = 0; for (let k = 0; k < 3; k++) { s.hero.z += 6; if (R.castSpell(s, 'piege').ok) n++; joue(s, 9.2); } return n + 9 * (pieges(s).length - 1); },
  venin_lent: (s) => { const m = sac(s, 0, 0.5); lance(s, 'piege'); joue(s, 5, IMMOBILE, fige(s)); assert.ok(m.effets.poison && !m.effets.racine); return -vitesseDe(m); },
  cadeau_de_depart: (s) => { lance(s, 'derobade'); joue(s, 0.8); return pieges(s).length; },
  pluie_epaisse: (s) => { FACE(s); lance(s, 'pluie_fleches'); return degats(joue(s, 8, IMMOBILE, fige(s)), 'pluie_fleches'); },
  contagion: (s) => { const a = FACE(s, 0, 12, { pv: 60 }), b = sac(s, 3, 12); poseEffet(s, a, 'poison', { parSeconde: 50, duree: 9 }); s.hero.swingCd = 99; return degats(joue(s, 9, IMMOBILE, fige(s)), 'poison', b.id); },
  // ── Mage
  esprit_clair: [(s) => { FACE(s); return degats(enBoucle(s, 'boule_braise', 120), 'boule_braise'); }, 0.03],
  voile_epais: (s) => { lance(s, 'voile'); return s.hero.shield.max; },
  etincelle_joueuse: (s) => { FACE(s); const b = sac(s, 3, 12); return degats(auto(s, 30), 'auto', b.id); },
  pas_de_brume: (s) => { const m = sac(s, 0, 1.5); lance(s, 'saut_brume'); joue(s, 1.5, IMMOBILE, fige(s)); return -vitesseDe(m); },
  // ── Braise
  braises_vives: (s) => { FACE(s); lance(s, 'boule_braise'); return degats(auto(s, 9), 'brulure'); },
  mots_presses: (s) => { FACE(s); lance(s, 'boule_braise'); let t = 0; while (!joue(s, DT, IMMOBILE, fige(s)).some((e) => e.type === 'tir' && e.genre === 'boule_braise')) t += DT; return -t; },
  cendres_volantes: (s) => { FACE(s); const b = sac(s, 2, 12); lance(s, 'boule_braise'); return degats(joue(s, 9, IMMOBILE, fige(s)), null, b.id); },
  coeur_de_forge: partDecisifs,
  flammeche: (s) => { FACE(s); return enBoucle(s, 'boule_braise', 60).filter((e) => e.type === 'tir' && e.genre === 'boule_braise').length; },
  sol_brulant: (s) => { FACE(s); lance(s, 'colonne_feu'); return degats(auto(s, 9), 'flammes'); },
  brasier: (s) => { const a = FACE(s, 0, 12, { pv: 20 }), b = sac(s, 2.5, 12); poseEffet(s, a, 'brule', { parSeconde: 50, duree: 6 }); s.hero.swingCd = 99; return degats(joue(s, 3, IMMOBILE, fige(s)), null, b.id); },
  // ── Givre
  froid_mordant: (s) => { FACE(s); return degats(enBoucle(s, 'eclat_givre', 90), 'eclat_givre'); },
  gel_tenace: (s) => { const m = sac(s, 0, 3); lance(s, 'onde_froide'); let t = 0; joue(s, 6, IMMOBILE, () => { m.x = 0; m.z = 3; if (m.effets.racine) t += DT; }); return t; },
  eclats_de_givre: (s) => { FACE(s); sac(s, 3, 12); sac(s, -3, 13); lance(s, 'eclat_givre'); joue(s, 1.5, IMMOBILE, fige(s)); return s.mobs.filter((m) => m.effets.ralenti).length; },
  cuirasse_de_glace: (s) => { const m = FACE(s, 0, 1.6, { force: 1 }); let v = 0; joue(s, 20, IMMOBILE, () => { m.x = 0; m.z = 1.6; v += vitesseDe(m); }); return -v; },
  briser: (s) => { const m = FACE(s); poseEffet(s, m, 'racine', { duree: 9 }); lance(s, 'boule_braise'); return degats(joue(s, 2.2, IMMOBILE, fige(s)), 'boule_braise'); },
  main_froide: (s) => { FACE(s); return enBoucle(s, 'eclat_givre', 90).filter((e) => e.type === 'sort').length; },
  grand_hiver: (s) => { const m = sac(s, 0, 11); lance(s, 'saut_brume'); return degats(joue(s, 0.8, IMMOBILE, fige(s)), 'onde_froide', m.id); },
};

describe('chacun des 54 talents se sent en jeu', () => {
  for (const t of Object.values(TALENTS)) test(`${t.nom} (${t.id})`, () => {
    assert.ok(SCENES[t.id], 'il manque une scène pour ce talent');
    const [scene, min] = [SCENES[t.id]].flat(), spe = t.spe || CLASSES[t.classe].specialisations[0];
    const l = Array.from({ length: t.rangs + 1 }, (_, rang) => scene(pre({ classe: t.classe, spe, niveau: 15, talents: rang ? { [t.id]: rang } : {} })));
    for (let r = 1; r < l.length; r++) {
      assert.ok(Number.isFinite(l[r]) && l[r] > l[r - 1] && l[r] - l[r - 1] >= Math.abs(l[r - 1]) * (min ?? 0.05), `rang ${r} : ${l.map((v) => Math.round(v * 100) / 100).join(' → ')}`);
    }
  });
});

describe('l’équilibre, joué par un joueur moyen un peu maladroit', () => {
  const NIVEAUX = [1, 3, 6, 8, 10, 13], moy = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
  const bilan = (n, essais) => Object.fromEntries(Object.values(SPECIALISATIONS).map((q) => [q.id, NIVEAUX.flatMap((niveau) => normaux(niveau).map((espece) => mesure({ classe: q.classe, spe: q.id, niveau, espece, n, joueur: MALADROIT }, essais)))]));
  test('à un contre un, il gagne ; et aucune spécialisation ne traîne', () => {
    const b = bilan(1, 2);
    for (const spe in b) assert.ok(moy(b[spe], (x) => x.gagne) > 0.97, `${spe} : ${Math.round(moy(b[spe], (x) => x.gagne) * 100)} % de duels gagnés`);
    const t = Object.keys(b).map((spe) => moy(b[spe], (x) => x.t));
    assert.ok(Math.max(...t) < Math.min(...t) * 1.35, `secondes par duel : ${t.map((x) => x.toFixed(1)).join(', ')}`);
  });
  test('contre trois, il faut faire attention : on s’en sort le plus souvent, jamais indemne', () => {
    const b = bilan(3, 1);
    for (const spe in b) {
      const g = moy(b[spe], (x) => x.gagne), v = moy(b[spe], (x) => x.vie);
      assert.ok(g >= 0.65 && v < 0.9, `${spe} : ${Math.round(g * 100)} % de victoires, ${Math.round(v * 100)} % de vie`);
    }
  });
});

describe('chaque signature vaut sa place', () => {
  /** Une minute de combat contre `n` monstres increvables, avec ou sans la signature : [dégâts infligés, dégâts reçus]. */
  const minute = (spe, avec, n) => {
    const s = pre({ classe: SPECIALISATIONS[spe].classe, spe, niveau: 12 }), sig = SPECIALISATIONS[spe].signature, contact = s.hero.classe === 'soldat';
    for (let i = 0; i < n; i++) contact ? FACE(s, ...RONDE[i], { force: 3 }) : FACE(s, (i - (n - 1) / 2) * 1.5, 11);
    s.hero.hp = s.hero.maxHp = 1e6;
    const f = fige(s), sorts = [...(avec ? [sig] : []), ...{ soldat: ['entaille', 'tourbillon'], rodeur: ['tir_appuye', 'pluie_fleches'], mage: ['boule_braise', 'eclat_givre'] }[s.hero.classe]];
    let attente = 0;
    const ev = joue(s, 60, IMMOBILE, () => { f(); if ((attente -= DT) <= 0) for (const id of sorts) if (R.spellStatus(s, id).usable) { R.castSpell(s, id); attente = 0.7; break; } });
    return [degats(ev), recus(ev)];
  };
  for (const [spe, n, mieux, quoi] of [['lame', 1, 0.12, 'dégâts'], ['traqueur', 1, 0.08, 'dégâts'], ['trappeur', 3, 0.08, 'dégâts'], ['braise', 2, 0.12, 'dégâts'], ['givre', 1, 0.08, 'dégâts']]) {
    test(`${SORTS[SPECIALISATIONS[spe].signature].nom} : plus de ${quoi}`, () => {
      const [a] = minute(spe, false, n), [b] = minute(spe, true, n);
      assert.ok(b > a * (1 + mieux), `${a} → ${b} (+${Math.round((b / a - 1) * 100)} %)`);
    });
  }
  test('Mur d’acier : un coup sur dix en moins sur une minute, et des coups rendus', () => {
    const [d0, r0] = minute('rempart', false, 3), [d1, r1] = minute('rempart', true, 3);
    assert.ok(r1 < r0 * 0.93 && d1 > d0, `reçus ${r0} → ${r1}, infligés ${d0} → ${d1}`);
  });
  test('la Nasse et le Tombeau retiennent vraiment : la cible ne bouge plus', () => {
    for (const [classe, spe, id, t] of [['rodeur', 'trappeur', 'nasse', 2.5], ['mage', 'givre', 'tombeau_glace', 3.5]]) {
      const s = pre({ classe, spe, niveau: 10 }), m = FACE(s);
      s.hero.swingCd = 99;
      lance(s, id); joue(s, 1);
      const z = m.z; joue(s, t - 1);
      assert.ok(Math.hypot(m.x, m.z - z) < 0.6, `${id} : il a bougé`);
    }
  });
});

test('le détail d’un sort donne des chiffres à la hauteur du personnage', () => {
  const petit = pre({ classe: 'mage' }), grand = pre({ classe: 'mage', niveau: 10, spe: 'givre' });
  for (const s of [petit, grand]) for (const id of s.hero.sorts) {
    const l = R.detailsSort(s, id);
    assert.ok(l.length >= 1 && l.every((o) => o.nom && o.valeur !== undefined && !/undefined|NaN/.test(String(o.valeur))), id);
  }
  assert.notDeepEqual(R.detailsSort(petit, 'boule_braise'), R.detailsSort(grand, 'boule_braise'));
});
