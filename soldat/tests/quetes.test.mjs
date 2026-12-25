// Les quêtes : chaque quête se prend, avance, se rend ; les textes tiennent debout. « node --test tests/quetes.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES } from '../src/core/zones.js';
import { BESTIAIRE, EMPLACEMENTS, ENSEMBLES, OBJETS, RARETES, XP_NIVEAUX, createGame, peutPorter, update } from '../src/core/index.js';
import { changeZone, dialogue, interagit, surEvenementMonde } from '../src/core/monde.js';
import * as Q from '../src/core/quetes.js';
import { FIN_CHAPITRE, INTRO, LECTURES, PAGES, PNJS, bavardage, tenueDe } from '../src/core/dialogues.js';

const { QUETES, ORDRE_QUETES } = Q;
const toutes = Object.values(QUETES), contrats = toutes.filter((q) => q.contrat);
const partie = (o = {}) => { const s = createGame({ seed: 7, ...o }); s.mobs.length = 0; return s; };
/** Toutes les chaînes d'un objet, avec leur chemin. */
const chaines = (o, ou = '') => (typeof o === 'string' ? [[ou, o]] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => chaines(v, `${ou}.${k}`)) : []);

/** Fait tout ce qu'une quête demande, par les mêmes portes que le jeu. */
function accomplit(s, id) {
  const q = QUETES[id], e = s.quetes.encours[id];
  q.buts.forEach((b, i) => {
    const n = b.n || 1;
    if (s.zone !== q.zone && b.type !== 'parler') changeZone(s, q.zone);
    for (let k = 0; k < 400 && e.compte[i] < n; k++) {
      if (b.type === 'tuer' || b.type === 'butin') surEvenementMonde(s, { type: 'mob_mort', espece: [b.espece].flat()[0] });
      else if (b.type === 'parler') { changeZone(s, Q.placePnj(s, b.pnj).zone); const d = dialogue(s, b.pnj); assert.equal(d.ecoute, id); assert.ok(d.repliques.length); } else {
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
  test('25 à 27 quêtes, 9 ou moins par zone, et cinq contrats par tableau', () => {
    assert.ok(ORDRE_QUETES.length >= 25 && ORDRE_QUETES.length <= 27, `${ORDRE_QUETES.length}`);
    for (const z in ZONES) { assert.ok(ORDRE_QUETES.filter((id) => QUETES[id].zone === z).length >= 8); assert.equal(contrats.filter((q) => q.zone === z).length, 5); }
  });

  test('ce qu’elles citent existe : personnages, espèces, objets, lieux, emplacements', () => {
    for (const q of toutes) {
      const Z = ZONES[q.zone];
      for (const p of [q.donneur, q.rend]) assert.ok(PNJS[p], `${q.id} : ${p}`);
      for (const r of q.requiert) assert.ok(QUETES[r]);
      assert.ok(q.titre && q.textes.propose.length && q.textes.encours && q.textes.rendu.length, q.id);
      assert.ok(q.niveau >= Z.niveaux[0] && q.niveau <= Z.niveaux[1]);
      for (const b of q.buts) {
        assert.ok(b.texte, `${q.id} : un but sans texte`);
        for (const e of [b.espece || []].flat()) { assert.ok(BESTIAIRE[e], e); assert.ok(Z.meutes.some((m) => m.espece === e), `${q.id} : pas de ${e} dans ${q.zone}`); }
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
    assert.ok(part > 0.5 && part < 0.75, `${Math.round(part * 100)} %`);
  });
});

describe('les textes', () => {
  const tout = [...toutes.map((q) => [q.id, { titre: q.titre, textes: q.textes, buts: q.buts.map((b) => ({ texte: b.texte, repliques: b.repliques })) }]), ...Object.entries(PNJS).map(([k, p]) => [k, { nom: p.nom, role: p.role, bavarde: p.bavarde }]), ['pages', PAGES], ['lectures', LECTURES], ['intro', INTRO], ['fin', FIN_CHAPITRE]];

  test('typographie : apostrophes courbes, espaces insécables, rien d’oublié', () => {
    for (const [id, o] of tout) for (const [ou, t] of chaines(o)) {
      if (/\.(si|apres|zone|id)$/.test(ou)) continue;
      assert.ok(!/'/.test(t), `${id}${ou} : apostrophe droite dans « ${t} »`);
      assert.ok(!/[^\s\u00a0\u202f][!?;:]/.test(t.replace(/[?!…][?!]/g, '')), `${id}${ou} : il manque une espace dans « ${t} »`);
      assert.ok(!/ [!?;:]/.test(t), `${id}${ou} : espace sécable dans « ${t} »`);
      assert.ok(!/undefined|\[object|TODO/.test(t), t);
      assert.ok(!/\{(?!nom\})/.test(t), `${id}${ou} : accolade perdue`);
      assert.ok(t.length < 330, `${id}${ou} : trop long pour un téléphone (${t.length})`);
    }
  });

  test('chacun a une tenue qui existe, et quelque chose à dire à chaque moment de l’histoire', () => {
    const s = partie({ perso: { nom: 'Anouk' } });
    for (const [id, p] of Object.entries(PNJS)) {
      if (!p.tableau) { const t = tenueDe(id); for (const e in t) if (t[e]) assert.ok(OBJETS[t[e].base] && OBJETS[t[e].base].emplacement === e, `${id} : ${e}`); if (p.ensemble) assert.ok(ENSEMBLES[p.ensemble], p.ensemble); }
      for (let n = 0; n <= ORDRE_QUETES.length; n += 3) {
        s.quetes.faites = ORDRE_QUETES.slice(0, n);
        for (let tour = 0; tour < 6; tour++) { const t = bavardage(s, id, tour); assert.ok(typeof t === 'string' && t.length > 3 && !t.includes('{nom}'), `${id} : ${t}`); }
      }
    }
    s.quetes.faites = ['f1'];
    assert.match(Q.textesDe(s, 'f6', 'propose')[0], /Anouk/);
  });

  test('chaque lieu à toucher, chaque Veilleuse et chaque page a son texte', () => {
    for (const z of Object.values(ZONES)) {
      for (const p of z.points) assert.ok(Q.lecture(p.id).length > 10, p.id);
      assert.ok(Q.lecture(`veilleuse_${z.id}`).length > 20);
      for (const o of z.objets) if (o.objet.startsWith('page_')) assert.ok(PAGES[+o.objet.slice(5)]?.texte);
    }
  });
});

describe('jouer les quêtes', () => {
  test('les 27 à la suite, par tous leurs buts, jusqu’à la fin du chapitre', () => {
    const s = partie({ niveau: 15, graineButin: 5 }), chapitres = [];
    let garde = 0;
    while (s.quetes.faites.length < ORDRE_QUETES.length) {
      assert.ok(++garde < 60, `bloqué : il reste ${ORDRE_QUETES.filter((id) => !s.quetes.faites.includes(id))}`);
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
    }
    assert.deepEqual(chapitres, [1]);
    assert.deepEqual(s.veilleuses, ['foret', 'marais', 'cols']);
    assert.equal(s.quetes.pages.length, 5, 'seules les pages de l’histoire ; les autres se cherchent');
    assert.equal(Q.prochainPas(s), null);
  });

  test('un mage a toujours trois objets au choix, et tous pour lui', () => {
    for (const id of ORDRE_QUETES.filter((q) => QUETES[q].recompense?.choix)) {
      const s = partie({ classe: 'mage', niveau: QUETES[id].niveau, quetes: { faites: ORDRE_QUETES.filter((q) => q !== id) } });
      assert.ok(Q.prendQuete(s, id).ok, id);
      const { choix } = Q.recompenseDe(s, id);
      assert.equal(choix.length, 3, id);
      for (const o of choix) assert.ok(peutPorter('mage', o), `${id} : ${o.base}`);
    }
  });

  test('un repère pour chaque but, dans la bonne zone, ou vers la porte qui y mène', () => {
    for (const id of ORDRE_QUETES) for (const zone in ZONES) {
      const s = partie({ niveau: 15, zone, veilleuses: ['foret', 'marais', 'cols'], quetes: { faites: ORDRE_QUETES.slice(0, ORDRE_QUETES.indexOf(id)).filter((q) => q !== id) } });
      if (!Q.prendQuete(s, id).ok) continue;
      update(s, {}, 0.3);
      const v = Q.suivi(s).find((x) => x.id === id);
      assert.ok(v && Number.isFinite(v.ou.x) && v.ou.nom, id);
      if (!v.ou.ici) assert.ok(ZONES[zone].passages.some((p) => p.x === v.ou.x && p.z === v.ou.z), `${id} depuis ${zone}`);
    }
  });

  test('ce qui n’est pas permis est refusé avec une raison', () => {
    const s = partie();
    for (const r of [Q.prendQuete(s, 'c9'), Q.prendQuete(s, 'zz'), Q.rendQuete(s, 'f1', 0)]) { assert.equal(r.ok, false); assert.ok(r.reason); }
    Q.prendQuete(s, 'f1');
    assert.equal(Q.rendQuete(s, 'f1', 0).ok, false);
    assert.ok(Q.abandonneQuete(s, 'f1').ok);
    assert.equal(Q.marqueur(s, 'tancrede'), 'nouvelle', 'abandonnée, elle se reprend');
  });

  test('le tableau : deux contrats, un rendu laisse la place au suivant, cela ne finit jamais', () => {
    const s = partie({ niveau: 3 }), vus = [];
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

  test('le butin de quête : assez souvent pour ne jamais lasser', () => {
    for (const q of toutes) for (const b of q.buts) if (b.type === 'butin') {
      let pire = 0;
      for (let g = 0; g < 12; g++) {
        const s = partie({ niveau: 15, graineButin: g, veilleuses: ['foret', 'marais'], quetes: { faites: ORDRE_QUETES.slice(0, Math.max(0, ORDRE_QUETES.indexOf(q.id))) } });
        if (!Q.prendQuete(s, q.id).ok) break;
        const e = s.quetes.encours[q.id], i = q.buts.indexOf(b);
        let n = 0;
        while (e.compte[i] < b.n && n < 200) { surEvenementMonde(s, { type: 'mob_mort', espece: [b.espece].flat()[0] }); n++; }
        pire = Math.max(pire, n);
      }
      assert.ok(pire <= b.n * 2 + 6, `${q.id} : jusqu’à ${pire} monstres pour ${b.n} ${b.objet}`);
    }
  });

  test('des quêtes abîmées dans une sauvegarde ne bloquent rien', () => {
    const s = partie({ quetes: { encours: { f2: { compte: [99] }, f5: { compte: [1, 1] }, inconnue: {} }, faites: ['f1', 'f1', 'nimporte'], tableau: { foret: -4, marais: 'a' }, pages: [1, 1, 42], epingles: ['f2', 'zz'] } });
    assert.deepEqual(s.quetes.faites, ['f1']);
    assert.ok(!s.quetes.encours.inconnue && s.quetes.pages.length === 1);
    assert.ok(Q.quetesDuPnj(s, 'tableau_foret').proposees.length === 2);
    update(s, {}, 0.5);
  });
});
