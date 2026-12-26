// L'image d'une zone : décor, monstres, gens, butin, effets, caméra. Tout naît avec elle, tout part avec elle.
//   await monde.ouvre(state)     remplace la zone affichée (derrière un rideau)
//   monde.update(dt, state)      à chaque image, après les règles ; monde.onEvent(e, state) pour chaque événement
import { QUETES, ZONES, marqueur } from '../core/index.js';
import { createDecor } from '../render/decor/index.js';
import { createButins } from '../render/butin.js';
import { createCameraRig } from '../render/camera.js';
import { createFx } from '../render/fx.js';
import { createMarqueurs } from '../render/marqueurs.js';
import { createBleme } from '../render/bleme.js';
import { createBraises } from '../render/braises.js';
import { createVivants } from './vivants.js';

/** Les coups qui font trembler l'image (0 à 1) ; ceux que l'on reçoit et la fin d'une charge, la caméra les voit toute seule. */
const SECOUSSES = { coup_de_grace: 0.5, colonne_feu: 0.5, tombeau_glace: 0.45, onde_froide: 0.4, perce_coeur: 0.4 };
const PAS_LENT = 0.4;             // les petites flammes des quêtes sont relues deux fois par seconde

/** Ce point « Allumer » (une lanterne du col) a-t-il déjà servi ? */
function estAllume(state, id) {
  return Object.entries(QUETES).some(([q, quete]) => quete.buts.some((b) => b.type === 'activer' && b.lieux?.includes(id))
    && (state.quetes.faites.includes(q) || !!state.quetes.encours[q]?.vus?.includes(id)));
}

/**
 * @param {object} stage ce que rend createStage()
 * @param {{ heros: object, overlay: HTMLElement, qualite: string, souffle: () => Promise<void> }} o
 *   camera : la hauteur et le rapprochement que le joueur avait choisis (voir reglages dans camera.js) ; ils passent d'une zone à l'autre
 *   guidage : le joueur veut-il le chemin de braises ? (une option de la pause)
 *   souffle : laisse le navigateur afficher la page entre deux étapes lourdes
 */
export function createMonde(stage, { heros, overlay, qualite, souffle, camera = null, guidage = () => true }) {
  const { scene } = stage, vivants = createVivants(scene, heros), marqueurs = createMarqueurs(scene), braises = createBraises(scene);
  let decor = null, bleme = null, fx = null, butins = null, cam = null, lent = 0, ouverte = null;    // les effets, eux, servent à toutes les zones
  const refs = { hero: heros, gens: vivants.gens }, genres = new Map();      // genres : la flamme de chacun (voir marqueur)
  const cadre = { tete: 0, haut: 1, gauche: 1, gens: [] };      // ce que la caméra doit savoir d'une conversation (voir parle dans camera.js)
  let enParole = null, vuDe = null;            // la dernière personne à qui le joueur s'est adressé ; celle qu'on cadre en ce moment

  function ferme() {
    if (cam) camera = cam.reglages;
    vivants.vide();
    marqueurs.debut(); marqueurs.fini();
    if (!decor) return;
    bleme?.dispose(); bleme = null;
    fx?.clear(); butins?.dispose();          // absents si la zone n'avait pas fini de naître (image perdue en route)
    scene.remove(decor.group); decor.dispose();
    decor = butins = cam = ouverte = null;
  }

  /** Construit la zone de cette partie. Rend le détail des temps (ms). */
  async function ouvre(state) {
    const temps = {}; let t = performance.now();
    const note = async (nom) => { temps[nom] = Math.round(performance.now() - t); await souffle(); t = performance.now(); };
    ferme();
    stage.occupe = t;                        // jusqu'à la prochaine image du jeu (boucle.js) : les vignettes attendent
    stage.prepare();                         // le ciel, le héros : la carte graphique travaille déjà pendant qu'on bâtit
    decor = createDecor(state.map, { quality: qualite, stage });
    scene.add(decor.group);
    decor.setCamp(state, false);
    bleme = createBleme(scene, state.map, { quality: qualite, theme: decor.theme });
    decor.setVeilleuse(state.veilleuses.includes(state.zone), false);
    for (const p of ZONES[state.zone].points) if (p.action === 'Allumer' && estAllume(state, p.id)) decor.setFeu(p.x, p.z, true, false);
    portes(state);
    stage.prepare(decor.group);
    await note('decor');
    vivants.prepare(state);
    stage.prepare();
    await note('especes');
    vivants.synchronise(state);
    await note('monstres');
    vivants.synchroniseGens(state);
    butins = createButins(scene, state.map);
    if (fx) fx.setMap(state.map); else fx = createFx(scene, { map: state.map, quality: qualite, overlay });
    cam = createCameraRig(stage.camera, state.map).reprend(camera);
    cam.snap(state);
    lent = 0; ouverte = state;
    await note('reste');
    return temps;
  }

  /** Les passages : clairs quand on peut partir, brumeux tant que la Veilleuse est éteinte. */
  function portes(state) {
    for (const p of ZONES[state.zone].passages) decor.setPassage(p.vers, !p.veilleuse || state.veilleuses.includes(p.veilleuse));
  }

  /** relit : redemander aux règles qui a quelque chose à dire ; sinon, seulement suivre ceux qui marchent. */
  function flammes(state, relit) {
    const m = state.map, T = ZONES[state.zone].tableau;
    if (relit) { genres.clear(); for (const p of state.pnj) genres.set(p.id, marqueur(state, p.id)); genres.set(T.id, marqueur(state, T.id)); }
    marqueurs.debut();
    for (const g of vivants.gens.values()) marqueurs.pose(genres.get(g.id), g.x, m.height(g.x, g.z) + 2.12, g.z);
    const t = genres.get(T.id);
    if (t && t !== 'encours') marqueurs.pose(t, T.x, m.height(T.x, T.z) + 2.1, T.z);
    marqueurs.fini();
  }

  return {
    ouvre, ferme, vivants,
    get cam() { return cam; }, get camera() { return cam ? cam.reglages : camera; }, get fx() { return fx; }, get decor() { return decor; }, get butins() { return butins; }, get etat() { return ouverte; },
    onEvent(e, state) {
      if (e.type === 'dialogue') enParole = e.pnj;
      else if (e.type === 'lecture') enParole = null;      // une inscription : plus personne à regarder
      if (e.type === 'veilleuse') { decor.setVeilleuse(true); portes(state); }
      else if (e.type === 'active' && ZONES[state.zone].points.find((p) => p.id === e.lieu)?.action === 'Allumer') decor.setFeu(e.x, e.z, true);
      if (e.type === 'camp_change' || e.type === 'relais' || e.type === 'camp_choix' || e.type === 'promotion') decor.setCamp(state, true);
      else if (e.type === 'territoire' || e.type === 'brume_levee') bleme.maj(state.map, true);
      if (e.type === 'phase') cam.shake(0.6);
      else if (e.type === 'explosion') cam.shake(SECOUSSES[e.genre] || 0);
      else if (e.type === 'hit') cam.shake(SECOUSSES[e.source] || 0);
      if (e.type.startsWith('quete_') || e.type === 'pnj_change' || e.type === 'promotion') lent = 0;
      vivants.onEvent(e, state);
      fx.onEvent(e, state, refs);
    },
    /**
     * dt : temps du jeu ; dtCam : temps réel (la caméra ne ralentit pas avec le coup qui tue). Rend true si un ennemi est en vue.
     * libre : une conversation est ouverte ; { haut, gauche } : la part de l'image que son panneau laisse voir au-dessus et à gauche de lui (0 à 1). null : pas de conversation.
     */
    update(dt, dtCam, state, libre = null) {
      const enDialogue = libre !== null, autre = vivants.parleA(enDialogue ? enParole : null);
      if (autre) {
        if (autre !== vuDe) cadre.tete = vivants.visage(autre, state.map);        // une fois : la caméra ne suit pas ses hochements de tête
        cadre.haut = libre.haut; cadre.gauche = libre.gauche; cadre.gens = state.pnj; cam.parle(autre, state.hero, cadre);
      } else cam.parle(null, state.hero);
      vuDe = autre;
      const vu = vivants.update(dt, state, stage.camera);
      butins.update(dt, state);
      decor.synchroniser(state.coffres, state.objetsSol);
      if ((lent -= dt) <= 0) { lent = PAS_LENT; flammes(state, true); } else if (vivants.enMarche) flammes(state, false);
      marqueurs.update(dt);
      braises.update(dt, state, guidage() && !enDialogue);
      cam.update(dtCam, state);
      bleme.update(dt, state, stage.camera);
      fx.update(dt, state, refs, stage.camera);
      return vu;
    },
    setQuality(q) { qualite = q; decor?.setQuality(q); bleme?.setQuality(q); fx?.setQuality(q); },
  };
}
