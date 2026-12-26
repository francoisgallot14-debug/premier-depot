// La fiche du personnage : lui au milieu, ses 11 emplacements autour, son sac, et l'étiquette de l'objet touché.
// Elle montre ce que lis() donne et demande le reste (porter, retirer, jeter) : aucune règle n'est écrite ici.
import { EMPLACEMENTS, NOMS_EMPLACEMENTS, baseDe, nomObjet, avecArticle, peutPorter, scoreGlobal } from '../core/objets.js';
import { SAC, RARETES } from '../core/data.js';
import { CLASSES } from '../core/classes.js';
import { effetObjet } from '../core/niveaux.js';
import { prixDe } from '../core/argent.js';
import { PNJS } from '../core/dialogues.js';
import { effetsDits } from './effet.js';
import { icone } from './icons.js';
import { ecusson, creeEcran, creeVitrine, rectangle, el, bouton, dessin, nomme, dis, nb, quiEst } from './titre.js';

// l'arme et le bouclier ferment les colonnes, du côté de la main qui les tient
const GAUCHE = ['tete', 'epaules', 'torse', 'mains', 'arme'];
const DROITE = EMPLACEMENTS.filter((e) => !GAUCHE.includes(e));

// la rareté se lit à la couleur du bord ET au nombre de clous : 0 pour le plus courant, un de plus à chaque rang
const RANGS = Object.keys(RARETES);
const rangDe = (o) => Math.max(0, RANGS.indexOf(o?.rarete)), rareteDe = (o) => RARETES[RANGS[rangDe(o)]];
const DEUX_MAINS = { arc: 'Un arc se tient à deux mains.', baton: 'Un bâton se tient à deux mains.' };
const TRIS = [['recent', 'Récents'], ['score', 'Score'], ['type', 'Type']];

/**
 * @param {HTMLElement} root
 * @param {{
 *   lis: () => { perso, classe, niveau, xp?, xpMax?, equipement, sac, score?, pieces?, marchand?, grade?, prix? },   score : la puissance affichée ; marchand : qui achète dans cette zone ; grade : son rang au Guet ; prix(objet) : ce qu'on lui en donne
 *   image: (objet) => Promise<string>,
 *   surEquipe: (uid) => {ok, reason?}, surRetire: (emplacement) => {ok, reason?}, surJette: (uid) => {ok, reason?},
 *   surTourne?: (dx) => void, surZoom?: (f) => void, surZone?: ({x,y,w,h}) => void, surFerme: () => void, surApparence?: () => void,
 * }} on
 */
export function createFiche(root, on) {
  const ecran = creeEcran(root, 'fiche', 'Ta fiche', () => retour());
  const { section } = ecran, vitrine = creeVitrine(on);

  // ───────── L'en-tête ─────────
  const blason = el('i', 'p-dessin p-blason'), nom = el('b', 'p-nom'), etat = el('span', 'p-etat'), plein = el('i', ''), jauge = el('span', 'p-xp', plein);
  const apparence = nomme(bouton('p-rond', () => on.surApparence(), dessin('', PEIGNE)), 'Changer d’apparence');
  apparence.hidden = !on.surApparence;
  const tete = el('header', 'p-tete', blason, el('div', 'p-mots', nom, etat, jauge), apparence, nomme(bouton('p-rond', () => sort(), dessin('', CROIX)), 'Fermer'));

  // ───────── Les emplacements et le sac ─────────
  const cases = {}, puissance = el('b', '');
  const colonne = (liste) => el('div', 'p-colonne', ...liste.map((e) => {
    cases[e] = creeCase(`p-case p-${e}`, () => montreEmplacement(e));
    cases[e].b.prepend(dessin('p-ombre', SILHOUETTES[e] || ''));
    return cases[e].b;
  }));
  const corps = el('div', 'p-corps-zone', colonne(GAUCHE), el('div', 'p-centre', vitrine, el('p', 'p-socle', 'Puissance ', puissance)), colonne(DROITE));
  const compte = el('span', 'p-compte'), bourse = el('span', 'p-bourse'), vivres = el('span', 'p-bourse'), poches = el('div', 'p-poches'), etiquette = el('div', 'p-etiquette');
  const tris = TRIS.map(([id, t]) => { const b = bouton('', () => { tri = id; rafraichis(); }, t); b.setAttribute('role', 'radio'); return [id, b]; });
  const choixTri = nomme(el('div', 'p-tris', ...tris.map(([, b]) => b)), 'Ranger le sac par');
  choixTri.setAttribute('role', 'radiogroup');
  const places = Array.from({ length: SAC.places }, (_, i) => creeCase('p-case p-poche', () => { const o = range[i]; if (o) montreObjet(o); else ferme(); }));
  poches.append(...places.map((p) => p.b));
  const sac = el('div', 'p-sac p-cuir', el('div', 'p-sac-tete', el('h2', '', 'Sac'), compte, bourse, vivres, choixTri), poches);
  etiquette.hidden = true;
  etiquette.setAttribute('role', 'dialog');
  section.append(tete, corps, sac, etiquette);

  let tri = 'recent', range = [], vu = null, vuPar = '', choisi = null, lu = null;
  const demandes = new WeakMap();        // la dernière demande de chaque case : une réponse en retard ne compte plus
  const image = (img, o) => {
    const cle = `${o.base}|${o.rarete || ''}`;
    if (img.dataset.cle === cle) return;
    img.dataset.cle = cle;
    const moi = {};
    demandes.set(img, moi);
    img.classList.remove('p-la');
    Promise.resolve(on.image?.(o)).then((url) => { if (url && img.dataset.cle === cle && demandes.get(img) === moi) { img.src = url; img.classList.add('p-la'); } }).catch(() => { if (demandes.get(img) === moi) img.dataset.cle = ''; });      // ratée : on pourra la redemander
  };
  /** Pourquoi cette classe ne peut pas porter cet objet, ou null. */
  const interdit = (o) => (peutPorter(lu.classe, o) ? null : `Réservé ${baseDe(o).classes.map((c) => `au ${CLASSES[c].nom.toLowerCase()}`).join(' et ')}`);
  /** Un arc ou un bâton prend les deux mains : la place du bouclier est fermée. */
  const fermee = (e) => (e === 'bouclier' && !CLASSES[lu.classe].bouclier ? DEUX_MAINS[CLASSES[lu.classe].arme] : null);
  /** Ce que l'objet apporte par rapport à ce qui est porté. */
  const ecart = (o) => o.score - (lu.equipement[baseDe(o)?.emplacement]?.score || 0);

  function creeCase(cls, f) {
    const b = bouton(cls, f), img = el('img', ''), score = el('b', 'p-score'), mieux = el('i', 'p-mieux'), clous = el('i', 'p-clous');
    img.alt = '';
    b.append(img, clous, score, mieux);
    return {
      b,
      met(o, { sac: duSac, libelle = '' } = {}) {
        b.classList.toggle('p-vide', !o);
        b.style.setProperty('--r', o ? rareteDe(o).couleur : '');
        if (!o) { img.removeAttribute('src'); img.dataset.cle = ''; img.classList.remove('p-la'); score.textContent = mieux.textContent = clous.textContent = ''; b.classList.remove('p-non', 'p-neuf'); nomme(b, libelle || 'Place libre'); return; }
        const non = duSac && interdit(o), d = duSac && !non ? ecart(o) : 0;
        image(img, o);
        score.textContent = o.score;
        mieux.textContent = d > 0 ? '▲' : '';
        clous.textContent = '•'.repeat(rangDe(o));
        b.classList.toggle('p-non', !!non);
        b.classList.toggle('p-neuf', !!duSac && vu != null && o.uid > vu);
        nomme(b, `${libelle}${nomObjet(o)}, ${rareteDe(o).nom.toLowerCase()}, score ${o.score}${non ? ', impossible à porter' : d > 0 ? `, mieux de ${d}` : ''}`);
      },
    };
  }

  function rafraichis() {
    lu = on.lis();
    const { perso, classe, xp, xpMax, equipement } = lu;
    if (vuPar !== perso.nom + classe) vu = null;                                  // un autre personnage : rien n'est « nouveau »
    if (blason.dataset.id !== classe) {
      blason.dataset.id = classe;
      blason.innerHTML = ecusson(classe);
      cases.arme.b.firstChild.innerHTML = SILHOUETTES[`arme_${classe}`] || SILHOUETTES.arme;
    }
    nom.textContent = perso.nom;
    etat.textContent = quiEst(lu);
    jauge.hidden = !(xpMax > 0);
    if (xpMax > 0) { plein.style.transform = `scaleX(${Math.min(1, xp / xpMax)})`; jauge.title = `${xp} / ${xpMax}`; }
    puissance.textContent = lu.score ?? scoreGlobal(equipement);
    for (const e of EMPLACEMENTS) {
      const clos = fermee(e);
      cases[e].b.classList.toggle('p-clos', !!clos && !equipement[e]);
      cases[e].met(equipement[e], { libelle: `${NOMS_EMPLACEMENTS[e]} : ${equipement[e] ? '' : 'rien'}` });
    }
    range = [...lu.sac].sort((a, b) => (tri === 'score' ? b.score - a.score : tri === 'type' ? EMPLACEMENTS.indexOf(baseDe(a)?.emplacement) - EMPLACEMENTS.indexOf(baseDe(b)?.emplacement) || b.score - a.score : 0) || b.uid - a.uid);
    places.forEach((p, i) => p.met(range[i] || null, { sac: true }));
    compte.textContent = `${lu.sac.length}${nb}/${nb}${SAC.places}`;
    bourse.replaceChildren(dessin('', icone('pieces')), nombre(lu.pieces || 0));
    nomme(bourse, `${nombre(lu.pieces || 0)} pièces`);
    vivres.replaceChildren(dessin('', icone('repas')), nombre(lu.repas || 0));
    nomme(vivres, `${lu.repas || 0} repas`);
    compte.classList.toggle('p-plein', lu.sac.length >= SAC.places);
    for (const [id, b] of tris) b.setAttribute('aria-checked', id === tri);
    marque();
  }
  function marque() {
    for (const e of EMPLACEMENTS) cases[e].b.classList.toggle('p-choisie', choisi === e);
    places.forEach((p, i) => p.b.classList.toggle('p-choisie', !!range[i] && choisi === range[i].uid));
  }

  // ───────── L'étiquette : toujours du côté opposé au doigt, pour pouvoir toucher l'objet suivant ─────────
  function ouvreEtiquette(cote, ...contenu) {
    etiquette.className = `p-etiquette p-sur-${cote}`;
    etiquette.replaceChildren(el('div', 'p-papier', nomme(bouton('p-rond p-fermer', () => ferme(), dessin('', CROIX)), 'Fermer'), ...contenu));
    etiquette.hidden = false;
    marque();
  }
  function ferme() { choisi = null; etiquette.hidden = true; marque(); }
  function entete(o) {
    const base = baseDe(o), v = creeCase('p-case p-vue');
    v.met(o);
    v.b.disabled = true;
    const e = el('div', 'p-objet', v.b, el('div', '', el('h3', '', nomObjet(o)), el('p', 'p-genre', el('b', '', rareteDe(o).nom), ` · ${NOMS_EMPLACEMENTS[base.emplacement]}`), el('p', 'p-ambiance', base.texte)));
    e.style.setProperty('--r', rareteDe(o).couleur);
    return e;
  }
  /** Le résultat d'une action du jeu : on redessine, ou on dit pourquoi elle est refusée. */
  function fait(r, mot) {
    if (r && r.ok === false) { dis(section, r.reason || 'Impossible pour l’instant'); return false; }
    ferme();
    rafraichis();
    if (mot) dis(section, mot);
    return true;
  }

  /** Ce que ça change pour de vrai : « Dégâts +8 % · Vie +30 ». */
  const effets = (e) => el('p', 'p-effets', ...effetsDits(e).map((x) => el('span', '', `${x.nom} `, el('b', x.sens > 0 ? 'p-gagne' : x.sens < 0 ? 'p-perd' : '', x.valeur))));
  /** Ce que donne la pièce portée ici : l'inverse de ce qu'on perdrait à l'enlever. */
  const apport = (e) => { const p = effetObjet(lu, null, e); return { degats: 1 / (1 + p.degats) - 1, vie: -p.vie }; };

  function montreObjet(o) {
    choisi = o.uid;
    const { emplacement } = baseDe(o), porte = lu.equipement[emplacement], d = ecart(o), non = interdit(o), prix = (lu.prix || prixDe)(o);
    const porter = bouton('p-gros', () => {
      if (!fait(on.surEquipe(o.uid))) return;
      cases[emplacement].b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
    }, 'Porter');
    const jette = () => fait(on.surJette(o.uid), `${majuscule(avecArticle(o, true))}${nb}: jeté${baseDe(o).genre === 'f' ? 'e' : ''}${baseDe(o).pluriel ? 's' : ''}`);
    const precieux = rangDe(o) >= RANGS.indexOf('rare') || (d > 0 && !non);
    const jeter = bouton('p-encre', () => (precieux ? f.classList.add('p-sur') : jette()), 'Jeter');
    const f = el('div', 'p-actions', el('div', 'p-rang', jeter, non ? null : porter),
      el('div', 'p-rang p-question', el('p', '', `Jeter ${avecArticle(o, true)} pour de bon${nb}?`), bouton('p-encre', () => f.classList.remove('p-sur'), 'Garder'), bouton('p-encre p-rouge', jette, 'Jeter')));
    ouvreEtiquette('corps', entete(o),
      non ? el('p', 'p-refus', dessin('', BARRE), non)
        : el('div', 'p-compare',
          el('span', 'p-chiffre', el('small', '', 'Score'), el('b', '', o.score)),
          el('span', `p-ecart ${sens(d)}`, signe(d)),
          el('span', 'p-contre', el('small', '', porte ? 'Tu portes' : 'Tu ne portes rien ici'), porte ? el('span', '', nomObjet(porte)) : null),
          porte ? el('b', 'p-porte', porte.score) : null),
      el('div', 'p-suite', non ? null : effets(effetObjet(lu, o)),
        el('p', 'p-prix', dessin('', icone('pieces')), el('span', '', el('span', 'p-chez', 'Vaut '), nombre(prix), el('span', 'p-unite', `${nb}pièce${prix > 1 ? 's' : ''}`), lu.marchand ? el('span', 'p-chez', ` chez ${PNJS[lu.marchand].nom}`) : null))),
      f);
  }

  function montreEmplacement(e) {
    choisi = e;
    const o = lu.equipement[e], clos = fermee(e);
    const mieux = range.filter((x) => baseDe(x)?.emplacement === e && !interdit(x)).sort((a, b) => b.score - a.score);
    const rang = el('div', 'p-candidats', ...mieux.map((x) => {
      const c = creeCase('p-case', () => montreObjet(x)), d = ecart(x);
      c.met(x);
      return el('span', '', c.b, el('b', sens(d), signe(d)));
    }));
    ouvreEtiquette('sac',
      o ? entete(o) : el('div', 'p-objet p-rien', el('div', '', el('h3', '', NOMS_EMPLACEMENTS[e]), el('p', 'p-ambiance', clos || 'Tu ne portes rien ici.'))),
      o ? el('div', 'p-compare', el('span', 'p-chiffre', el('small', '', 'Score'), el('b', '', o.score)), el('span', 'p-contre', el('small', '', 'Ce que tu y gagnes'), effets(apport(e))), bouton('p-encre', () => fait(on.surRetire(e)), 'Retirer')) : null,
      clos ? null : el('p', 'p-petit-titre', mieux.length ? 'Dans ton sac, pour ici' : 'Rien d’autre pour ici dans ton sac.'),
      mieux.length ? rang : null);
  }

  // ───────── Ouvrir, fermer ─────────
  function referme() {
    ferme();
    if (!ecran.ouvert) return;
    vu = Math.max(0, ...lu.sac.map((o) => o.uid), ...Object.values(lu.equipement).map((o) => o?.uid || 0));   // ce qui viendra après aura un point « nouveau »
    vuPar = lu.perso.nom + lu.classe;
    ecran.ferme();
  }
  function sort() { referme(); on.surFerme?.(); }
  function retour() { if (etiquette.hidden) sort(); else ferme(); return true; }

  return {
    ouvre() { rafraichis(); ferme(); poches.scrollTop = 0; ecran.ouvre(); },
    ferme: referme,
    rafraichis() { if (ecran.ouvert) { rafraichis(); if (typeof choisi === 'number' && !range.some((o) => o.uid === choisi)) ferme(); } },
    /** La carte graphique a perdu ses images : redemande celles qui manquent. */
    images() {
      for (const img of section.querySelectorAll('img[data-cle]:not(.p-la)')) img.dataset.cle = '';
      if (ecran.ouvert) rafraichis();
    },
    zone: () => rectangle(vitrine),
    retour,
    get ouvert() { return ecran.ouvert; },
    dispose: ecran.dispose,
  };
}

// l'écart se lit au signe et au nombre ; la couleur ne fait que le répéter
const signe = (d) => (d > 0 ? `▲${nb}${d}` : d < 0 ? `▼${nb}${-d}` : '=');
const sens = (d) => (d > 0 ? 'p-plus' : d < 0 ? 'p-moins' : '');
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, nb);
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);

// ───────── Dessins : la place vide de chaque pièce, en creux dans le cuir ─────────
const forme = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
const SILHOUETTES = {
  tete: forme('M6 18C5 9 10 4 16 4S27 9 26 18L25 26L20 29V20.5L24 17.5V15H8V17.5L12 20.5V29L7 26Z'),
  cou: forme('M7 7C8 13 11.5 15.5 16 15.5S24 13 25 7L28.5 9.5C28 18 23 23 18 24L16 28L14 24C9 23 4 18 3.5 9.5Z'),
  epaules: forme('M2 21C1.5 12 6 7 13.5 8L14.5 14L12 15.5L12.5 19C9 17.5 5 18.5 2 21ZM30 21C30.5 12 26 7 18.5 8L17.5 14L20 15.5L19.5 19C23 17.5 27 18.5 30 21Z'),
  dos: forme('M12.5 3H19.5L21.5 6.5L29.5 28C26 30 23 27 19.8 29.2C17.5 30.6 14.5 30.6 12.2 29.2C9 27 6 30 2.5 28L10.5 6.5ZM12.2 10L8.6 25.6L10 26L13.6 10ZM19.8 10L23.4 25.6L22 26L18.4 10Z'),
  torse: forme('M8 5L12.5 6.5C14 9 18 9 19.5 6.5L24 5L29 11L25.5 15.5V26.5C19.5 29 12.5 29 6.5 26.5V15.5L3 11ZM15.2 12.5V25H16.8V12.5Z'),
  mains: forme('M10 29V16L8 9.5C7.6 7.7 10 7 10.7 8.8L12.3 13V5.5C12.3 3.6 15 3.6 15 5.5V12H15.7V4.7C15.7 2.8 18.4 2.8 18.4 4.7V12.4H19.1V6.5C19.1 4.7 21.7 4.7 21.7 6.5V17L24 14C25.3 12.5 27.5 14 26.5 15.8L22 23V29ZM10 24.5V26H22V24.5Z'),
  taille: forme('M2 11.5H9V9.5H20V11.5H30V20.5H20V22.5H9V20.5H2ZM11.5 12V20H17.5V12ZM13.5 14.5H15.5V17.5H13.5ZM23 15H24.5V17H23ZM26.5 15H28V17H26.5Z'),
  jambes: forme('M8 3H24V6.5H8ZM8 8H24L26.5 29H18.5L16 14L13.5 29H5.5Z'),
  pieds: forme('M9 3.5H20V7H9ZM9.5 8.5H19.5L20 17C22.5 19.5 28 19.5 29 25V28H9Z'),
  arme: forme('M16 1L18.7 5V20H13.3V5ZM9.5 20.5H22.5V23H9.5ZM14.7 23.5H17.3V28.5H14.7ZM14 29H18V31H14Z'),
  arme_rodeur: forme('M9 1C25 5 26 27 9 31L8 29.2C21 25 21 7 8 2.8ZM8 2L9.2 2.5V29.5L8 30ZM3 15.2H25V13L30 16L25 19V16.8H3Z'),
  arme_mage: forme('M14.7 31V13C14.7 9 18.6 8.5 18.6 5.8C18.6 3.6 15.5 3.3 14.3 5.3L12 4C14 0 21.3 0.8 21.3 5.8C21.3 9.8 17.4 10 17.4 13V31ZM12.7 7A2.7 2.7 0 1 1 12.690 7Z'),
  bouclier: forme('M16 3C20 6 24 7 28 6.5C29 18 25 25 16 29.5C7 25 3 18 4 6.5C8 7 12 6 16 3ZM15 9V22.5H17V9Z'),
};
const CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
const BARRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M6 6L18 18" stroke="currentColor" stroke-width="2.6"/></svg>';
const PEIGNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-38 12 12)" stroke="currentColor" stroke-linecap="round"><path d="M2 8.5H22" stroke-width="5"/><path d="M3.2 11V18M6.7 11V17M10.2 11V17M13.7 11V17M17.2 11V17M20.8 11V18" stroke-width="1.9"/></g></svg>';
