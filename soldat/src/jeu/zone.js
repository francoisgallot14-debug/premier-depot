// L'image d'une zone : décor, monstres, gens, butin, effets, caméra. Tout naît avec elle, tout part avec elle.
//   await monde.ouvre(state)     remplace la zone affichée (derrière un rideau)
//   monde.update(dt, state)      à chaque image, après les règles ; monde.onEvent(e, state) pour chaque événement
import { QUETES, ZONES, marqueur } from '../core/index.js';
import { createDecor } from '../render/decor/index.js';
import { createButins } from '../render/butin.js';
import { createCameraRig } from '../render/camera.js';
import { createFx } from '../render/fx.js';
import { createMarqueurs } from '../render/marqueurs.js';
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
 *   souffle : laisse le navigateur afficher la page entre deux étapes lourdes
 */
export function createMonde(stage, { heros, overlay, qualite, souffle, camera = null }) {
  const { scene } = stage, vivants = createVivants(scene, heros), marqueurs = createMarqueurs(scene);
  let decor = null, fx = null, butins = null, cam = null, lent = 0, ouverte = null;    // les effets, eux, servent à toutes les zones
  const refs = { hero: heros, wolf: vivants.vue };
  let enParole = null;            // la dernière personne à qui le joueur s'est adressé

  function ferme() {
    if (cam) camera = cam.reglages;
    vivants.vide();
    marqueurs.debut(); marqueurs.fini();
    if (!decor) return;
    fx?.clear(); butins?.dispose();          // absents si la zone n'avait pas fini de naître (image perdue en route)
    scene.remove(decor.group); decor.dispose();
    decor = butins = cam = ouverte = null;
  }

  /** Construit la zone de cette partie. Rend le détail des temps (ms). */
  async function ouvre(state) {
    const temps = {}; let t = performance.now();
    const note = async (nom) => { temps[nom] = Math.round(performance.now() - t); await souffle(); t = performance.now(); };
    ferme();
    decor = createDecor(state.map, { quality: qualite, stage });
    scene.add(decor.group);
    decor.setVeilleuse(state.veilleuses.includes(state.zone), false);
    for (const p of ZONES[state.zone].points) if (p.action === 'Allumer' && estAllume(state, p.id)) decor.setFeu(p.x, p.z, true, false);
    portes(state);
    await note('decor');
    vivants.prepare(state);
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

  function flammes(state) {
    const m = state.map, T = ZONES[state.zone].tableau;
    marqueurs.debut();
    for (const p of state.pnj) marqueurs.pose(marqueur(state, p.id), p.x, m.height(p.x, p.z) + 2.12, p.z);
    const t = marqueur(state, T.id);
    if (t !== 'encours') marqueurs.pose(t, T.x, m.height(T.x, T.z) + 2.1, T.z);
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
      if (e.type === 'phase') cam.shake(0.6);
      else if (e.type === 'explosion') cam.shake(SECOUSSES[e.genre] || 0);
      else if (e.type === 'hit') cam.shake(SECOUSSES[e.source] || 0);
      if (e.type.startsWith('quete_') || e.type === 'pnj_change') lent = 0;
      vivants.onEvent(e, state);
      fx.onEvent(e, state, refs);
    },
    /** dt : temps du jeu ; dtCam : temps réel (la caméra ne ralentit pas avec le coup qui tue) ; enDialogue : une conversation est ouverte. Rend true si un ennemi est en vue. */
    update(dt, dtCam, state, enDialogue = false) {
      const autre = enDialogue ? vivants.parleA(enParole) : vivants.parleA(null);
      cam.parle(autre, state.hero);
      const vu = vivants.update(dt, state, stage.camera);
      butins.update(dt, state);
      decor.synchroniser(state.coffres, state.objetsSol);
      if ((lent -= dt) <= 0) { lent = PAS_LENT; flammes(state); }
      marqueurs.update(dt);
      cam.update(dtCam, state);
      fx.update(dt, state, refs, stage.camera);
      return vu;
    },
    setQuality(q) { qualite = q; decor?.setQuality(q); fx?.setQuality(q); },
  };
}
