// Les quêtes : chaque quête se prend, avance, se rend ; les textes tiennent debout. « node --test tests/quetes.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES } from '../src/core/zones.js';
import { BESTIAIRE, COULEURS, EMPLACEMENTS, ENSEMBLES, GRADES, OBJETS, RARETES, RECRUES, REMPARTS, XP_NIVEAUX, createGame, existe, peutPorter, promeut, promotionPrete, renomDe, update } from '../src/core/index.js';
import { MONDE, changeZone, dialogue, interagit, surEvenementMonde } from '../src/core/monde.js';
import { hurtMob } from '../src/core/mobs.js';
import * as Q from '../src/core/quetes.js';
import { FIN_CHAPITRE, INTRO, LECTURES, PAGES, PNJS, bavardage, tenueDe } from '../src/core/dialogues.js';
import { fr } from '../src/core/outils.js';
import { valide } from '../src/core/perso.js';
import { reprend, sauvePartie } from '../src/core/sauvegarde.js';
import { desert } from './balance.mjs';

const { QUETES, ORDRE_QUETES } = Q;
const toutes = Object.values(QUETES), contrats = toutes.filter((q) => q.contrat), annexes = ORDRE_QUETES.filter((id) => !QUETES[id].histoire);
const zoneDuPnj = (p) => Object.keys(ZONES).find((z) => ZONES[z].tableau.id === p || ZONES[z].pnj.some((o) => o.id === p));
/** La zone où se fait un but, et toutes celles où passe une quête. */
const zoneDuBut = (q, b) => b.zone || (b.pnj ? zoneDuPnj(b.pnj) : q.zone);
const zonesDe = (q) => [...new Set([zoneDuPnj(q.donneur), q.zone, ...q.buts.map((b) => zoneDuBut(q, b))])];
/** L'endroit exact d'un but que son repère ne montre qu'à peu près. */
const vraiLieu = (Z, b) => (b.unique ? Z.meutes.find((m) => m.nom === b.unique) : b.objet ? Z.objets.find((o) => o.objet === b.objet) : Z.points.find((p) => p.id === b.lieu));
const mort = (b) => ({ type: 'mob_mort', espece: [b.espece].flat()[0], nom: b.unique });
const partie = (o = {}) => desert(createGame({ seed: 7, ...o }));
/** Tout ce qu'il faut avoir rendu avant cette quête. */
const avant = (id) => [...new Set(QUETES[id].requiert.flatMap((k) => [...avant(k), k]))];
/** Toutes les chaînes d'un objet, avec leur chemin. */
const chaines = (o, ou = '') => (typeof o === 'string' ? [[ou, o]] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => chaines(v, `${ou}.${k}`)) : []);

/** Fait tout ce qu'une quête demande, par les mêmes portes que le jeu. */
function accomplit(s, id) {
  const q = QUETES[id], e = s.quetes.encours[id];
  q.buts.forEach((b, i) => {
    const n = b.n || 1;
    const zone = zoneDuBut(q, b);
    if (s.zone !== zone) changeZone(s, zone);
    for (let k = 0; k < 400 && e.compte[i] < n; k++) {
      if (b.type === 'tuer' || b.type === 'butin') surEvenementMonde(s, mort(b));
      else if (b.type === 'atteindre') { const l = ZONES[zone].lieux.find((o) => o.id === b.lieu); s.hero.x = l.x; s.hero.z = l.z + l.r - 1; for (let t = 0; t < 30; t++) update(s, {}, 1 / 60); } else if (b.type === 'parler') { const d = dialogue(s, b.pnj); assert.equal(d.ecoute, id); assert.ok(d.repliques.length); } else {
        s.monde.change = true; update(s, {}, 1 / 60);
        const Z = ZONES[s.zone], vus = e.vus || [];
        const v = b.type === 'ramasser' ? s.objetsSol.find((o) => o.objet === b.objet) : b.lieu === 'veilleuse' ? Z.veilleuse : Z.points.find((p) => (b.lieux || [b.lieu]).includes(p.id) && !vus.includes(p.id));
        s.hero.x = v.x; s.hero.z = v.z;
        const r = interagit(s);
        assert.ok(r.ok, `${id} : ${b.type} ${b.objet || b.lieu || b.lieux} refuse`);
      }
    }
    assert.equal(e.compte[i], n, `${id} : but ${i + 1} (${b.type}) bloqué`);
  });
}

describe('le catalogue', () => {
  test('24 quêtes d’histoire dont cinq qui bâtissent le camp, une trentaine d’à-côtés, et cinq contrats par tableau', () => {
    assert.equal(ORDRE_QUETES.length - annexes.length, 24);
    assert.deepEqual(toutes.filter((q) => q.camp).map((q) => [q.id, q.zone, !!q.histoire]), ['g1', 'g2', 'g3', 'g4', 'g5'].map((id) => [id, 'foret', true]));
    assert.ok(annexes.length >= 28 && annexes.length <= 36, `${annexes.length}`);
    for (const z in ZONES) { assert.ok(ORDRE_QUETES.filter((id) => QUETES[id].zone === z).length >= 14, z); assert.equal(contrats.filter((q) => q.zone === z).length, 5); }
  });

  test('l’histoire se suit sans les à-côtés, et chaque quête vient après celles qu’elle demande', () => {
    for (const id of ORDRE_QUETES) for (const k of QUETES[id].requiert) {
      assert.ok(ORDRE_QUETES.indexOf(k) < ORDRE_QUETES.indexOf(id), `${id} avant ${k}`);
      if (QUETES[id].histoire) assert.ok(QUETES[k].histoire, `${id} oblige à faire ${k}`);
    }
    // au début, une seule chose à la fois ; et l'histoire seule suffit pour le grade qu'il faut avant de partir
    assert.deepEqual(avant('f5'), ['f1', 'f2', 'f3', 'g1', 'f4', 'g2', 'g3', 'g4']);
    assert.deepEqual(avant('m1'), [...avant('f5'), 'f5', 'g5', 'f8', 'f9']);
    assert.equal(QUETES.m1.si, 'grade:5');
    assert.ok(avant('m1').reduce((n, id) => n + renomDe(id), 0) >= GRADES[5].renom);
  });

  /** Les conditions d'une donnée, une par une (voir conditions.js) : chacune parle-t-elle de quelque chose qui existe ? */
  const atomes = (c) => (c == null ? [] : Array.isArray(c) ? c.flatMap(atomes) : typeof c === 'object' ? c.un.flatMap(atomes) : [c.replace(/^!/, '')]);
  function sens(c) {
    if (c === 'contrat') return true;
    if (/^\w+\+?$/.test(c)) return !!QUETES[c.replace('+', '')];
    const [, a, signe, b] = /^(\w+)([:@])(\w+)$/.exec(c) || [];
    if (signe === '@') return !!QUETES[a]?.buts.some((k) => k.lieux?.includes(b));
    return a === 'grade' ? +b >= 1 && !!GRADES[+b] : a === 'mur' ? REMPARTS.some((m) => m.id === b) : a === 'veilleuse' ? !!ZONES[b] : a === 'poste' ? RECRUES.includes(b) : !!QUETES[a]?.buts[+b];
  }
  test('chaque condition des données parle de quelque chose qui existe', () => {
    const l = [];
    for (const z of Object.values(ZONES)) {
      l.push([`${z.id}.tableau`, z.tableau.si], [`${z.id}.toutOuvert`, z.toutOuvert]);
      for (const quoi of ['pnj', 'meutes', 'evolutions', 'territoires']) for (const [k, o] of (z[quoi] || []).entries()) for (const c of ['si', 'des', 'jusqua', 'revient']) l.push([`${z.id}.${quoi}.${o.id || k}.${c}`, o[c]]);
    }
    for (const q of toutes) l.push([q.id, q.si]);
    const voit = (o, ou) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k === 'si' || k === 'apres') l.push([`${ou}.${k}`, v]); else voit(v, `${ou}.${k}`); };
    for (const q of toutes) { voit(q.textes, q.id); voit(q.buts, q.id); }
    for (const k in PNJS) voit(PNJS[k].bavarde, k);
    let n = 0;
    for (const [ou, c] of l) for (const a of atomes(c)) { assert.ok(sens(a), `${ou} : « ${a} »`); n++; }
    assert.ok(n > 150, `${n}`);
    assert.deepEqual(['f99', 'g1:7', 'g1@mur_1', 'grade:9', 'mur:paille', 'poste:brune', 'veilleuse:lune'].filter(sens), [], 'et l’essai sait dire non');
  });

  test('des suites, et des quêtes qui passent d’une zone à l’autre', () => {
    const suivies = annexes.filter((id) => QUETES[id].requiert.some((k) => annexes.includes(k)));
    assert.ok(suivies.length >= 8, `${suivies.length} suites`);
    assert.ok(annexes.filter((id) => zonesDe(QUETES[id]).length > 1).length >= 6);
    // le journal dit où rendre une quête d'après sa zone : c'est donc celle de la personne à qui on la rapporte
    for (const q of toutes) assert.equal(zoneDuPnj(q.rend), q.zone, q.id);
  });

  test('un repère qui ne montre qu’un grand rond : l’endroit exact est bien dedans', () => {
    let n = 0;
    for (const q of toutes) for (const b of q.buts) if (b.indice) {
      const p = vraiLieu(ZONES[zoneDuBut(q, b)], b), d = Math.hypot(p.x - b.indice.x, p.z - b.indice.z);
      assert.ok(d < b.indice.r - 1.5, `${q.id} : à ${d.toFixed(1)} m du centre`);
      assert.ok(d > 3 && b.indice.r <= 16 && b.indice.nom, `${q.id} : le rond montre l’endroit, ou n’aide pas`);
      n++;
    }
    assert.ok(n >= 6, `${n}`);
  });

  test('ce qu’elles citent existe : personnages, espèces, objets, lieux, emplacements', () => {
    for (const q of toutes) {
      const zones = zonesDe(q);
      for (const p of [q.donneur, q.rend, ...q.buts.map((b) => b.pnj).filter(Boolean)]) assert.ok(PNJS[p], `${q.id} : ${p}`);
      for (const r of q.requiert) assert.ok(QUETES[r]);
      assert.ok(q.titre && q.textes.propose.length && q.textes.encours && q.textes.rendu.length, q.id);
      // le niveau conseillé est celui d'une des zones où elle passe
      assert.ok(zones.some((z) => q.niveau >= ZONES[z].niveaux[0] && q.niveau <= ZONES[z].niveaux[1]), q.id);
      for (const b of q.buts) {
        const Z = ZONES[zoneDuBut(q, b)];
        assert.ok(b.texte, `${q.id} : un but sans texte`);
        for (const e of [b.espece || []].flat()) { assert.ok(BESTIAIRE[e], e); assert.ok(Z.meutes.some((m) => m.espece === e), `${q.id} : pas de ${e} dans ${Z.id}`); }
        if (b.unique) assert.ok(Z.meutes.some((m) => m.nom === b.unique && m.espece === b.espece && m.n === 1), `${q.id} : ${b.unique}`);
        if (b.type === 'atteindre') { assert.ok(Z.lieux.some((l) => l.id === b.lieu), `${q.id} : ${b.lieu}`); continue; }
        if (b.objet) assert.ok(Q.OBJETS_QUETE[b.objet], b.objet);
        if (b.type === 'ramasser') assert.ok(Z.objets.filter((o) => (b.objet === 'page' ? o.objet.startsWith('page_') : o.objet === b.objet)).length >= b.n, `${q.id} : pas assez de ${b.objet}`);
        for (const l of [b.lieux || b.lieu || []].flat()) assert.ok(l === 'veilleuse' || Z.points.some((p) => p.id === l), `${q.id} : ${l}`);
      }
      for (const e of q.recompense?.choix || []) assert.ok(EMPLACEMENTS.includes(e), e);
      if (q.recompense) assert.ok(RARETES[q.recompense.rarete]);
    }
  });

  test('des buts variés : jamais trois chasses de suite, jamais plus de douze', () => {
    let suite = 0;
    for (const id of ORDRE_QUETES) {
      const q = QUETES[id];
      suite = q.buts.every((b) => b.type === 'tuer') && q.buts.some((b) => b.n > 1) ? suite + 1 : 0;
      assert.ok(suite < 3, `trois chasses de suite, jusqu’à ${id}`);
      for (const b of q.buts) assert.ok((b.n || 1) <= 12, id);
    }
    for (const z in ZONES) assert.ok(new Set(ORDRE_QUETES.filter((id) => QUETES[id].zone === z).flatMap((id) => QUETES[id].buts.map((b) => b.type))).size >= 4, z);
  });

  test('les quêtes donnent plus de la moitié de l’expérience du voyage, sans la donner toute', () => {
    const part = ORDRE_QUETES.reduce((a, id) => a + QUETES[id].xp, 0) / XP_NIVEAUX.reduce((a, b) => a + b, 0);
    assert.ok(part > 0.5 && part < 0.78, `${Math.round(part * 100)} %`);         // les cinq quêtes du camp remplacent des combats
  });
});

describe('les textes', () => {
  const tout = [...toutes.map((q) => [q.id, { titre: q.titre, textes: q.textes, buts: q.buts.map((b) => ({ texte: b.texte, repliques: b.repliques })) }]), ...Object.entries(PNJS).map(([k, p]) => [k, { nom: p.nom, role: p.role, enRoute: p.enRoute, bavarde: p.bavarde }]),
    ...Object.values(ZONES).map((z) => [z.id, { evolutions: (z.evolutions || []).map((e) => fr(e.texte || '')), territoires: (z.territoires || []).map((t) => [t.nom, fr(t.texte || ''), fr(t.refus || '')]), noms: [...(z.relais || []), ...z.points, ...z.lieux].map((p) => [p.nom, p.action || '']) }]),
    ['grades', GRADES.map(({ nom, charge, avantage, dit }) => [nom, charge, avantage, dit])], ['camp', [...REMPARTS.map((o) => [o.nom, o.dit]), COULEURS.map((o) => o.nom)]], ['pages', PAGES], ['lectures', LECTURES], ['intro', INTRO], ['fin', FIN_CHAPITRE]];

  test('typographie : apostrophes courbes, espaces insécables, rien d’oublié', () => {
    for (const [id, o] of tout) for (const [ou, t] of chaines(o)) {
      if (/\.(si|apres|zone|id)(\.|$)/.test(ou)) continue;
      assert.ok(!/'/.test(t), `${id}${ou} : apostrophe droite dans « ${t} »`);
      assert.ok(!/[^\s\u00a0\u202f][!?;:]/.test(t.replace(/[?!…][?!]/g, '')), `${id}${ou} : il manque une espace dans « ${t} »`);
      assert.ok(!/ [!?;:]/.test(t), `${id}${ou} : espace sécable dans « ${t} »`);
      assert.ok(!/undefined|\[object|TODO/.test(t), t);
      assert.ok(!/\{(?!(nom|grade)\})/.test(t), `${id}${ou} : accolade perdue`);
      assert.ok(t.length < 330, `${id}${ou} : trop long pour un téléphone (${t.length})`);
    }
  });

  test('la fin du chapitre tient sur un téléphone couché, et répond au début', () => {
    const lignes = FIN_CHAPITRE.texte.reduce((n, t) => n + Math.ceil(t.length / 76), 0);          // 76 lettres par ligne, à peu près ; au-delà de cinq lignes, « Continuer » sort de l'écran
    assert.ok(FIN_CHAPITRE.texte.length <= 3 && lignes <= 5, `${FIN_CHAPITRE.texte.length} paragraphes, ${lignes} lignes`);
    for (const l of [INTRO, FIN_CHAPITRE.texte]) assert.ok(l.some((t) => t.includes('une arme, une gamelle, et la dernière tente')));
  });
  test('un but dans une autre région dit qui ou quoi trouver ; la région, l’écran l’ajoute', () => {
    const NOMS = ['Chênebrume', 'Tristelande', 'Givrelune'];
    for (const n of NOMS) assert.ok(Object.values(ZONES).some((z) => z.nom.includes(n)));
    let loin = 0;
    for (const q of toutes) for (const b of q.buts) if (zoneDuBut(q, b) !== zoneDuPnj(q.donneur)) { loin++; for (const n of NOMS) assert.ok(!b.texte.includes(n), `${q.id} : « ${b.texte} »`); }
    assert.ok(loin >= 8, `${loin} buts`);
  });
  test('ce que chacun dit suit l’histoire : le piège oublié, le relais gardé, l’Émissaire reconnu', () => {
    const dit = (faites, id, o = {}) => { const s = partie({ quetes: { faites, encours: o.encours || {} }, camp: { grade: 5, relais: o.relais || {} } }); return [...new Set([0, 1, 2, 3, 4, 5].map((t) => bavardage(s, id, t)))].join(' / '); };
    const HISTOIRE = ORDRE_QUETES.filter((id) => QUETES[id].histoire), jusqua = (id) => HISTOIRE.slice(0, HISTOIRE.indexOf(id) + 1);
    // au camp depuis cinq minutes, on ne parle plus du cerf ni de la cage
    assert.match(dit(avant('g1'), 'colin', { encours: { g1: { compte: [1, 0, 0, 0] } } }), /cerf/);
    assert.doesNotMatch(dit(avant('g1'), 'colin', { encours: { g1: { compte: [1, 1, 2, 0] } } }), /cerf|coincé/);
    assert.match(dit(avant('g2'), 'mahaut', { encours: { g2: { compte: [1, 1, 0] } } }), /cage/);
    assert.doesNotMatch(dit(avant('g2'), 'mahaut', { encours: { g2: { compte: [1, 1, 1] } } }), /cage|clé/);
    // une recrue à son relais parle de son relais, du premier jour à la fin
    for (const id of ['odon', 'ysolde', 'petit_luc']) for (const f of [jusqua('g3'), jusqua('f9'), jusqua('m9'), HISTOIRE]) assert.notEqual(dit(f, id, { relais: { relais_sud: id } }), dit(f, id), `${id} après ${f.at(-1)}`);
    // au camp, chacun a du neuf après chaque Veilleuse
    for (const id of ['tancrede', 'brune', 'perrine', 'colin', 'mahaut', 'odon', 'ysolde', 'petit_luc', 'berthe', 'anselme']) { const l = ['f9', 'm9', 'c9'].map((q) => dit(jusqua(q), id)); assert.equal(new Set(l).size, 3, id); }
    // et là-bas aussi, au milieu de l'histoire
    for (const [id, qs] of Object.entries({ isaure: ['m1', 'm2', 'm5', 'm9', 'c9'], hermance: ['m2', 'm3', 'm5', 'm9', 'c9'], firmin: ['m5', 'm8', 'm9'], basile: ['m9', 'c9'], nanon: ['m9', 'c9'], barnabe: ['c1', 'c3', 'c6', 'c9'], eloi: ['c1', 'c3', 'c6', 'c9'], lise: ['c1', 'c6', 'c7', 'c9'] })) assert.equal(new Set(qs.map((q) => dit(jusqua(q), id))).size, qs.length, id);
    // personne n'annonce la fin avant qu'on la raconte ; Cerise n'est pas là tant qu'elle boude
    assert.doesNotMatch(dit(HISTOIRE, 'brune'), /Aubin est vivant/); assert.match(dit([...HISTOIRE, 'c19'], 'brune'), /Aubin est vivant/);
    for (const f of [jusqua('c3'), jusqua('c6'), HISTOIRE]) assert.doesNotMatch(dit(f, 'barnabe'), /Cerise/);
    // on parle au nom du Guet : chacun, là-bas, le remarque la première fois
    for (const [t, qui] of [[QUETES.m1.buts[0].repliques, 'Isaure'], [QUETES.m3.textes.rendu, 'Hermance'], [Q.textesDe({ quetes: { faites: [] } }, 'c3', 'propose'), 'Éloi'], [Q.textesDe({ quetes: { faites: [] } }, 'c4', 'propose'), 'Éloi'], [QUETES.c9.buts[0].repliques, 'Aubin']]) assert.match(t[0], /Guet|Émissaire|Brune/, qui);
    // Éloi ne se présente qu'une fois
    assert.doesNotMatch(Q.textesDe({ quetes: { faites: ['c3'] } }, 'c4', 'propose')[0], /Garde Éloi/); assert.doesNotMatch(Q.textesDe({ quetes: { faites: ['c4'] } }, 'c3', 'propose')[0], /Garde Éloi/);
    // Brune ne monte pas sur les épaules de quelqu'un qui garde un relais
    const rempart = (relais) => Q.textesDe({ quetes: { faites: [] }, camp: { relais } }, 'g5', 'rendu')[0];
    assert.match(rempart({}), /Assise sur les épaules/); assert.match(rempart({ relais_mare: 'petit_luc' }), /revenir de son relais|de son relais/);
  });
  test('la ronde vient quand on la commande, et pas tout de suite après le même tour', () => {
    assert.ok(ORDRE_QUETES.indexOf('f14') > ORDRE_QUETES.indexOf('f5') && QUETES.f14.requiert.includes('f5'));
  });
  test('une réplique tient dans son papier, sur un téléphone étroit : six lignes au plus', () => {
    const lignes = (t) => { let n = 1, l = 0; for (const mot of t.split(' ')) { if (l && l + 1 + mot.length > 36) { n++; l = 0; } l += mot.length + (l ? 1 : 0); } return n; };
    const voit = (o, ou) => { if (typeof o === 'string') { if (/[ ]/.test(o)) assert.ok(lignes(o) <= 6, `${ou} : ${lignes(o)} lignes, « ${o} »`); } else if (o && typeof o === 'object') for (const k in o) voit(o[k], `${ou}.${k}`); };
    for (const q of toutes) { voit(q.textes, q.id); for (const b of q.buts) voit(b.repliques, q.id); }
    for (const id in PNJS) voit(PNJS[id].bavarde.map((g) => g.t), id);
  });
  test('chacun a un visage que le créateur de personnages permet', () => {
    for (const [id, p] of Object.entries(PNJS)) if (p.perso) { const v = valide(p.perso); for (const k in p.perso) assert.equal(v[k], p.perso[k], `${id} : ${k}`); }
  });
  test('chacun a une tenue qui existe, et quelque chose à dire à chaque moment de l’histoire', () => {
    const s = partie({ perso: { nom: 'Anouk' } });
    for (const [id, p] of Object.entries(PNJS)) {
      if (!p.tableau) { const t = tenueDe(id); for (const e in t) if (t[e]) assert.ok(OBJETS[t[e].base] && OBJETS[t[e].base].emplacement === e, `${id} : ${e}`); if (p.ensemble) assert.ok(ENSEMBLES[p.ensemble], p.ensemble); }
      for (let n = 0; n <= ORDRE_QUETES.length; n += 3) for (const [relais, rempart] of [[{}, 'chene'], [{ relais_sud: id }, 'pierre']]) {
        s.quetes.faites = ORDRE_QUETES.slice(0, n);
        Object.assign(s.camp, { relais, rempart, grade: n % 6 });
        for (let tour = 0; tour < 6; tour++) { const t = bavardage(s, id, tour); assert.ok(typeof t === 'string' && t.length > 3 && !/[{}]/.test(t), `${id} : ${t}`); }
      }
    }
    s.quetes.faites = ['f1'];
    assert.match(Q.textesDe(s, 'f6', 'propose')[0], /Anouk/);
  });

  test('chaque lieu à toucher, chaque Veilleuse et chaque page a son texte ; là où l’on bâtit, quelque chose se dresse', () => {
    for (const z of Object.values(ZONES)) {
      const batis = (z.evolutions || []).filter((e) => e.props?.length).map((e) => e.si);
      for (const p of z.points) assert.ok(Q.lecture(p.id).length > 10 || toutes.some((q) => batis.includes(`${q.id}@${p.id}`)), p.id);
      assert.ok(Q.lecture(`veilleuse_${z.id}`).length > 20);
      for (const o of z.objets) if (o.objet.startsWith('page_')) assert.ok(PAGES[+o.objet.slice(5)]?.texte);
    }
  });
});

describe('jouer les quêtes', () => {
  test('toutes à la suite, par tous leurs buts, jusqu’à la fin du chapitre', () => {
    const s = partie({ niveau: 15, graineButin: 5 }), chapitres = [], grades = [];
    let garde = 0;
    while (s.quetes.faites.length < ORDRE_QUETES.length) {
      assert.ok(++garde < 80, `bloqué : il reste ${ORDRE_QUETES.filter((id) => !s.quetes.faites.includes(id))}`);
      const id = ORDRE_QUETES.find((q) => Q.disponible(s, q));
      assert.ok(id, 'plus rien à prendre avant la fin');
      const donneur = Q.placePnj(s, QUETES[id].donneur);
      assert.ok(donneur, `${id} : ${QUETES[id].donneur} introuvable`);
      assert.equal(Q.marqueur(s, QUETES[id].donneur), 'nouvelle');
      assert.ok(Q.prendQuete(s, id).ok, id);
      assert.equal(Q.prendQuete(s, id).ok, false);
      accomplit(s, id);
      assert.ok(Q.estPrete(s, id));
      const rend = Q.placePnj(s, QUETES[id].rend);
      assert.ok(rend, `${id} : personne à qui la rendre`);
      assert.equal(Q.marqueur(s, QUETES[id].rend), 'prete');
      const c = Q.recompenseDe(s, id);
      if (QUETES[id].recompense?.choix) { assert.equal(c.choix.length, 3, `${id} : trois objets au choix`); for (const o of c.choix) assert.ok(peutPorter('soldat', o)); }
      s.sac.length = 0;
      assert.ok(Q.rendQuete(s, id, c.choix.length - 1).ok, id);
      if (QUETES[id].recompense) assert.equal(s.sac.length, 1, `${id} : récompense`);
      for (const e of update(s, {}, 1 / 60)) if (e.type === 'chapitre') chapitres.push(e.n);
      // un grade l'attend : Brune le dit avant tout le reste, puis le donne
      if (!promotionPrete(s)) continue;
      assert.equal(Q.marqueur(s, 'brune'), 'prete');
      const { promotion: p } = dialogue(s, 'brune');
      assert.ok(p.rang === s.camp.grade + 1 && p.nom === GRADES[p.rang].nom && p.charge && p.avantage && p.dit.length && !/[{}]/.test(p.dit.join()), id);
      assert.ok(promeut(s).ok && !promeut(s).ok);
      grades.push([id, p.rang]);
    }
    assert.deepEqual(grades, [['g1', 1], ['g2', 2], ['g3', 3], ['g4', 4], ['f9', 5]]);
    assert.deepEqual(chapitres, [1]);
    assert.deepEqual(s.veilleuses, ['foret', 'marais', 'cols']);
    assert.equal(s.quetes.pages.length, 9, 'cinq pour l’histoire, quatre pour Lise');
    assert.equal(Q.prochainPas(s), null);
  });

  test('un mage a toujours trois objets au choix, et tous pour lui', () => {
    for (const id of ORDRE_QUETES.filter((q) => QUETES[q].recompense?.choix)) {
      const s = partie({ classe: 'mage', niveau: QUETES[id].niveau, quetes: { faites: ORDRE_QUETES.filter((q) => q !== id) }, camp: { grade: 5 } });
      assert.ok(Q.prendQuete(s, id).ok, id);
      const { choix } = Q.recompenseDe(s, id);
      assert.equal(choix.length, 3, id);
      for (const o of choix) assert.ok(peutPorter('mage', o), `${id} : ${o.base}`);
    }
  });

  test('un repère pour chaque but, dans la bonne zone, ou vers la porte qui y mène', () => {
    let n = 0;
    for (const id of ORDRE_QUETES) for (const zone in ZONES) {
      const s = partie({ niveau: 15, zone, veilleuses: ['foret', 'marais', 'cols'], quetes: { faites: ORDRE_QUETES.slice(0, ORDRE_QUETES.indexOf(id)).filter((q) => q !== id) } });
      assert.ok(Q.prendQuete(s, id).ok, id);
      n++;
      update(s, {}, 0.3);
      const v = Q.suivi(s).find((x) => x.id === id);
      assert.ok(v && Number.isFinite(v.ou.x) && v.ou.nom, id);
      if (!v.ou.ici) assert.ok(ZONES[zone].passages.some((p) => p.x === v.ou.x && p.z === v.ou.z), `${id} depuis ${zone}`);
      else assert.ok(s.map.ouvert(v.ou.x, v.ou.z), `${id} : le repère montre la Blême`);
    }
    assert.equal(n, ORDRE_QUETES.length * 3);
  });

  test('ce qui n’est pas permis est refusé avec une raison', () => {
    const s = partie();
    for (const r of [Q.prendQuete(s, 'c9'), Q.prendQuete(s, 'zz'), Q.rendQuete(s, 'f1', 0)]) { assert.equal(r.ok, false); assert.ok(r.reason); }
    Q.prendQuete(s, 'f1');
    assert.equal(Q.rendQuete(s, 'f1', 0).ok, false);
    assert.ok(Q.abandonneQuete(s, 'f1').ok);
    assert.equal(Q.marqueur(s, 'tancrede'), 'nouvelle', 'abandonnée, elle se reprend');
  });

  test('laissée puis reprise, une quête garde sa récompense : recommencer ne la retire pas au sort', () => {
    for (const id of ['kf1', 'f6']) {
      let s = partie({ niveau: 3, quetes: { faites: avant('g4') } });
      const lot = () => { const { choix, objets } = s.quetes.encours[id]; return JSON.stringify([choix, objets]); };
      assert.ok(Q.prendQuete(s, id).ok); const vu = lot(); assert.ok(vu.length > 20, vu);
      for (let k = 0; k < 6; k++) {
        assert.ok(Q.abandonneQuete(s, id).ok);
        if (k === 3) s = reprend(sauvePartie(s), { graineButin: 99 });              // fermer le jeu n'y change rien non plus
        assert.ok(Q.prendQuete(s, id).ok); assert.equal(lot(), vu, `${id}, ${k + 1} fois`);
      }
      assert.deepEqual(s.quetes.lots, {});
      // on a grandi entre-temps : la récompense suit, elle ne reste pas celle d'un niveau d'avant
      Q.abandonneQuete(s, id); s.hero.niveau = 5; Q.prendQuete(s, id); if (QUETES[id].contrat) assert.notEqual(lot(), vu);
    }
    // une fois rendu, un contrat donne autre chose la fois d'après
    const s = partie({ niveau: 3, quetes: { faites: avant('g4') } }), vus = new Set();
    for (let k = 0; k < 8; k++) { s.quetes.tableau.foret = 0; Q.prendQuete(s, 'kf1'); vus.add(JSON.stringify(s.quetes.encours.kf1.choix || s.quetes.encours.kf1.objets)); accomplit(s, 'kf1'); Q.rendQuete(s, 'kf1', 0); s.sac.length = 0; }
    assert.ok(vus.size >= 6, `${vus.size} récompenses différentes`);
    // un texte abîmé ne casse rien
    for (const lots of [null, 7, { zz: { niveau: 1 } }, { kf1: null }, { kf1: { niveau: 3, objets: ['x', { base: 'rien' }] } }]) assert.deepEqual(partie({ quetes: { faites: ['f1'], lots } }).quetes.lots, {});
  });

  test('le repère dit quel but il montre : celui où il mène, jamais un but fait ni fermé ; aucun quand tout est prêt', () => {
    for (const id of ORDRE_QUETES.filter((q) => QUETES[q].histoire || QUETES[q].buts.length > 1)) {
      const q = QUETES[id], n = q.buts.length;
      for (let masque = 0; masque < 1 << n; masque++) {
        if (q.ordre && (masque & (masque + 1))) continue;                          // dans l'ordre : on n'a pas fait la suite avant le début
        const s = partie({ niveau: 15, zone: q.zone, veilleuses: ['foret', 'marais', 'cols'].filter((z) => z !== q.zone), camp: { grade: 5 }, quetes: { faites: avant(id), encours: { [id]: { compte: q.buts.map((b, i) => (masque >> i & 1 ? b.n || 1 : 0)) } } } });
        const v = Q.suivi(s).find((x) => x.id === id);
        if (v.prete) { assert.equal(v.ou.but, null, id); continue; }
        const b = v.buts[v.ou.but], ouverts = v.buts.filter((o) => !o.fait && !o.ferme);
        assert.ok(b ? ouverts.includes(b) : !v.ou.zone, `${id}, fait ${masque.toString(2)} : ${v.ou.but}`);
        if (b && v.ou.ici && q.buts[v.ou.but].type === 'parler') assert.equal(v.ou.nom, PNJS[q.buts[v.ou.but].pnj].nom);
      }
    }
    // deux buts possibles : c'est le plus près de nous qui est montré, et pas le premier de la liste
    const s = partie({ camp: { grade: 3 }, quetes: { faites: avant('g3'), encours: { g3: { compte: [0, 0, 0] } } } }), vus = new Set();
    for (const [x, z] of [[0, 0], [-20, 58], [-60, 30], [60, 25], [0, -50]]) { s.hero.x = x; s.hero.z = z; s.monde.change = true; update(s, {}, 0.3); vus.add(Q.suivi(s)[0].ou.but); }
    assert.ok(vus.size >= 2, [...vus].join());
  });
  test('en rouvrant une partie, le repère part de là où l’on est, pas du camp', () => {
    const s = partie({ quetes: { faites: avant('f3'), encours: { f3: { compte: [0] } } }, camp: {} });
    s.hero.x = 13.5; s.hero.z = 38;
    const u = reprend(sauvePartie(s)), { x, z } = Q.suivi(u)[0].ou, de = (o) => (a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z);
    assert.ok(Math.hypot(u.hero.x - 13.5, u.hero.z - 38) < 1);
    const l = ZONES.foret.meutes.filter((m) => m.espece === 'renard' && existe(u, 'foret', m)).sort(de(u.hero));
    assert.equal(l.length, 3); assert.deepEqual({ x, z }, { x: l[0].x, z: l[0].z }); assert.notEqual(l.sort(de(ZONES.foret.refuge))[0].x, x, 'l’essai serait sans objet');
  });

  test('le tableau : deux contrats, un rendu laisse la place au suivant, cela ne finit jamais', () => {
    const s = partie({ niveau: 3, quetes: { faites: avant('g4') } }), vus = [];
    for (let k = 0; k < 12; k++) {
      const { proposees } = Q.quetesDuPnj(s, 'tableau_foret');
      assert.equal(proposees.length, 2);
      vus.push(proposees[0]);
      assert.ok(Q.prendQuete(s, proposees[0]).ok);
      accomplit(s, proposees[0]);
      assert.ok(Q.rendQuete(s, proposees[0], 0).ok);
      update(s, {}, 1 / 60);
      s.sac.length = 0;
    }
    assert.equal(new Set(vus).size, 5, 'les cinq contrats passent');
  });

  /** Combien de bêtes, en ce moment, peuvent remplir ce contrat. */
  const gibier = (s, k) => { const { zone, buts: [b] } = QUETES[k]; return ZONES[zone].meutes.reduce((n, m) => n + ([b.espece].flat().includes(m.espece) && !m.nom && existe(s, zone, m) ? m.n : 0), 0); };
  test('le tableau est au Garde : rien pour une recrue ; puis toujours de quoi faire, sans attendre que la même bête revienne', () => {
    for (const id of ['f1', 'f2', 'f3', 'g1']) assert.deepEqual(Q.quetesDuPnj(partie({ quetes: { faites: avant(id) } }), 'tableau_foret').proposees, [], id);
    for (const id of ['f4', 'g2', 'g3', 'g4', 'f5', 'g5', 'f8', 'f9', 'm1']) for (const prise of [false, true]) for (let file = 0; file < 5; file++) {
      const s = partie({ niveau: QUETES[id].niveau, quetes: { faites: avant(id), encours: prise ? { [id]: { compte: [] } } : {}, tableau: { foret: file } } }), { proposees } = Q.quetesDuPnj(s, 'tableau_foret');
      // juste après la palissade, presque tout est sous la Blême : un seul contrat, celui qui se fait dans le sous-bois
      if (id === 'f4' && !prise) assert.deepEqual(proposees, ['kf1'], `file ${file}`); else assert.equal(proposees.length, 2, `avant ${id}, file ${file}`);
      for (const k of proposees) assert.ok(gibier(s, k) >= Math.min(3, QUETES[k].buts[0].n), `avant ${id} : ${k}, ${gibier(s, k)} bête(s)`);
    }
    for (const zone of ['marais', 'cols']) for (const q of contrats) if (q.zone === zone) assert.ok(gibier(partie({ zone, quetes: { faites: ORDRE_QUETES } }), q.id) >= 3, q.id);
  });
  test('Garde, sans rien d’autre d’ouvert : le premier contrat se fait d’une traite, et il ne met pas une bête de plus', () => {
    const s = createGame({ seed: 7, niveau: 2, quetes: { faites: avant('f4') } }), n = (l) => l.map((w) => `${w.espece} ${w.homeX}`).sort(), bois = n(s.mobs);
    assert.ok(Q.prendQuete(s, 'kf1').ok); for (let k = 0; k < 60; k++) update(s, {}, 1 / 60);
    assert.deepEqual(n(s.mobs), bois);
    const t0 = s.time;
    for (let k = 0; k < 2; k++) {
      const { ou } = s.monde.suivi.find((q) => q.id === 'kf1'), w = s.mobs.find((m) => m.mode !== 'dead' && m.homeX === ou.x && m.homeZ === ou.z);
      assert.ok(w, `le repère mène à une bête debout, pas à ${ou.nom}`);
      hurtMob(s, w, 1e7, 'auto'); for (let i = 0; i < 20; i++) update(s, {}, 1 / 60);
    }
    assert.ok(Q.estPrete(s, 'kf1') && s.time - t0 < MONDE.gibier);
  });

  test('le butin de quête : assez souvent pour ne jamais lasser', () => {
    for (const q of toutes) for (const b of q.buts) if (b.type === 'butin') {
      let pire = 0;
      for (let g = 0; g < 12; g++) {
        const faites = q.contrat ? ORDRE_QUETES : ORDRE_QUETES.slice(0, ORDRE_QUETES.indexOf(q.id)), tableau = { [q.zone]: contrats.filter((k) => k.zone === q.zone).indexOf(q) };      // un contrat : en tête de file
        const s = partie({ niveau: 15, graineButin: g, veilleuses: ['foret', 'marais'], quetes: { faites, tableau } });
        assert.ok(Q.prendQuete(s, q.id).ok, q.id);
        const e = s.quetes.encours[q.id], i = q.buts.indexOf(b);
        let n = 0;
        while (e.compte[i] < b.n && n < 200) { surEvenementMonde(s, mort(b)); n++; }
        pire = Math.max(pire, n);
      }
      assert.ok(pire <= b.n * 2 + 6, `${q.id} : jusqu’à ${pire} monstres pour ${b.n} ${b.objet}`);
    }
  });

  test('une bête qui a un nom : elle seule compte, et son nom suffit à la retrouver', () => {
    const s = partie({ niveau: 5, quetes: { faites: ['f1', 'f2', 'f4', 'f5', 'f8'] } });
    Q.prendQuete(s, 'f12');
    surEvenementMonde(s, { type: 'mob_mort', espece: 'loup', nom: 'La Borgne' });
    assert.deepEqual(s.quetes.encours.f12.compte, [0, 0], 'dans l’ordre : les empreintes d’abord');
    accomplit(s, 'f12');
    const t = partie({ niveau: 5, quetes: { faites: ['f1', 'f2', 'f4', 'f5', 'f8'], encours: { f12: { compte: [1, 0] } } } });
    surEvenementMonde(t, { type: 'mob_mort', espece: 'loup' });
    assert.equal(t.quetes.encours.f12.compte[1], 0, 'un loup de passage ne compte pas');
    surEvenementMonde(t, { type: 'mob_mort', espece: 'loup', nom: 'La Borgne' });
    assert.ok(Q.estPrete(t, 'f12'));
    // et une chasse ordinaire n'envoie jamais chez elle
    const u = partie({ niveau: 5, quetes: { faites: ['f1'] }, ouvert: true });
    Q.prendQuete(u, 'f2');
    const b = ZONES.foret.meutes.find((m) => m.nom === 'La Borgne');
    Object.assign(u.hero, { x: b.x, z: b.z + 5 }); update(u, {}, 0.3);
    assert.ok(Math.hypot(Q.suivi(u)[0].ou.x - b.x, Q.suivi(u)[0].ou.z - b.z) > 10);
  });

  test('la bête qui a un nom, déjà vaincue quand on prend sa quête, revient sans attendre', () => {
    const s = createGame({ seed: 7, zone: 'marais', niveau: 10, veilleuses: ['foret'], quetes: { faites: ORDRE_QUETES.slice(0, ORDRE_QUETES.indexOf('m13')) } });
    const w = s.mobs.find((m) => m.nom === 'Le Sonneur');
    Object.assign(w, { mode: 'dead', hp: 0, deadT: 1 });
    Object.assign(s.hero, { x: -4, z: -52 });
    Q.prendQuete(s, 'm13');
    for (let k = 0; k < 90; k++) update(s, {}, 1 / 60);
    assert.notEqual(w.mode, 'dead');
  });

  test('les pages comptent pour la quête de leur zone, et celles qu’on avait déjà aussi', () => {
    const s = partie({ niveau: 6, quetes: { faites: ['f9', 'm1', 'm2'] } });
    Q.prendQuete(s, 'm3');
    Q.trouvePage(s, 1);
    assert.deepEqual(s.quetes.encours.m3.compte, [0], 'une page de la forêt n’avance pas la quête du marais');
    Q.trouvePage(s, 3);
    assert.deepEqual(s.quetes.encours.m3.compte, [1]);
    s.quetes.faites.push('c1', 'c14');
    Q.prendQuete(s, 'c18');
    assert.deepEqual(s.quetes.encours.c18.compte, [1, 0]);
    Q.trouvePage(s, 9); Q.trouvePage(s, 8); Q.trouvePage(s, 2);
    assert.ok(Q.estPrete(s, 'c18'));
  });

  test('les phrases qui changent selon ce qu’on a fait ont toujours leurs deux versions', () => {
    const voit = (o, ou) => {
      if (Array.isArray(o)) o.forEach((x, i) => voit(x, `${ou}.${i}`));
      else if (o && typeof o === 'object') { if ('si' in o) assert.ok(o.t && 'sinon' in o, ou); else for (const k in o) voit(o[k], `${ou}.${k}`); }
    };
    for (const q of toutes) { voit(q.textes, q.id); voit(q.buts, q.id); }
    for (const k in PNJS) voit(PNJS[k].bavarde, k);
    // la même personne, avant et après : jamais de réplique vide à l'écran
    for (const faites of [[], ORDRE_QUETES]) for (const id of ORDRE_QUETES) for (const quand of ['propose', 'encours', 'rendu']) for (const t of Q.textesDe({ quetes: { faites } }, id, quand)) assert.ok(t.length > 5, `${id} ${quand}`);
  });

  test('des quêtes abîmées dans une sauvegarde ne bloquent rien', () => {
    const s = partie({ quetes: { encours: { f2: { compte: [99] }, f5: { compte: [1, 1] }, inconnue: {} }, faites: ['f1', 'f1', 'nimporte'], tableau: { foret: -4, marais: 'a' }, pages: [1, 1, 42], epingles: ['f2', 'zz'] } });
    // f5 est en cours : ce qu'il fallait faire avant, même si ces quêtes n'existaient pas encore, est compté comme fait
    assert.deepEqual([...s.quetes.faites].sort(), avant('f5').filter((id) => id !== 'f2').sort());
    assert.ok(!s.quetes.encours.inconnue && s.quetes.pages.length === 1);
    assert.ok(Q.quetesDuPnj(s, 'tableau_foret').proposees.length === 2);
    update(s, {}, 0.5);
  });
});
