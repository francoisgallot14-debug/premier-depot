// La création du personnage : d'abord sa classe, puis son apparence et son nom.
// Les listes viennent de src/core/perso.js : une rubrique ou une race de plus y apparaît toute seule.
import { RUBRIQUES, RACES, personnageParDefaut, valide, hasard, nettoieNom } from '../core/perso.js';
import { createRng } from '../core/rng.js';
import { PROGRESSION } from '../core/data.js';
import { CLASSES, SPECIALISATIONS } from '../core/classes.js';
import { resteABas } from './menu.js';
import { ecusson, creeEcran, creeVitrine, rectangle, el, bouton, dessin, nomme, dis } from './titre.js';

const CADRES = { genre: 'corps', carrure: 'corps', race: 'corps' };   // tout le reste se regarde de près
const EN_TETE = ['genre', 'cheveux', 'barbe'];       // ce qu'on vient changer d'abord ; les autres onglets suivent, dans l'ordre de perso.js
const COIFFURES = { homme: 'ebouriffes', femme: 'mi_longs' };        // la coiffure proposée avec chaque genre, tant qu'on n'en a pas choisi une
const ARMES = { epee: 'Une épée', arc: 'Un arc', baton: 'Un bâton' };
const NOMS = {
  homme: ['Alaric', 'Aubert', 'Bastien', 'Corentin', 'Edern', 'Gauvin', 'Hugon', 'Josselin', 'Lubin', 'Merlin', 'Olivier', 'Perrin', 'Robin', 'Thibaut', 'Yvain'],
  femme: ['Aélis', 'Blanche', 'Clémence', 'Doette', 'Énora', 'Garance', 'Hersent', 'Isaut', 'Jehanne', 'Margot', 'Nolwenn', 'Ondine', 'Perceline', 'Sibylle', 'Yseult'],
};

/**
 * @param {HTMLElement} root
 * @param {{
 *   surChange: (perso, classe) => void,      à chaque choix : habiller le studio
 *   surCadre: ('corps'|'visage') => void, surTourne: (dx) => void, surZoom: (f) => void,
 *   surZone?: ({x,y,w,h}) => void,           la place laissée au personnage, à l'ouverture et quand elle change
 *   surFini: (perso, classe) => void, surAnnule: () => void,
 * }} on
 */
export function createCreation(root, on) {
  const ecran = creeEcran(root, 'creation', 'Ton personnage', () => recule());
  const vitrine = creeVitrine(on), feuille = el('div', 'p-papier'), cuir = el('div', 'p-cuir'), titre = el('h2', '');
  const retour = nomme(bouton('p-rond', () => recule(), dessin('', FLECHE)), 'Retour');
  const de = bouton('p-outil', () => tire(), dessin('', DE), 'Hasard');
  const oeil = bouton('p-outil', () => { deLoin = !deLoin; cadre(); }, dessin('', LOUPE), el('span', ''));
  const nom = el('input', '');
  Object.assign(nom, { type: 'text', maxLength: 16, placeholder: 'Ton nom', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  nom.setAttribute('autocapitalize', 'words');
  nomme(nom, 'Nom du personnage');
  const plaque = el('label', 'p-plaque', nom, dessin('', PLUME));
  const suite = bouton('p-gros', () => avance());
  cuir.append(feuille, suite);
  ecran.section.append(el('div', 'p-scene', vitrine, el('div', 'p-entete', retour, titre, plaque, de), oeil), cuir);

  let perso = personnageParDefaut(), classe = 'soldat', etape = 'classe', premier = true;
  let groupes = [], groupe = null, deLoin = false, cadreActuel = '', nomDonne = false, coiffe = false, veille = null;
  const rng = createRng((Date.now() ^ (Math.random() * 2 ** 31)) >>> 0);

  const change = () => on.surChange?.({ ...perso }, classe);
  function cadre() {
    const pres = etape === 'apparence' && (CADRES[groupe?.id] || 'visage') !== 'corps', v = pres !== deLoin ? 'visage' : 'corps';
    oeil.lastChild.textContent = v === 'visage' ? 'En pied' : 'Visage';
    if (v !== cadreActuel) on.surCadre?.(cadreActuel = v);
  }

  // ───────── 1. La classe ─────────
  function montreClasse() {
    const rang = el('div', 'p-classes'), texte = el('div', 'p-classe-texte');
    rang.setAttribute('role', 'radiogroup');
    nomme(rang, 'Classe');
    const cartes = Object.entries(CLASSES).map(([id, c]) => {
      const b = bouton('p-classe', () => { if (id !== classe) { classe = id; peint(); change(); } }, dessin('', ecusson(id)), el('b', '', c.nom));
      b.setAttribute('role', 'radio');
      return [id, b];
    });
    rang.append(...cartes.map(([, b]) => b));
    function peint() {
      const c = CLASSES[classe];
      for (const [id, b] of cartes) b.setAttribute('aria-checked', id === classe);
      texte.replaceChildren(
        el('p', 'p-phrase', c.idee),
        el('p', 'p-recit', c.texte),
        el('p', 'p-arme-dite', 'Arme : ', el('b', '', (ARMES[c.arme] || c.arme) + (c.bouclier ? ' et un bouclier' : ''))),
        el('p', 'p-petit-titre', `Au niveau ${PROGRESSION.niveauSpe}, tu choisiras ta voie`),
        el('div', 'p-voies', ...c.specialisations.map((id) => SPECIALISATIONS[id]).map((v) => el('div', '', el('b', '', v.nom), el('span', '', v.idee)))));
      texte.scrollTop = 0;
    }
    peint();
    feuille.replaceChildren(rang, texte);
  }

  // ───────── 2. L'apparence ─────────
  /** Les onglets. Une couleur se range avec sa forme (« couleurYeux » dans « yeux »), la carrure avec le genre. */
  function faitGroupes() {
    const options = RACES[perso.race].options, races = Object.values(RACES);
    groupes = races.length > 1 ? [{ id: 'race', nom: 'Race', rubriques: [{ id: 'race', nom: 'Race', liste: races }] }] : [];
    for (const r of RUBRIQUES) {
      const liste = options[r.id];
      if (!liste || liste.length < 2) continue;
      const m = /^couleur(.)(.*)/.exec(r.id), mere = groupes.find((g) => g.id === (m ? m[1].toLowerCase() + m[2] : r.id === 'carrure' && 'genre'));
      if (mere) mere.rubriques.push({ ...r, liste }); else groupes.push({ id: r.id, nom: r.nom, rubriques: [{ ...r, liste }] });
    }
    const rang = (g) => (g.id === 'race' ? -1 : EN_TETE.includes(g.id) ? EN_TETE.indexOf(g.id) : EN_TETE.length);
    groupes.sort((a, b) => rang(a) - rang(b));
    groupe = groupes.find((g) => g.id === groupe?.id) || groupes[0];
  }
  function montreApparence() {
    faitGroupes();
    const rail = el('div', 'p-rail'), choix = el('div', 'p-choix-liste');
    rail.setAttribute('role', 'tablist');
    const onglets = groupes.map((g) => {
      const b = bouton('p-onglet', () => { groupe = g; deLoin = false; peint(); }, g.nom);
      b.setAttribute('role', 'tab');
      return b;
    });
    rail.append(...onglets);
    // il y a plus d'onglets que de place : une flèche au bord mène aux suivants, et s'efface au bout
    const fleches = [[-1, 'Onglets précédents'], [1, 'Onglets suivants']].map(([s, mot]) => nomme(bouton(`p-fleche p-${s < 0 ? 'avant' : 'apres'}`, () => rail.scrollBy({ left: s * rail.clientWidth * 0.7, behavior: 'smooth' }), dessin('', s < 0 ? FLECHE : FLECHE_DROITE)), mot));
    const bords = () => { const x = rail.scrollLeft, reste = rail.scrollWidth - rail.clientWidth - x; fleches[0].hidden = x < 8; fleches[1].hidden = reste < 8; rail.classList.toggle('p-suit', x >= 8); rail.classList.toggle('p-continue', reste >= 8); };
    rail.addEventListener('scroll', bords, { passive: true });
    veille?.disconnect();
    veille = new ResizeObserver(() => { bords(); resteABas(choix); });
    veille.observe(rail); veille.observe(choix);
    function peint() {
      groupes.forEach((g, i) => onglets[i].setAttribute('aria-selected', g === groupe));
      auMilieu(rail, onglets[groupes.indexOf(groupe)]);
      choix.replaceChildren(...groupe.rubriques.flatMap(liste));
      choix.scrollTop = 0;
      choix.querySelectorAll('.p-couleurs').forEach((c) => auMilieu(c, c.querySelector('[aria-checked=true]'), true));
      resteABas(choix);
      cadre();
    }
    function liste(r) {
      const couleurs = r.liste.every((c) => c.couleur), dit = couleurs ? el('b', '', '') : null;
      const boite = el('div', couleurs ? 'p-couleurs' : 'p-mots-choix');
      boite.setAttribute('role', 'radiogroup');
      nomme(boite, r.nom);
      const boutons = r.liste.map((c) => {
        const b = couleurs ? nomme(bouton('p-couleur', () => prend(c), dessin('', COCHE)), c.nom) : bouton('p-mot', () => prend(c), el('span', '', c.nom));
        if (couleurs) { b.style.setProperty('--teinte', c.couleur); b.classList.toggle('p-claire', clarte(c.couleur) > 0.55); }
        b.setAttribute('role', 'radio');
        return b;
      });
      const marque = () => r.liste.forEach((c, i) => {
        boutons[i].setAttribute('aria-checked', c.id === perso[r.id]);
        if (dit && c.id === perso[r.id]) dit.textContent = c.nom;
      });
      function prend(c) {
        if (perso[r.id] === c.id) return;
        if (r.id === 'cheveux') coiffe = true;
        const coiffure = r.id === 'genre' && !coiffe && COIFFURES[c.id] ? { cheveux: COIFFURES[c.id] } : null;
        perso = valide({ ...perso, ...coiffure, [r.id]: c.id, nom: perso.nom });
        change();
        if (r.id === 'race') montreApparence(); else marque();
      }
      marque();
      boite.append(...boutons);
      // un titre pour nommer la couleur choisie, ou une seconde liste ; pour la première, l'onglet dit déjà tout
      return dit || r !== groupe.rubriques[0] ? [el('p', 'p-legende', `${r.nom} `, dit || ''), boite] : [boite];
    }
    feuille.replaceChildren(el('div', 'p-onglets', rail, ...fleches), choix);
    peint();
    bords();
  }

  // ───────── Avancer, reculer ─────────
  function montre(e) {
    etape = e;
    deLoin = false;
    ecran.section.dataset.etape = e;
    titre.textContent = 'Choisis ta classe';
    suite.textContent = e === 'classe' ? 'Continuer' : premier ? 'Rejoindre le Guet' : 'C’est bien moi';
    if (e === 'classe') montreClasse(); else montreApparence();
    cadre();
  }
  function avance() {
    if (etape === 'classe') { montre('apparence'); return; }
    const propre = nettoieNom(nom.value);
    if (!propre) {
      dis(ecran.section, 'Il te faut un nom');
      plaque.classList.remove('p-manque'); void plaque.offsetWidth; plaque.classList.add('p-manque');
      nom.focus({ preventScroll: true });
      return;
    }
    perso.nom = nom.value = propre;
    on.surFini?.({ ...perso }, classe);
  }
  function recule() {
    if (etape === 'apparence' && premier) montre('classe'); else on.surAnnule?.();
  }
  function tire() {
    const garde = perso.race;
    coiffe = true;
    perso = valide({ ...hasard(rng, perso.nom), race: garde });
    // un nom proposé au passage, tant que le joueur n'a pas écrit le sien
    if (!nomDonne) nom.value = rng.pick(NOMS[perso.genre] || NOMS.homme);
    de.firstChild.animate?.([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' });
    montreApparence();
    change();
  }
  nom.addEventListener('input', () => { nomDonne = !!nom.value.trim(); });
  nom.addEventListener('keydown', (e) => { if (e.key === 'Enter') nom.blur(); });
  nom.addEventListener('blur', () => { nom.value = nettoieNom(nom.value); });

  return {
    /** premier : nouveau personnage (classe, apparence, nom). Sinon on retouche l'apparence d'un personnage existant. */
    ouvre({ perso: p, classe: c = 'soldat', premier: neuf = true } = {}) {
      perso = valide(p || personnageParDefaut());
      classe = c;
      premier = neuf;
      groupe = null;
      cadreActuel = '';
      nomDonne = coiffe = !neuf;
      nom.value = neuf ? '' : perso.nom;
      ecran.ouvre();
      change();
      montre(neuf ? 'classe' : 'apparence');
    },
    ferme: ecran.ferme,
    zone: () => rectangle(vitrine),
    /** Bouton « retour » du téléphone. */
    retour() { recule(); return true; },
    get ouvert() { return ecran.ouvert; },
    dispose() { veille?.disconnect(); ecran.dispose(); },
  };
}

/** Fait glisser une liste horizontale pour que l'élément choisi soit au milieu. */
function auMilieu(boite, e, sec = false) {
  if (e) boite.scrollTo({ left: e.offsetLeft - (boite.clientWidth - e.offsetWidth) / 2, behavior: sec ? 'auto' : 'smooth' });
}
const clarte = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };

const trait = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FLECHE = trait('M14.5 5L7.5 12L14.5 19');
const FLECHE_DROITE = trait('M9.5 5L16.5 12L9.5 19');
const COCHE = trait('M5.5 12.5L10 17L18.5 7.5');
const LOUPE = trait('M10.5 4.5A6 6 0 1 1 10.5 16.5A6 6 0 0 1 10.5 4.5ZM15 15L20 20');
const PLUME = trait('M4 20L8.5 19L19.5 8L16 4.5L5 15.5ZM13.5 7L17 10.5');
const DE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L20.5 7V17L12 21.5L3.5 17V7Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M3.5 7L12 11.5L20.5 7M12 11.5V21.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><g fill="currentColor"><ellipse cx="12" cy="7" rx="1.7" ry="1.1"/><circle cx="6.6" cy="12.2" r="1.2"/><circle cx="9.2" cy="16.6" r="1.2"/><circle cx="16.3" cy="14.3" r="1.3"/></g></svg>';
