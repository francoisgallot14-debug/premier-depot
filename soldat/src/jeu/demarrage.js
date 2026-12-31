// Le démarrage : l'écran titre d'abord, la 3D pendant qu'on le regarde, puis la boucle.
// `jeu` est ce que partagent tous les morceaux :
//   canvas, options, ui, stage, touch, autoQ · state (la partie), id (sa place) · heros, monde, vignettes, ecrans
//   mode 'titre' | 'jeu' | 'studio' · pret, perdu
import { Vector3 } from 'three';
import { CAMERA, VUES } from '../render/camera.js';
import { ZONES, basculeAttaque, castSpell, createGame, cycleTarget, mange, RAISONS, revive, selectTarget } from '../core/index.js';
import { chargeBetes } from '../render/betes/index.js';
import { createHero } from '../render/hero.js';
import { chargeHumains } from '../render/humains/index.js';
import { createStage } from '../render/scene.js';
import { createVignettes } from '../render/vignettes.js';
import { reprise } from '../ui/reprise.js';
import { createTouch } from '../ui/touch.js';
import { createUi } from '../ui/ui.js';
import { createAutoQuality, NIVEAUX } from '../quality.js';
import { createBoucle } from './boucle.js';
import { createEcrans } from './ecrans.js';
import { chauffe, compile } from './chauffe.js';
import { createGarde } from './garde.js';
import * as parties from './parties.js';
import { createMonde } from './zone.js';

const TOUTES_LES = 20;            // la partie se garde toute seule, au moins toutes les tant de secondes de jeu
/** Ce qu'on ne veut pas perdre : la partie est gardée dans la seconde. */
const IMPORTANTS = new Set(['niveau', 'quete_prise', 'quete_rendue', 'quete_prete', 'quete_avance', 'quete_abandonnee', 'coffre_ouvert', 'loot_take', 'ramasse', 'butin_quete', 'vente', 'achat', 'repas_fin',
  'decouverte', 'veilleuse', 'chapitre', 'promotion', 'relais', 'camp_choix', 'territoire', 'talent', 'specialisation', 'equip_change', 'hero_revive', 'zone_entree']);

/** Les phrases d'aide de la toute première partie (voir ui.helpDone). Pas celle du bouton Attaque : même un joueur avancé doit la lire une fois. */
const AIDES = ['marcher', 'tourner', 'loup', 'approche', 'sort'];

/** Vérifier chaque programme de la carte graphique fait attendre le téléphone : dans le jeu livré, seulement à la demande des essais (adresse finie par #verifie). */
const VERIFIE = typeof JEU_LIVRE === 'undefined' || location.hash === '#verifie';

/** Laisse le navigateur afficher la page entre deux étapes lourdes. */
const souffle = () => new Promise((f) => { let fait = false; const ok = () => { if (!fait) { fait = true; f(); } }; requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 120); });

export async function demarre() {
  const canvas = document.getElementById('c'), temps = {}, t0 = performance.now();
  canvas.classList.add('cache');
  const jeu = { canvas, options: parties.litOptions(), ui: null, stage: null, touch: null, autoQ: null, state: null, id: null, heros: null, monde: null, vignettes: null, ecrans: null, mode: 'titre', pret: false, perdu: false };
  let bonnesBanques, mauvaisesBanques;
  const banques = new Promise((oui, non) => { bonnesBanques = oui; mauvaisesBanques = non; });
  banques.catch(() => {});

  // ───────────────────────── Garder la partie ─────────────────────────
  let depuis = 0, aGarder = false;
  /** siJoue : ne rien écrire si rien n'a changé (page cachée ou quittée). */
  function sauve({ siJoue = false } = {}) {
    depuis = 0; aGarder = false;
    gardien.sauve({ siJoue });
    const camera = jeu.monde?.camera;
    if (camera && JSON.stringify(camera) !== JSON.stringify(jeu.options.camera)) { jeu.options.camera = camera; parties.gardeOptions(jeu.options); }
  }

  // ───────────────────────── L'interface de jeu ─────────────────────────
  const ui = jeu.ui = createUi(document.getElementById('ui'), {
    titre: false, quality: jeu.options.qualite,
    aides: jeu.options.aides, onAides(faites) { jeu.options.aides = faites; parties.gardeOptions(jeu.options); },
    onSpell: (id) => castSpell(jeu.state, id),
    onRevive() { ui.curtain(); if (revive(jeu.state)) { jeu.monde.cam.snap(jeu.state); boucle.oublie(); sauve(); } },
    onEchec: () => sauve(),
    onAttaque: () => basculeAttaque(jeu.state),
    onMange: () => mange(jeu.state),
    onReleaseTarget: () => selectTarget(jeu.state, null),
    onNextTarget: () => cibleSuivante(),
    onParle: (id) => jeu.monde.onEvent({ type: 'dialogue', pnj: id }, jeu.state),
    vues: VUES, vue: () => jeu.monde?.cam?.vue, onVue: choisitVue,
    braises: jeu.options.braises, onBraises(oui) { jeu.options.braises = oui; parties.gardeOptions(jeu.options); },
    onZone: () => change(jeu.state),
    onSac: () => jeu.ecrans.ouvreFiche(),
    onTitre() { sauve(); jeu.monde.cam.orbit(true); jeu.ecrans.ouvreTitre(); },
    onCopie: () => gardien.texte(),
    onTalents: () => sauve(), onChapitre: () => sauve(),
    onQuality(q) { jeu.options.qualite = q; jeu.options.cran = 0; parties.gardeOptions(jeu.options); if (jeu.pret) regleQualite(); },
    onScreen: (ecran) => jeu.touch?.setEnabled(ecran === 'jeu'),
    ennemiVisible,
    portraitPnj: (id) => { const p = jeu.state.pnj.find((x) => x.id === id); return p ? jeu.vignettes.portrait(p.perso, p.equipement) : null; },
    vignette: (o) => jeu.vignettes.objet(o),
  });

  const boucle = createBoucle(jeu, {
    surEvenement(e) {
      if (IMPORTANTS.has(e.type)) aGarder = true;
      if (e.type === 'pas_en_face') ui.say(RAISONS.pas_en_face);
      if (e.type === 'equip_change') habille();
    },
    surImage(dt) { depuis += dt; if (depuis > TOUTES_LES || (aGarder && depuis > 1)) sauve(); gardien.calme(); },
  });

  /** Voit-on un ennemi de près, assez loin des bords, des quêtes et des boutons pour le toucher ? Une bête dont seule l'oreille dépasse ne compte pas. */
  const milieu = new Vector3();
  function ennemiVisible() {
    const { state, stage } = jeu, h = state.hero, W = innerWidth, H = innerHeight, debout = H >= W;
    return state.mobs.some((m) => {
      if (m.mode === 'dead' || Math.hypot(m.x - h.x, m.z - h.z) > 20) return false;
      milieu.set(m.x, state.map.height(m.x, m.z) + (m.haut || 0) + 0.6, m.z).project(stage.camera);
      const x = (milieu.x + 1) * W / 2, y = (1 - milieu.y) * H / 2;
      return milieu.z < 1 && x > 28 && x < W - 28 && y > (debout ? 205 : 90) && y < H * (debout ? 0.72 : 0.86);
    });
  }

  /** Une autre hauteur de caméra : elle y va en douceur, et le téléphone s'en souvient (avec ses autres réglages). */
  function choisitVue(id) {
    jeu.monde.cam?.choisitVue(id);
    jeu.options.camera = jeu.monde.camera; parties.gardeOptions(jeu.options);
  }

  /** Le héros porte ce que dit la partie, et son portrait suit. */
  let porte = '';
  function habille() {
    const { perso, equipement } = jeu.state, cle = JSON.stringify([perso, equipement]);
    if (cle === porte) return;
    porte = cle;
    jeu.heros.habille({ perso, equipement });
    jeu.vignettes.portrait(perso, equipement).then((url) => { if (cle === porte) ui.portrait(url); }).catch(() => {});
  }

  // ───────────────────────── Qualité ─────────────────────────
  const autoQ = jeu.autoQ = createAutoQuality((niveau, cran) => {
    metNiveau(niveau.qualite, niveau.pixels);
    if (jeu.options.cran !== cran) { jeu.options.cran = cran; parties.gardeOptions(jeu.options); }
  }, jeu.options.cran);
  function metNiveau(q, pixels) {
    if (jeu.stage.quality !== q) { jeu.stage.setQuality(q); jeu.monde.setQuality(q); }
    jeu.stage.setPixelRatioScale(pixels);
    boucle.redessine();
  }
  function regleQualite() { if (jeu.options.qualite === 'auto') autoQ.apply(); else metNiveau(jeu.options.qualite, 1); }

  // ───────────────────────── Passer d'une zone, d'une partie à l'autre ─────────────────────────
  let pertes = 0, enVoyage = false;     // pertes : combien de fois le téléphone a repris l'image
  const perdue = () => jeu.perdu || jeu.stage.renderer.getContext().isContextLost();
  /** Construit l'image de la zone et prépare la carte graphique. À faire derrière un rideau. */
  async function change(state) {
    jeu.state = state;
    enVoyage = true;
    try {
      for (let essai = 0; ; essai++) {
        while (perdue()) await new Promise((f) => setTimeout(f, 60));      // le message et « Recharger » sont déjà là (voir ecoutePerte)
        const avant = pertes;
        try {
          const detail = await prepareZone(state);
          if (pertes === avant && !perdue()) { boucle.oublie(); boucle.redessine(); aGarder = true; return (temps.zone = detail); }
        } catch (e) {
          if ((pertes === avant && !perdue()) || essai > 4) throw e;       // une vraie erreur, pas l'image perdue en route
        }
      }
    } finally { enVoyage = false; }
  }
  async function prepareZone(state) {
    const detail = await jeu.monde.ouvre(state);
    let t = performance.now();
    jeu.heros.acteur.debout();
    habille();
    await compile(jeu.stage);             // d'abord fabriquer les programmes, sans bloquer la page ; dessiner ensuite
    boucle.image();
    detail.image = Math.round(performance.now() - t); t = performance.now();
    await chauffe(jeu.stage, { deux: jeu.options.qualite === 'auto' });
    detail.chauffe = Math.round(performance.now() - t);
    return detail;
  }
  /** Une partie commence ou reprend. recit : la page à lire avant (nouvelle partie). Une partie d'avant le camp a la sienne, une seule fois (voir ui/reprise.js) : ensuite, son camp est gardé avec elle. */
  async function commence(state, id, { recit = reprise(state) } = {}) {
    const prete = jeu.state === state && jeu.monde.etat === state;
    jeu.state = state; jeu.id = id; jeu.mode = 'jeu';
    ui.annonces.vide();
    if (state.hero.niveau > 1 || state.quetes.faites.length) for (const a of AIDES) ui.helpDone(a);     // il sait déjà jouer
    ui.badge('journal', !!recit && state.camp.grade > 0);      // le grade reçu se lit dans le Journal
    state.monde.rattrape = null;
    if (prete) { jeu.monde.cam.orbit(false); if (recit) { await ui.story({ theme: 'foret', ...recit }); ui.curtain(); } ui.play(); sauve(); return; }
    const travail = change(state), z = ZONES[state.zone];
    if (recit) await ui.story({ theme: 'foret', ...recit });
    let fini = false;
    travail.then(() => { fini = true; }, () => {});       // raté : changeZone le voit aussi, et le dit
    await Promise.resolve();
    if (!recit || !fini) await ui.changeZone({ ...z, allumee: state.veilleuses.includes(z.id) }, () => travail); else await travail;
    ui.curtain();
    sauve();
  }
  const gardien = createGarde(jeu, { commence });
  jeu.ecrans = createEcrans(document.getElementById('ecrans'), jeu, { commence, sauve, tenueChangee: habille, pret: banques });

  // ───────────────────────── Doigts ─────────────────────────
  /** Bouton de droite (ou Tab au clavier) : l'ennemi suivant. */
  const cibleSuivante = () => cycleTarget(jeu.state, jeu.monde.cam.yaw);
  jeu.touch = createTouch(canvas, {
    stickZone: ui.stick.zone, onStick: ui.stick.draw,
    // hors des joysticks : regarder autour de soi sans tourner le héros ; tant que le doigt reste posé, la caméra ne revient pas
    onDrag: (dx, dy) => jeu.monde.cam?.drag(dx, dy),
    onDragEnd: () => jeu.monde.cam?.release(),
    onPinch: (f) => jeu.monde.cam?.zoom(f),
    // il est cherché quand le doigt se pose : quand il se lève, la caméra a pu tourner
    onPress: (x, y) => boucle.sousLeDoigt(x, y),
    // toucher quelqu'un le choisit, rien d'autre : c'est le bouton Attaque qui frappe ; toucher le vide ne change rien
    onTap(x, y, vu) {
      const id = vu ?? boucle.sousLeDoigt(x, y);
      if (id == null) { if (boucle.relaisSousLeDoigt(x, y)) ui.interact(); }           // un relais du Guet : comme le bouton d'action, si on est assez près
      else if (selectTarget(jeu.state, id) && typeof id === 'number') ui.helpDone('loup');     // il sait choisir un ennemi
    },
    onSpellKey: ui.pressSpell, onMenu: () => { if (!retour()) ui.toggleMenu(); }, onNextTarget: cibleSuivante,
    onAction: ui.interact, onPageKey: ui.openPage, onAttackKey: ui.pressAttack, onEatKey: ui.pressEat, onViewKey: ui.nextView,
  });
  jeu.touch.setEnabled(false);
  boucle.extra.move = jeu.touch.gauche; boucle.extra.look = jeu.touch.droite;

  // ───────────────────────── Le bouton « retour » du téléphone, l'écran éteint, la fenêtre ─────────────────────────
  /** Ferme l'écran du personnage qui est ouvert. */
  function retour() { return ui.avis.retour() || (jeu.mode !== 'jeu' && !!jeu.ecrans.retour()); }
  const garde = () => { try { history.pushState({ jeu: 1 }, ''); } catch { /* cadre fermé : le bouton fera ce qu'il veut */ } };
  addEventListener('popstate', () => { if (retour()) garde(); else if (jeu.mode === 'jeu') { ui.toggleMenu(); garde(); } });
  addEventListener('pointerup', garde, { once: true });
  // l'application Android demande : rend false quand il n'y a plus rien à fermer (elle passe alors derrière les autres)
  window.__retourAppli = () => { if (retour()) return true; if (jeu.mode !== 'jeu') return false; ui.toggleMenu(); return true; };

  document.addEventListener('visibilitychange', () => { if (document.hidden) { ui.openMenu(); sauve({ siJoue: true }); } else { boucle.reprend(); gardien.verifie(); } });
  addEventListener('pagehide', () => { ui.openMenu(); sauve({ siJoue: true }); });
  addEventListener('pageshow', () => gardien.verifie());

  // Prise pour les essais automatiques (tests/smoke.mjs) : lire l'état, avancer d'un pas exact.
  window.__jeu = {
    get state() { return jeu.state; }, get pret() { return jeu.pret; }, get mode() { return jeu.mode; }, get id() { return jeu.id; }, get stage() { return jeu.stage; }, get cam() { return jeu.monde.cam; }, get monde() { return jeu.monde; },
    get fx() { return jeu.monde.fx; }, get hero() { return jeu.heros; }, get vues() { return jeu.monde.vivants.vues; }, get touch() { return jeu.touch; }, get ecrans() { return jeu.ecrans; }, get vignettes() { return jeu.vignettes; },
    ui, options: jeu.options, autoQ, temps, sauve,
    /** false : la boucle s'arrête, seul step() fait avancer le jeu. */
    get auto() { return boucle.auto; }, set auto(v) { boucle.auto = v; },
    step: (dt, image, ordres) => boucle.pas(dt, image, ordres),
    change: () => change(jeu.state), habille: () => habille(), reglages: CAMERA,
  };

  // ───────────────────────── Chargement ─────────────────────────
  let t1 = t0;
  const { titre } = jeu.ecrans;
  const etape = async (nom, part) => { temps[nom] = Math.round(performance.now() - t1); titre.attente(part); await souffle(); t1 = performance.now(); };
  titre.attente(0.04);
  jeu.ecrans.ouvreTitre();
  document.getElementById('accueil')?.remove();      // l'écran d'attente écrit dans la page (index.html)
  gardien.essaie();
  await souffle();
  t1 = performance.now();
  const niveau = jeu.options.qualite === 'auto' ? NIVEAUX[autoQ.level] : { qualite: jeu.options.qualite, pixels: 1 };
  try { jeu.stage = createStage(canvas, { quality: niveau.qualite }); } catch {
    titre.ferme();
    ui.message('Pas d’image 3D', 'Ce navigateur ne peut pas afficher la 3D (WebGL est absent ou coupé). Essaie avec une version récente de Chrome, Firefox ou Safari.');
    return;
  }
  jeu.stage.renderer.debug.checkShaderErrors = VERIFIE;
  ecoutePerte();
  jeu.stage.setPixelRatioScale(niveau.pixels);
  await etape('scene', 0.12);
  try { await Promise.all([chargeHumains({ reduit: (navigator.deviceMemory || 8) <= 3 }), chargeBetes()]); } catch (e) { mauvaisesBanques(e); throw e; }
  jeu.vignettes = createVignettes(jeu.stage);
  bonnesBanques();
  await etape('banques', 0.35);

  // derrière le titre : la dernière partie jouée, ou un soldat au refuge
  const derniere = parties.derniere();
  jeu.state = (derniere && parties.ouvre(derniere.id)) || createGame({ seed: 7 });
  jeu.id = derniere?.id || null;
  jeu.heros = createHero({ perso: jeu.state.perso, equipement: jeu.state.equipement });
  jeu.stage.scene.add(jeu.heros.group);
  jeu.monde = createMonde(jeu.stage, { heros: jeu.heros, overlay: ui.overlay, qualite: niveau.qualite, souffle, camera: jeu.options.camera, guidage: () => jeu.options.braises });
  await etape('heros', 0.45);
  temps.zone = await jeu.monde.ouvre(jeu.state);
  habille();
  await etape('monde', 0.75);
  jeu.monde.cam.orbit(true);
  await compile(jeu.stage);
  boucle.image();
  await etape('image', 0.85);
  await chauffe(jeu.stage);
  await etape('chauffe', 1);
  temps.total = Math.round(performance.now() - t0);

  new ResizeObserver(() => boucle.remesure()).observe(canvas);
  jeu.pret = true;
  titre.rafraichis();              // tout au début, le navigateur peut ne pas avoir encore relu le stockage
  titre.attente(null);
  boucle.demarre();
  requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.remove('cache')));
  // pendant que le joueur regarde le titre : le studio, puis l'autre qualité (en changer en plein combat n'arrête pas l'image)
  setTimeout(async () => {
    await jeu.ecrans.prepare();
    if (jeu.options.qualite !== 'auto' || enVoyage || perdue()) return;
    await chauffe(jeu.stage, { deux: true }).catch(() => {});
    boucle.redessine();
  }, 600);

  /** Le téléphone peut reprendre la mémoire de l'image à tout moment, même pendant le chargement. */
  function ecoutePerte() {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      jeu.perdu = true; pertes++;
      ui.openMenu(); sauve();
      ui.message('L’image s’est arrêtée', 'Le téléphone a repris de la mémoire. Le jeu revient tout seul dans un instant.', 4);
    });
    canvas.addEventListener('webglcontextrestored', async () => {
      if (!jeu.pret) { location.reload(); return; }   // en plein chargement : on reprend tout
      jeu.perdu = false; boucle.remesure();
      jeu.vignettes.vide(); jeu.ecrans.fiche.images();
      if (!enVoyage) await chauffe(jeu.stage, { deux: jeu.options.qualite === 'auto' }).catch(() => {});      // la carte graphique a tout oublié : on la prépare avant de rendre la main
      if (!jeu.perdu) { ui.message(null); boucle.redessine(); }
    });
  }
}
