// Les écrans du personnage : titre, création, fiche, et le studio où il pose. L'interface de jeu (ui/ui.js) leur cède
// la place avec ui.other(true). Ici, on ne fait que passer d'un écran à l'autre et ranger la partie.
import { INTRO, ZONES, createGame, equiper, jeter, marchandDe, prixDe, rangeEquipement, retirer, scoreGlobal } from '../core/index.js';
import { createHero } from '../render/hero.js';
import { createStudio } from '../render/studio.js';
import { createCreation } from '../ui/creation.js';
import { createFiche } from '../ui/fiche.js';
import { createTitre } from '../ui/titre.js';
import * as parties from './parties.js';

/**
 * @param {HTMLElement} racine posée au-dessus du canvas, sous l'interface
 * @param {object} jeu voir demarrage.js : ui, stage, state, vignettes…
 * @param {{ commence: (state, id, o?) => Promise<void>, sauve: () => void, tenueChangee: () => void, pret: Promise<void> }} o
 */
export function createEcrans(racine, jeu, { commence, sauve, tenueChangee, pret }) {
  let studio = null, place = 0, retouche = false;
  const portrait = (perso, equipement) => pret.then(() => jeu.vignettes.portrait(perso, equipement));

  /** Le studio naît la première fois qu'on en a besoin, ou pendant un moment calme (prepare). */
  function leStudio() { return (studio ||= createStudio(jeu.stage, { acteur: (o) => createHero(o) })); }
  const vitrine = {
    surTourne: (dx) => studio?.tourne(dx), surZoom: (f) => studio?.zoom(f),
    surZone: (z) => studio?.zone(z),
  };
  function pose(perso, equipement) { leStudio().ouvre({ perso, equipement }); studio.cadre('corps'); jeu.mode = 'studio'; }
  function range() { studio?.ferme(); }

  // ───────── Titre ─────────
  const titre = createTitre(racine, {
    parties: parties.liste, abimee: parties.abimee, portrait,
    surJoue(id) {
      // un autre onglet a pu la faire avancer : dans ce cas, on la relit
      const state = id === jeu.id && jeu.state && parties.aJour(id) ? jeu.state : parties.ouvre(id);
      if (!state) { titre.rafraichis(); return; }
      titre.ferme();
      commence(state, id);
    },
    surNouveau(p) {
      place = p; retouche = false;
      titre.ferme();
      jeu.ui.other(true);
      leStudio(); jeu.mode = 'studio';
      creation.ouvre({ premier: true });                     // appelle surChange : le personnage entre en scène
      studio.zone(creation.zone());
    },
    surEfface(id) { parties.efface(id); if (id === jeu.id) jeu.id = null; },
    surCopie: parties.texteDe,
    surColle(p, texte) { oublie(p); return parties.colle(p, texte); },
    effacee: parties.effacee,
    surRends() { const id = parties.rends(); if (id === jeu.id) jeu.id = null; return id; },
  });
  /** Une autre partie arrive à cette place : celle qui est en mémoire n'est plus la sienne. */
  function oublie(p) { if (jeu.id === parties.idDe(p) && !parties.texteDe(jeu.id)) jeu.id = null; }
  /** Ce que porte un débutant de cette classe. */
  const tenues = new Map();
  function tenueDe(classe) {
    if (!tenues.has(classe)) tenues.set(classe, rangeEquipement({ classe }).equipement);
    return tenues.get(classe);
  }

  // ───────── Création, ou retouche de l'apparence ─────────
  const creation = createCreation(racine, {
    ...vitrine,
    surChange(perso, classe) { studio?.change({ perso, equipement: retouche ? jeu.state.equipement : tenueDe(classe) }); },
    surCadre: (c) => studio?.cadre(c),
    async surFini(perso, classe) {
      creation.ferme();
      if (retouche) { jeu.state.perso = perso; tenueChangee(); ouvreFiche(); return; }
      range();
      const id = parties.idDe(parties.libre(place)), state = createGame({ classe, perso, seed: 7, graineButin: parties.graine() });
      parties.garde(id, state);
      await commence(state, id, { recit: { sur: ZONES.foret.nom, titre: 'Les Veilleuses', lignes: INTRO, bouton: 'Commencer', theme: 'foret', eteint: INTRO.length - 1 } });   // la grande tour s'éteint avec la dernière phrase
    },
    surAnnule() {
      creation.ferme();
      if (retouche) { ouvreFiche(); return; }
      range();
      ouvreTitre();
    },
  });

  // ───────── Fiche et sac ─────────
  const fait = (r) => { if (r?.ok !== false) { tenueChangee(); studio?.change({ perso: jeu.state.perso, equipement: jeu.state.equipement }); } return r; };
  const fiche = createFiche(racine, {
    ...vitrine,
    lis() { const s = jeu.state, h = s.hero; return { perso: s.perso, classe: h.classe, niveau: h.niveau, xp: h.xp, xpMax: h.xpMax, equipement: s.equipement, sac: s.sac, score: scoreGlobal(s.equipement), pieces: s.pieces, repas: s.repas, marchand: marchandDe(s.zone, s), grade: s.camp.grade, prix: (o) => prixDe(o, s) }; },
    image: (o) => jeu.vignettes.objet(o),
    surEquipe: (uid) => fait(equiper(jeu.state, uid)),
    surRetire: (e) => fait(retirer(jeu.state, e)),
    surJette: (uid) => jeter(jeu.state, uid),
    surFerme() { range(); jeu.mode = 'jeu'; jeu.ui.other(false); sauve(); },
    surApparence() {
      retouche = true;
      fiche.ferme();
      creation.ouvre({ perso: jeu.state.perso, classe: jeu.state.hero.classe, premier: false });
      studio.zone(creation.zone());
    },
  });
  function ouvreFiche() {
    const s = jeu.state;
    if (!studio?.ouvert) pose(s.perso, s.equipement); else { studio.change({ perso: s.perso, equipement: s.equipement }); studio.cadre('corps'); }
    fiche.ouvre();
    studio.zone(fiche.zone());
  }

  function ouvreTitre() {
    jeu.mode = 'titre';
    jeu.ui.showTitle();
    titre.ouvre();
  }

  return {
    titre, creation, fiche,
    ouvreTitre,
    ouvreFiche() { jeu.ui.other(true); retouche = false; ouvreFiche(); },
    get studio() { return studio; },
    /** Compile le studio pendant un moment calme : la première ouverture ne fait plus attendre. */
    prepare() { return leStudio().prepare(); },
    /** Ferme tout, quel que soit l'écran ouvert (une autre partie va prendre la place). */
    range() { titre.ferme(); creation.ferme(); fiche.ferme(); retouche = false; range(); },
    /** Bouton « retour » du téléphone. true : quelque chose s'est fermé. */
    retour() {
      if (creation.ouvert) return creation.retour();
      if (fiche.ouvert) return fiche.retour();
      return titre.ouvert && titre.retour();
    },
  };
}
