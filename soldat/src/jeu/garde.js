// Garder la partie, et le dire quand ça rate. parties.js écrit ; ici on décide quand, et ce que le joueur voit.
//   sauve()        écrit la partie en cours (si le jeu n'est pas sur l'écran titre)
//   verifie()      un autre onglet a-t-il joué cette partie depuis ? À appeler quand la page revient
//   calme()        à appeler de temps en temps en jeu : montre l'avis en attente quand rien ne presse
import { ZONES } from '../core/index.js';
import { nb } from '../ui/menu.js';
import * as parties from './parties.js';

const PAS_GARDEE = 'Ce téléphone ne garde pas ta partie. Copie-la avant de quitter.';
const ou = (p) => `${p.perso.nom || 'Sans nom'}, niveau${nb}${p.niveau}, ${ZONES[p.zone]?.nom || p.zone}`;

/** @param {object} jeu voir demarrage.js  @param {{ commence: (state, id) => Promise<void> }} o */
export function createGarde(jeu, { commence }) {
  let refus = false, aDire = false, demande = false;      // refus : la dernière écriture a raté ; aDire : le joueur ne le sait pas encore ; demande : l'avis « autre onglet » est là

  function marque(rate) {
    if (rate === refus) return;
    refus = rate; aDire = rate;
    jeu.ui.alerte(rate ? PAS_GARDEE : '');
    jeu.ecrans?.titre.alerte(rate ? PAS_GARDEE : '');
  }
  function sauve(o) {
    if (demande || !jeu.id || !jeu.state || jeu.mode === 'titre') return;
    const r = parties.garde(jeu.id, jeu.state, o);
    if (r === 'ailleurs') { deuxOnglets(); return; }
    marque(r === 'refus');
  }

  /** Le premier refus se dit une fois, au calme ; ensuite la marque reste dans la pause et au titre, et on réessaie à chaque enregistrement. */
  function calme() {
    const { ui } = jeu;
    if (!aDire || jeu.mode !== 'jeu' || ui.screen !== 'jeu' || jeu.state.hero.inCombat || !jeu.state.hero.alive) return;
    aDire = false;
    ui.openMenu();
    const reprend = () => ui.closeMenu();
    ui.avis.ouvre({
      titre: 'Ta partie n’est pas gardée',
      lignes: ['Ce téléphone refuse d’enregistrer : sa mémoire est pleine, ou cette page n’a pas le droit d’y écrire.', 'Tu peux jouer. Mais avant de quitter, copie ta partie et range-la dans tes notes. Le jeu continue d’essayer.'],
      choix: [{ mot: 'Copier ma partie', fort: true, fait: () => { ui.avis.copie(texte()); return true; } }, { mot: 'Continuer', fait: reprend }],
      retour: reprend,
    });
  }
  /** La partie en cours, telle qu'elle est maintenant. */
  function texte() { sauve(); return parties.texteDEtat(jeu.state); }

  function verifie() {
    if (!jeu.pret || demande) return;
    if (jeu.mode === 'titre') jeu.ecrans.titre.rafraichis();              // une page endormie n'a pas entendu l'autre onglet
    else if (jeu.id && jeu.state && !parties.aJour(jeu.id)) deuxOnglets();
  }

  function deuxOnglets() {
    const { ui } = jeu, v = parties.deuxVersions(jeu.id, jeu.state);
    if (v.autre) {                                          // l'autre onglet a mis quelqu'un d'autre à cette place : on garde le nôtre ailleurs
      const k = parties.liste().indexOf(null);
      if (k >= 0) { jeu.id = parties.idDe(k); sauve(); return; }
    }
    demande = true;
    ui.openMenu();
    const reprends = async () => {
      if (v.perdrait) parties.ecarte(jeu.id, jeu.state);
      const { id } = jeu, state = parties.ouvre(id);
      demande = false;
      if (!state) { jeu.ecrans.range(); jeu.ecrans.ouvreTitre(); return; }
      jeu.ecrans.range();
      await commence(state, id);
    };
    const impose = () => { demande = false; marque(parties.impose(jeu.id, jeu.state) === 'refus'); };
    const laPlusLoin = parties.plusLoin(v.la, v.ici) >= 0;
    const choix = [{ mot: laPlusLoin ? 'Reprendre la plus récente' : 'Reprendre l’autre', fort: laPlusLoin, fait: () => { reprends(); } }];
    if (v.perdrait) choix[laPlusLoin ? 'push' : 'unshift']({ mot: 'Garder celle d’ici', fort: !laPlusLoin, fait: impose });
    ui.avis.ouvre({
      titre: 'Cette partie a avancé dans un autre onglet',
      lignes: [`Là-bas${nb}: ${ou(v.la)}.`, `Ici${nb}: ${ou(v.ici)}.`, ...(v.perdrait ? ['Celle que tu laisses reste de côté : tu la retrouveras au titre, avec « Coller une partie ».'] : [])],
      choix,
    });
  }

  parties.ecoute((id) => {
    if (jeu.mode === 'titre') jeu.ecrans?.titre.rafraichis(); else if (id === null || id === jeu.id) verifie();
  });
  return {
    sauve, verifie, calme, texte,
    /** Avant même de jouer : le téléphone accepte-t-il d'écrire ? */
    essaie() { if (!parties.tient()) marque(true); },
    /** Le titre vient de s'ouvrir : la marque y est aussi. */
    get refus() { return refus; },
  };
}
