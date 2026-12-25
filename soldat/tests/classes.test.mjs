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
    s.hero.inCombat = true;
    assert.equal(R.rendTalents(s).code, 'en_combat');
    s.hero.inCombat = false;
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

test('le détail d’un sort donne des chiffres à la hauteur du personnage', () => {
  const petit = pre({ classe: 'mage' }), grand = pre({ classe: 'mage', niveau: 10, spe: 'givre' });
  for (const s of [petit, grand]) for (const id of s.hero.sorts) {
    const l = R.detailsSort(s, id);
    assert.ok(l.length >= 1 && l.every((o) => o.nom && o.valeur !== undefined && !/undefined|NaN/.test(String(o.valeur))), id);
  }
  assert.notDeepEqual(R.detailsSort(petit, 'boule_braise'), R.detailsSort(grand, 'boule_braise'));
});
