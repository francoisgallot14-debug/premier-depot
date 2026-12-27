// Les humains qui ne sont pas le joueur : les gens du refuge et les ennemis (brigands, gardes déchus, le capitaine).
//
//   await chargeHumains() une fois, puis :
//   const f = createFigurant({ perso, equipement, comportement })   quelqu'un du refuge. f.place(x, z, yaw, map), puis f.update(dt, state) à chaque image.
//       comportement : une ATTITUDE, ou plusieurs entre lesquelles il change ('croises', 'hanche', 'poings', 'dos', 'travail', 'assis', 'platre', 'feu', 'canne', 'debout').
//       Il suit le joueur des yeux, se tourne vers lui, le salue une fois. f.parle = true tant que son dialogue est ouvert.
//       f.va(x, z, yaw) : il y va à pied ; f.avance(dt) à chaque image, qu'on le voie ou non ; f.efface(k) : 0 il est là, 1 il a disparu.
//   createHabitant('perrine')                                       le même, tout habillé, d'après PNJS (core/dialogues.js)
//   const e = createEnnemi(mob)                                     un monstre humain de state.mobs : même mode d'emploi qu'une bête (betes/index.js)
//       { group, update(dt, mob, state), onEvent(e), headPosition(out), bodyPosition(out), setOmbre(b), setContour(b), rayon, hauteur, dispose() }
// Rien n'est calculé quand group.visible est faux ; loin du joueur, une image sur deux.
import * as THREE from 'three';
import { BESTIAIRE } from '../core/bestiaire.js';
import { collide, steer } from '../core/map.js';
import { PNJS, tenueDe } from '../core/dialogues.js';
import { OBJETS } from '../core/objets.js';
import { hasard, valide } from '../core/perso.js';
import { createRng } from '../core/rng.js';
import { createHumain } from './humains/index.js';
import { RANGEES, MATIERES } from './humains/matiere.js';
import { createActeur } from './animation/acteur.js';
import { ORDINAIRES, TECHNIQUES, DEFAUT, quand } from './animation/annonces.js';
import { ATTITUDES, ASSISES, politesses } from './animation/libre.js';
import { borne, doux, tour, vers, norme } from './animation/posture.js';
import { prochainCoup } from './betes/temps.js';

const { sin, cos, abs, atan2, max, min } = Math;
const LOIN = 24, FONDU = 1.5, NAIT = 0.45;   // LOIN : au-delà, une image sur deux. Le cadavre s'efface pendant ses dernières FONDU secondes
const porte = (...bases) => { const e = {}; for (const b of bases) if (OBJETS[b]) e[OBJETS[b].emplacement] = { base: b, score: 1, rarete: 'commun' }; return e; };

/** Ce que les deux ont en commun : un corps, ses gestes, sa place dans le monde. */
function corpsAnime({ perso, equipement, cape = false }) {
  const corps = createHumain({ perso: valide(perso || {}), equipement, niveauDetail: 'figurant' }), acteur = createActeur(corps, { cape });
  let retard = 0, tic = 0, efface = 0;
  return {
    corps, acteur, group: corps.group,
    /** Avance l'animation, ou attend son tour si le joueur est loin. */
    anime(dt, loin) { retard += dt; if (loin && (tic ^= 1)) return; acteur.anime(min(retard, 0.1)); retard = 0; },
    /** 0 : là ; 1 : disparu. */
    efface(k) { if (abs(k - efface) > 0.004 || (k === 0) !== (efface === 0)) { efface = k; corps.setDissolve(k); } },
    dispose() { corps.dispose(); },
  };
}

// ───────────────────────── Les gens du refuge ─────────────────────────

/** Ce que chacun fait de ses journées. */
export const HABITUDES = {
  tancrede: ['canne'], brune: ['platre'], perrine: ['travail', 'hanche'], isaure: ['croises', 'debout'], firmin: ['travail', 'dos'], hermance: ['canne'], basile: ['feu'], nanon: ['assis'],
  barnabe: ['hanche', 'croises'], eloi: ['debout'], lise: ['debout'], vaur: ['feu'],
  colin: ['poings', 'croises'], mahaut: ['travail', 'hanche', 'croises'], odon: ['debout'], ysolde: ['hanche', 'travail'], petit_luc: ['dos', 'croises'], berthe: ['hanche', 'dos'], anselme: ['croises', 'dos'],
};
/** La même personne loin du camp : dans sa cage, ou en faction à un relais (l'arme à la main, pour celles qui en ont une). */
const DEHORS = { perrine: ['croises', 'hanche'], mahaut: ['croises'], ysolde: ['debout'], petit_luc: ['dos', 'hanche'] };
/** Ce qu'on lit toujours sur leur visage (voir exprime() dans humains/index.js, 0 à 1). Les autres gardent leurs traits au repos. */
const AIRS = { petit_luc: { content: 0.6, inquiet: 0.5, surpris: 0.8 } };       // timide : les sourcils levés au milieu, un début de sourire
/** Se tient-il autrement, loin du camp ? */
export const autreDehors = (id) => !!DEHORS[id];
/** Quelqu'un du refuge, d'après son identifiant. dehors : il n'est pas chez lui. */
export function createHabitant(id, dehors = false) { const p = PNJS[id]; return createFigurant({ perso: p.perso, equipement: tenueDe(id), comportement: (dehors && DEHORS[id]) || HABITUDES[id], air: AIRS[id] }); }

const PIED = 2, LARGE = 0.32;      // en allant d'un endroit à l'autre : m/s ; la place qu'il prend (m)
/** Est-il collé à quelque chose (dans une cage, contre un étal) ? Alors on ne le contourne pas : il en sort tout droit. */
const coince = (map, x, z) => { let oui = false; map.forNear(x, z, LARGE + 1.5, (o) => { if (norme(o.x - x, o.z - z) < o.r + LARGE - 0.02) oui = true; }); return oui; };

export function createFigurant({ perso, equipement = null, comportement = 'debout', air = {} } = {}) {
  const suite = [].concat(comportement), assis = ASSISES.has(suite[0]), eq = { ...equipement };
  if (suite.includes('canne')) Object.assign(eq, porte('baton_marche'), { bouclier: null });
  else if (suite[0] !== 'debout') eq.arme = eq.bouclier = null;        // les bras croisés, on a posé son épée
  const K = corpsAnime({ perso, equipement: eq }), { acteur, corps, group } = K, { A } = acteur, F = acteur.famille;
  const sourire = air.content || 0; for (const n in air) corps.exprime(n, air[n]);
  const poli = !eq.bouclier && !eq.arme || suite.includes('canne') ? politesses(assis ? ATTITUDES[suite[0]].p[0] : F.repos, !!eq.arme) : null;
  let temps = Math.abs(sin((corps.M.epaule + group.id) * 78.2)) * 20, rang = 0, depuis = 0, yaw0 = 0, proche = false, salut = true, coup = 0, hoche = 9, prochain = 0, dit = 0;
  Object.assign(A, { flaner: true, attitude: ATTITUDES[suite[0]] || null });
  let but = null, allure = 0, dort = false;        // but : où il va à pied { x, z, pres (le plus près qu'il en ait été), bute (s sans approcher), droit }
  const f = {
    group, corps, acteur, parle: false, assis, step: acteur.pas,
    /** Le pose à son endroit. map : la carte, pour la hauteur du sol. */
    place(x, z, yaw = 0, map = null) { but = null; allure = 0; A.x = x; A.z = z; A.yaw = yaw0 = yaw; A.map = map; acteur.marche.recale(x, z, yaw); acteur.pantin.neuf(); acteur.anime(1 / 60); return f; },
    /** Il s'en va à pied jusque-là, puis se tourne vers yaw. */
    va(x, z, yaw = 0) { but = { x, z, pres: 1e9, bute: 0, droit: false }; yaw0 = yaw; },
    get marche() { return !!but; }, get x() { return A.x; }, get z() { return A.z; },
    /** Un pas vers là où il va, en contournant ce qui gêne ; s'il n'avance plus, tout droit. On lui parle : il s'arrête. */
    avance(dt) {
      if (!but) return;
      if (f.parle) { allure = 0; return; }
      const dx = but.x - A.x, dz = but.z - A.z, d = norme(dx, dz), { map } = A; if (d < 0.04) { A.x = but.x; A.z = but.z; but = null; allure = 0; return; }
      if (d < but.pres - 0.05) { but.pres = d; but.bute = 0; } else if ((but.bute += dt) > 1.2) but.droit = true;
      const libre = !!map && !but.droit && !coince(map, A.x, A.z), u = libre ? steer(map, A.x, A.z, dx / d, dz / d, LARGE, 1.5, d) : { x: dx / d, z: dz / d }, reste = tour(atan2(u.x, u.z) - A.yaw);
      A.yaw += borne(reste * vers(dt, 7), -4.5 * dt, 4.5 * dt); allure += (min(PIED, 0.5 + d * 2) * max(0, cos(reste)) - allure) * vers(dt, 7);      // il se tourne d'abord, et ralentit en arrivant
      const pas = min(d, allure * dt); A.x += u.x * pas; A.z += u.z * pas; if (libre) collide(map, A, LARGE - 0.04);
    },
    /** 0 : il est là ; 1 : disparu. */
    efface: K.efface,
    /** Son comportement change (il se lève, il attend…) : une des ATTITUDES. */
    attitude(nom) { suite[0] = nom; suite.length = 1; rang = 0; depuis = 0; },
    update(dt, state) {
      if (!group.visible) { dort ||= !!but; return; }
      if (dort) { dort = false; acteur.marche.recale(A.x, A.z, A.yaw); }      // il a marché pendant qu'on ne le voyait pas
      temps += dt; depuis += dt; hoche += dt;
      const h = state?.hero, dx = h ? h.x - A.x : 99, dz = h ? h.z - A.z : 99, d = norme(dx, dz), vers0 = tour(atan2(dx, dz) - A.yaw);
      proche = d < (proche ? 7 : 5.5);
      // les yeux d'abord, puis tout le corps s'il est debout
      A.regardX = proche && abs(vers0) < 2.1 ? borne(vers0, -1.1, 1.1) : null; A.regardY = hoche < 0.7 ? -0.28 * sin(hoche / 0.7 * Math.PI) : assis && proche ? 0.22 : 0;
      const enChemin = but && !f.parle, face = enChemin ? A.yaw : proche && !assis && (abs(vers0) > 0.75 || f.parle || A.virage) ? atan2(dx, dz) : proche ? A.yaw : yaw0, reste = tour(face - A.yaw);
      A.virage = proche && abs(reste) > 0.06; A.yaw += borne(reste * vers(dt, 5), -3.2 * dt, 3.2 * dt);
      if (d > 14) salut = true;
      if (proche && salut && !enChemin && abs(vers0) < 1) { salut = false; acteur.humeur('content', max(0.7, sourire)); if (poli) { acteur.frappe([poli.salue, 0]); coup = temps; } else hoche = 0; }
      if (!proche) acteur.humeur('content', sourire);
      if (f.parle && temps > prochain) { prochain = temps + 2.1 + 1.3 * abs(sin(temps * 7)); if (poli && temps - coup > 1.4) { acteur.frappe([poli.dit[dit ^= 1], 0]); coup = temps; } else hoche = 0; }
      // une attitude, puis l'autre ; elle s'efface quand il se tourne pour répondre
      const tient = suite.length > 1 && depuis > 15 ? 0 : 1; A.attitudeK += (tient - A.attitudeK) * vers(dt, 3.5);
      if (!tient && A.attitudeK < 0.03) { rang = (rang + 1) % suite.length; depuis = 0; } A.attitude = ATTITUDES[suite[rang]] || null;
      K.anime(dt, d > LOIN);
    },
    /** Juste au-dessus de la tête : le nom, le point d'exclamation. */
    headPosition(out) { return out.set(A.x, group.position.y + corps.M.taille + 0.14 - (assis ? 0.44 : 0), A.z); },
    bodyPosition(out) { return out.set(A.x, group.position.y + (assis ? 0.75 : 1.1), A.z); },
    setOmbre(b) { corps.mesh.castShadow = b; }, setContour(b) { corps.contour.visible = b; }, dispose: K.dispose,
  };
  return f;
}

// ───────────────────────── Les ennemis ─────────────────────────

/** Tenue et visage de chaque espèce. plusieurs : des tenues au choix. perso : ce qui est imposé, le reste est tiré au sort d'après le numéro du monstre. */
const TENUES = {
  brigand: { plusieurs: [
    porte('plastron_cuir', 'braies_toile', 'bottes_cuir', 'ceinturon_cuir', 'foulard_affut', 'epee_chasse'),
    porte('veste_nuit', 'jambieres_cuir', 'bottes_usees', 'ceinture_corde', 'gants_cuir', 'casque_cuir', 'epee_chasse'),
    porte('tunique_toile', 'epaulieres_cuir', 'braies_laine', 'bottes_cuir', 'ceinturon_cuir', 'gants_cuir', 'epee_emoussee'),
  ] },
  brigand_archer: { plusieurs: [porte('veste_affut', 'braies_toile', 'bottes_usees', 'ceinture_affut', 'capuche_affut', 'arc_noueux'), porte('plastron_cuir', 'jambieres_cuir', 'bottes_cuir', 'gants_cuir', 'capuchon_nuit', 'arc_frene')] },
  chef_brigand: { cape: true, plusieurs: [porte('plastron_cuir', 'epaulieres_nuit', 'foulard_affut', 'cape_nuit', 'gants_nuit', 'ceinture_nuit', 'jambieres_nuit', 'bottes_nuit', 'epee_guet')], perso: { genre: 'homme', carrure: 'large', cheveux: 'queue', couleurCheveux: 'roux', barbe: 'bouc', detail: 'cicatrice_joue', visage: 'anguleux', nez: 'busque', bouche: 'souriante', peau: 'hale' } },
  garde_dechu: { plusieurs: [porte('coiffe_mailles', 'gorgerin_mailles', 'epaulieres_mailles', 'cotte_mailles', 'gants_mailles', 'ceinture_mailles', 'chausses_mailles', 'bottes_mailles', 'epee_guet', 'bouclier_ferre'), porte('heaume_acier', 'gorgerin_mailles', 'cotte_mailles', 'gants_mailles', 'ceinture_mailles', 'chausses_mailles', 'solerets_acier', 'epee_guet', 'bouclier_ferre')], perso: { peau: 'porcelaine' } },
  tireur_dechu: { plusieurs: [porte('coiffe_mailles', 'cotte_mailles', 'gants_cuir', 'ceinture_mailles', 'chausses_mailles', 'bottes_mailles', 'arc_frene'), porte('capuchon_nuit', 'cotte_mailles', 'gants_nuit', 'ceinture_mailles', 'jambieres_cuir', 'bottes_mailles', 'arc_frene')], perso: { peau: 'porcelaine' } },
  capitaine: { cape: true, plusieurs: [{ ...tenueDe('vaur'), ...porte('cape_apparat', 'epee_chevalier', 'ecu_acier') }], perso: PNJS.vaur.perso },
};
/** Les espèces que createEnnemi sait habiller. */
export const estHumain = (espece) => espece in TENUES;
const _c = new THREE.Color();
/** Les yeux de ceux que la Blême a pris : pâles, et ils luisent. */
function blemit(corps) { const p = corps.materiaux.palette, i = RANGEES.yeux * 16; [['#a9d6f2', MATIERES.lueur], ['#dff4ff', MATIERES.lueur], ['#7fb9e6', MATIERES.lueur]].forEach(([h, m], z) => { _c.set(h); p.set([_c.r, _c.g, _c.b, m], i + z * 4); }); }

export function createEnnemi(mob) {
  const fiche = BESTIAIRE[mob.espece], T = TENUES[mob.espece]; if (!T) throw new Error(`createEnnemi : « ${mob.espece} » n’est pas un humain`);
  const num = mob.id ?? 1, rng = createRng(num * 7919 + 13), perso = { ...hasard(rng), ...T.perso }; if (perso.genre === 'femme' && perso.cheveux === 'rase') perso.cheveux = 'queue';
  const K = corpsAnime({ perso, equipement: rng.pick(T.plusieurs), cape: T.cape }), { acteur, corps, group } = K, { A } = acteur, size = mob.size || 1, arme = corps.arme?.famille === 'arc' ? 'arc' : 'epee';
  if (fiche.blemi) blemit(corps);
  group.scale.setScalar(size); A.flaner = true;
  let x = NaN, z = 0, y = 0, yaw = 0, qui = null, coups = 0, G = null, touche = false, apres = 0, tour01 = num % 3, nait = 1, voile = 0, vivant = true, ombre = true, haut = corps.M.taille;

  /** Quel coup, et à quel instant du geste : tout se lit dans le monstre. */
  function coup(dt, m) {
    const q = m.technique, b = m.bite, source = q || b; let reste = 0, long = 1, avant = false, n = 0;
    if (q) { const r = prochainCoup(q); ({ reste, long, avant } = r); n = r.coups; } else if (b) { long = b.hitAt; reste = b.hitAt - b.t; avant = reste > 0; n = avant ? 0 : 1; }
    if (source && (source !== qui || (avant && n !== coups))) {          // une nouvelle préparation
      const L = ORDINAIRES[arme]; G = q ? TECHNIQUES[q.id] || DEFAUT[arme] : L[tour01++ % L.length]; qui = source; coups = n; touche = !avant; apres = 0; acteur.frappe([G.g, 0]);
    } else if (!source && qui) { qui = null; if (!touche) { acteur.annule(); G = null; } }
    if (!G) { A.coupT = -1; return; }
    if (avant && !touche) A.coupT = quand(G, reste, long);
    else { if (!touche) { touche = true; coups = max(coups, 1); } if (!q?.course) apres += dt; A.coupT = G.impact + apres; if (A.coupT > G.g.fin + 0.3) { G = null; A.coupT = -1; } }
  }

  const e = {
    group, corps, acteur, rayon: 0.45 * size, hauteur: corps.M.taille * size, step: acteur.pas,
    update(dt, m, state) {
      if (!group.visible) { x = NaN; return; }
      const mort = m.mode === 'dead', map = state?.map || null, h = state?.hero;
      if (!(norme(m.x - x, m.z - z) < 3) || (vivant !== !mort && !mort)) { x = m.x; z = m.z; yaw = m.yaw || 0; acteur.marche.recale(x, z, yaw); acteur.pantin.neuf(); if (acteur.cape) acteur.cape.prete = false; }
      vivant = !mort;
      const k = vers(dt, m.technique?.course ? 40 : 20); x += (m.x - x) * k; z += (m.z - z) * k; yaw += tour((m.yaw || 0) - yaw) * vers(dt, 16);
      A.x = x; A.z = z; A.yaw = yaw; A.map = map; A.vivant = vivant; A.deadT = m.deadT || 0;
      A.combat = vivant && (m.mode === 'chase' || m.mode === 'alert' || !!m.technique || !!m.bite); A.charge = !!m.technique?.course; A.tient = m.pare > 0; A.sonne = m.effets?.etourdi ? 1 : m.desequilibre > 0 ? 0.6 : 0;
      const dx = h ? h.x - x : 0, dz = h ? h.z - z : 0, loin = h ? norme(dx, dz) : 0; A.regardX = vivant && A.combat && h?.alive !== false ? borne(tour(atan2(dx, dz) - yaw), -1.1, 1.1) : null;
      coup(dt, m);
      acteur.humeur('fache', A.combat ? (qui ? 1 : 0.7) : 0.25);
      K.anime(dt, loin > LOIN && !m.technique && !m.bite);
      y = group.position.y; haut += ((vivant ? corps.M.taille : 0.5) - haut) * vers(dt, vivant ? 20 : 4);
      // apparaître, s'effacer
      if (nait < 1) nait = min(1, nait + dt / NAIT);
      const parti = mort ? borne((m.deadT - (fiche.cadavre ?? 7) + FONDU) / FONDU, 0, 1) : m.renfort && m.mode === 'return' && m.modeT < 1.2 ? borne(1 - m.modeT / 1.2, 0, 1) : 0, d = max(parti, 1 - nait, voile);
      K.efface(d); corps.mesh.visible = d < 1; corps.mesh.castShadow = ombre && d < 0.45;
    },
    onEvent(ev) {
      if (ev.type === 'hit' && ev.target === num) {
        const doucement = ev.source === 'saignement' || ev.source === 'brulure' || ev.source === 'poison', k = doucement ? 0.25 : ev.kill || ev.decisif ? 1.25 : ev.source === 'tourbillon' ? 0.6 : 0.85;
        acteur.touche(doucement ? 0.35 : 0.9); if (vivant) { const s = tour01++ % 2 ? 1 : -1, tenu = qui && fiche.rang ? 0.45 : 1; acteur.choque(15 * k * tenu, 11 * s * k * tenu, 2 * k, 0.8); }
      } else if (ev.type === 'pare' && ev.id === num) acteur.choque(3, -2, 1.2, 1.8);
      else if ((ev.type === 'mob_apparait' || ev.type === 'wolf_respawn') && ev.id === num) nait = 0;
      else if (ev.type === 'dissipe' && ev.id === num) voile = 1;
    },
    headPosition(out) { return out.set(x, y + (haut + 0.16) * size, z); },
    bodyPosition(out) { return out.set(x, y + (vivant ? 1.12 : 0.25) * size, z); },
    /** Le tranchant de sa lame (traînée), la pointe de sa flèche. */
    swordTip: (out) => { const a = corps.arme; return out.fromArray(a.pointe || a.pointes[0]).applyMatrix4(corps.os[a.os].matrixWorld); }, swordBase: (out) => { const a = corps.arme; return out.fromArray(a.base || a.corde).applyMatrix4(corps.os[a.os].matrixWorld); },
    setOmbre(b) { ombre = b; if (!b) corps.mesh.castShadow = false; }, setContour(b) { corps.contour.visible = b; },
    dispose() { K.dispose(); group.removeFromParent(); },
  };
  return e;
}
