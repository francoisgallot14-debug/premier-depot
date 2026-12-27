// La boucle : doigts → règles → images. Une image coûte le moins possible, et rien n'est créé en route.
import { Matrix4 } from 'three';
import { ZONES, commandes, interactionProche, update } from '../core/index.js';
import { gabarit } from '../render/betes/especes.js';
import { loupEnFace } from '../render/camera.js';
import { shared } from '../render/materials.js';
import { pickQui, pickRelais } from '../render/picking.js';

const DEGAGE = 14;          // le décor s'efface aussi devant le monstre qu'on combat, jusqu'à cette distance (m)
const RETARD_DOIGT = 0.12;  // temps entre l'image que l'œil a vue et le doigt qui se pose
const MS_MIN = 10.5;        // écran à 120 images/s : on en dessine une sur deux, le téléphone chauffe moins
const PAS_MAX = 0.1;        // si une image a pris trop longtemps, le jeu ralentit au lieu de sauter
const ARRET = 0.05;         // sur le coup qui tue, tout ralentit un instant (secondes)
const ARRET_VITESSE = 0.2;
const LENTS = new Set(['saignement', 'poison', 'brulure', 'brule', 'saigne']);   // une mort à petit feu n'arrête pas l'image

/** @param {object} jeu voir demarrage.js  @param {{ surEvenement: (e, state) => void, surImage: (dt) => void }} on */
export function createBoucle(jeu, { surEvenement, surImage }) {
  const ordres = { avance: 0, cote: 0, tourne: 0, incline: 0 };   // les deux joysticks, traduits en commandes
  const extra = { move: null, look: null, wolfSeen: false, yaw: 0 };   // ce que l'interface doit savoir en plus de l'état
  const face = { x: 0, y: 1, z: 0, combat: 0, ample: 0 };         // le milieu du monstre en face, par rapport aux pieds du héros, et sa taille (en douceur)
  // où était la caméra aux dernières images (voir sousLeDoigt)
  const film = Array.from({ length: 16 }, () => ({ t: 0, matrixWorld: new Matrix4(), matrixWorldInverse: new Matrix4() }));
  let image = 0, horloge = 0, ralenti = 0, avant = 0, auto = true, taille = false, redessine = false, retard = 0, panneau = null;
  const place = { haut: 1, gauche: 1 }, scene = { calme: false, dit: (e) => jeu.ui.onEvent(e, jeu.state) };      // voir monde.update (zone.js)

  /** Les règles avancent de dt, puis tout ce qui se voit suit. force : des commandes toutes faites, à la place des joysticks (essais). */
  function avance(dt, force) {
    const { state, monde, touch, heros } = jeu;
    if (force) { ordres.avance = force.avance; ordres.cote = force.cote; ordres.tourne = force.tourne; ordres.incline = 0; } else commandes(touch.gauche, touch.droite, ordres);
    monde.cam.incline(ordres.incline, dt);
    let dtJeu = dt;
    if (ralenti > 0) { const r = Math.min(ralenti, dt); ralenti -= r; dtJeu = dt - r * (1 - ARRET_VITESSE); }
    const evenements = update(state, ordres, dtJeu);
    for (let i = 0; i < evenements.length; i++) {
      const e = evenements[i];
      if (e.type === 'zone_entree') { jeu.ui.onEvent(e, state); surEvenement(e, state); continue; }   // l'image de cette zone arrive derrière le rideau
      if (monde.garde(e, state)) { surEvenement(e, state); continue; }      // ce qui se bâtit, ce qui s'ouvre : on le dira quand ça se verra
      heros.onEvent(e, state);
      if (e.type === 'hit' && e.kill && !LENTS.has(e.source)) ralenti = ARRET;
      monde.onEvent(e, state);
      jeu.ui.onEvent(e, state);
      surEvenement(e, state);
    }
    anime(dtJeu, dt);
    return evenements;
  }

  /**
   * Ce que le panneau de la conversation laisse voir de l'image (1 : tout) : au-dessus de lui, ou à sa gauche quand il se tient à droite (le brevet, téléphone couché).
   * Il change de taille d'une page à l'autre. On lit sa place sans compter ses animations.
   */
  function libre() {
    panneau ||= document.querySelector('.dialogue .parole');
    const e = panneau?.offsetParent, h = e?.clientHeight ? panneau.offsetTop / e.clientHeight : 1, g = e?.clientWidth ? panneau.offsetLeft / e.clientWidth : 0, cote = g > 0.35 && h < 0.5;
    place.haut = cote ? 1 : Math.min(1, Math.max(0, h)); place.gauche = cote ? g : 1;
    return place;
  }

  /** Tout ce qui se voit rejoint l'état du jeu. */
  function anime(dt, dtCam = dt) {
    const { state, monde, heros, stage } = jeu;
    heros.update(dt, state);
    heros.group.visible = state.hero.bond?.genre !== 'saut_brume';        // le mage n'est plus que brume, le temps du saut
    scene.calme = jeu.mode === 'jeu' && jeu.ui.screen === 'jeu';
    extra.wolfSeen = monde.update(dt, dtCam, state, jeu.ui.screen === 'dialogue' ? libre() : null, scene);
    extra.yaw = monde.cam.yaw;
    const vue = film[++image % film.length];
    vue.t = horloge += dtCam;
    vue.matrixWorld.copy(stage.camera.matrixWorld);
    if (jeu.mode === 'jeu') jeu.ui.update(state, extra);
  }

  function dessine(dt) {
    const { state, monde, stage } = jeu, h = state.hero, y = state.map.height(h.x, h.z);
    shared.uTime.value += dt;
    shared.uHero.value.set(h.x, y + 1, h.z);
    shared.uEye.value.copy(stage.camera.position);
    // le décor s'efface aussi devant le monstre qu'on combat ; hors combat, ce point rejoint le héros
    const v = h.alive && jeu.mode === 'jeu' ? loupEnFace(state) : null, w = v && Math.hypot(v.x - h.x, v.z - h.z) < DEGAGE ? v : null, k = 1 - Math.exp(-7 * dt);
    face.x += ((w ? w.x - h.x : 0) - face.x) * k; face.z += ((w ? w.z - h.z : 0) - face.z) * k;
    const grand = w ? gabarit(w.espece).hauteur * (w.size || 1) : 0;
    face.y += ((w ? state.map.height(w.x, w.z) - y + (w.haut || 0) + Math.max(0.7, grand / 2) : 1) - face.y) * k;
    face.combat += ((w ? 1 : 0) - face.combat) * k; face.ample += (Math.max(0, grand * 0.6 - 0.65) - face.ample) * k;
    shared.uCible.value.set(h.x + face.x, y + face.y, h.z + face.z, face.combat); shared.uAmple.value = face.ample;
    stage.follow(h.x, y, h.z);
    monde.decor.update(dt, h.x, h.z, stage.camera);
    stage.render();
  }

  function remesure() {
    taille = false;
    jeu.stage.resize();
    jeu.monde.cam?.update(1e-4, jeu.state);
    redessine = true;
    jeu.autoQ.skip();
  }

  function boucle(t) {
    requestAnimationFrame(boucle);
    const ms = t - avant;
    if (ms >= 0 && ms < MS_MIN && !redessine && !taille) return;
    avant = t;
    if (!jeu.pret || jeu.perdu || !auto || document.hidden || ms <= 0) return;
    if (taille) remesure();
    pas(Math.min(PAS_MAX, ms / 1000), ms);
  }

  /** Une image, quel que soit l'écran. */
  function pas(dt, ms = 0, montre = true, force = null) {
    jeu.stage.occupe = 0;
    if (jeu.mode === 'studio') {                  // création, fiche : le studio prend la place du monde
      jeu.autoQ.skip();
      if (jeu.ecrans.studio?.ouvert) { jeu.ecrans.studio.update(dt); if (montre) jeu.ecrans.studio.rend(); }
      return;
    }
    if (!jeu.monde.cam) return;                   // entre deux zones : le rideau cache tout
    if (jeu.mode === 'titre') {                   // derrière le titre, le monde respire mais rien n'arrive
      jeu.autoQ.skip();
      anime(dt); redessine = false;
      if (montre) dessine(dt);
      return;
    }
    if (jeu.ui.paused) {                          // menu, carnet, rideau : l'image reste, rien ne bouge
      jeu.ui.update(jeu.state, extra);
      if (redessine && montre) { redessine = false; dessine(0); }
      jeu.autoQ.skip();
      return;
    }
    // avant de dessiner : changer la taille de l'image l'efface
    if (jeu.monde.decor.occupe) jeu.autoQ.skip();            // un chantier ne dure que deux secondes : on n'enlaidit pas l'image pour ça
    else if (ms && jeu.options.qualite === 'auto') jeu.autoQ.frame(ms, !jeu.state.hero.inCombat);
    redessine = false;
    const evenements = avance(dt, force);
    if (montre && jeu.monde.cam) dessine(dt);
    retard += dt;
    if (retard > 0.25) { surImage(retard); retard = 0; }
    return evenements;
  }

  return {
    extra,
    demarre() { taille = true; avant = performance.now(); requestAnimationFrame(boucle); },
    /** La fenêtre a changé, ou l'image est revenue : tout remettre à la bonne taille à la prochaine image. */
    remesure() { taille = true; },
    redessine() { redessine = true; },
    /** On revient d'une longue absence : le temps passé ne compte pas. */
    reprend() { avant = performance.now(); jeu.autoQ.skip(); },
    /** Une image complète tout de suite, sans faire avancer les règles (chargement, chauffe). */
    image(dt = 0) { anime(dt || 1 / 60); dessine(dt); },
    oublie() { ralenti = 0; face.x = face.z = face.combat = 0; for (const f of film) f.matrixWorld.copy(jeu.stage.camera.matrixWorld); },
    /**
     * Qui est sous le doigt (le numéro d'un monstre, le nom de code d'une personne), ou null. Quand la caméra tourne vite, le doigt vise l'image d'il y a un instant :
     * s'il n'y a personne dessous maintenant, on regarde qui était là à ce moment-là.
     */
    sousLeDoigt(x, y) {
      const { state, stage, canvas } = jeu, r = canvas.getBoundingClientRect(), qui = (c) => pickQui(state, c, x - r.left, y - r.top, r.width, r.height, state.hero.targetId ?? state.hero.amiId, true, jeu.monde.vivants.gens);
      const vue = film.reduce((a, f) => (Math.abs(horloge - f.t - RETARD_DOIGT) < Math.abs(horloge - a.t - RETARD_DOIGT) ? f : a));
      vue.projectionMatrix = stage.camera.projectionMatrix;
      return qui(stage.camera) ?? qui(vue);
    },
    /** Le doigt est-il sur le relais que propose le bouton d'action (« Planter », « Changer ») ? Alors le toucher vaut le bouton. */
    relaisSousLeDoigt(x, y) {
      const { state, stage, canvas } = jeu, r = canvas.getBoundingClientRect(), i = interactionProche(state);
      return i?.type === 'relais' && pickRelais(state, ZONES[state.zone].relais, stage.camera, x - r.left, y - r.top, r.width, r.height) === i.id;
    },
    /** false : la boucle s'arrête, seul pas() fait avancer le jeu (essais automatiques). */
    get auto() { return auto; }, set auto(v) { auto = v; avant = performance.now(); },
    pas(dt = 1 / 60, montre = true, force = null) { if (taille) remesure(); return pas(dt, 0, montre, force); },
  };
}
