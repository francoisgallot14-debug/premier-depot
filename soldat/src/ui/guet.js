// Le Guet à l'écran : la page « Le Guet » du journal (grade, renommée, choix du Bras droit, qui veille où), le brevet donné par Brune,
// et la petite feuille d'un relais. Tout est lu dans core/camp.js et core/grades.js : ici, on montre et on demande.
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher } from './menu.js';
import { veille } from './fantomes.js';

const CHARGE = 'Ta charge', GAIN = 'Ce que tu gagnes';
/** « Odon, Ysolde et le petit Luc » */
const liste = (l) => l.map((t, i) => (!i ? t : i < l.length - 1 ? `, ${t}` : ` et ${t}`)).join('');
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);

// ───────────────────────── La feuille d'un relais ─────────────────────────
/**
 * Ce qu'il y a là, et un à cinq choix. C'est un écran comme les autres (section.ecran), qui se montre tout seul (classe « ouvert »).
 * Le jeu s'arrête derrière (ARRETE, dans ui.js) : ce qu'on y fait n'est annoncé qu'une fois la feuille refermée.
 *
 *   const relais = createRelais({ regles: R, surFerme: () => {…}, dit });
 *   root.append(relais.element);
 *   relais.ouvre(state, id)   sur l'événement relais_ouvre. Rend false (et n'ouvre rien) si ce relais ne sert pas encore.
 *   relais.ferme()            la referme. surFerme est appelé à chaque fermeture, une seule fois, quelle qu'en soit la cause.
 *   relais.ouvert             est-elle à l'écran ?
 *   relais.retour()           bouton « retour » du téléphone : true si elle était là (elle se ferme).
 *   relais.principal          le bouton que la touche Entrée appuie.
 *
 * @param {{ regles: object, surFerme?: () => void, dit?: (t:string) => void }} o  dit : la petite phrase du jeu, si un choix est refusé
 */
export function createRelais({ regles: R, surFerme = () => {}, dit = () => {} }) {
  const element = el('section', 'ecran relais', { role: 'dialog', 'aria-label': 'Relais' });
  const feuille = el('div', 'parole', {}, '<div class="parole-portrait"><span></span></div><header><b></b><small></small></header><div class="parole-corps"><p class="relais-mot"></p><div class="choix-quetes"></div></div><footer></footer>');
  const dessin = un(feuille, '.parole-portrait span'), nom = un(feuille, 'header b'), role = un(feuille, 'header small'), mot = un(feuille, '.relais-mot'), boite = un(feuille, '.choix-quetes');
  const croix = bouton('rond parole-fermer', 'Fermer', icones.iconeFermer()), fermer = bouton('papier-btn', 'Fermer', '<span>Fermer</span>');
  feuille.append(croix);
  un(feuille, 'footer').append(fermer);
  element.append(feuille);
  let ouvert = false, principal = null;
  auToucher(croix, ferme);
  auToucher(fermer, ferme);
  let pose = false;
  element.addEventListener('pointerdown', (ev) => { pose = ev.target === element; });
  element.addEventListener('pointerup', (ev) => { if (pose && ev.target === element) ferme(); });       // toucher à côté : on s'en va

  function ferme() {
    if (!ouvert) return;
    ouvert = false; principal = null;
    element.classList.remove('ouvert');
    surFerme();
  }
  const DESSINS = { planter: 'planter', reprendre: 'ramasser', rappeler: 'refuge' };
  function montre(state, c) {
    const seul = c.qui && c.qui !== 'lanterne' && R.PNJS[c.qui];
    element.dataset.etat = seul ? 'garde' : c.qui ? 'allume' : 'eteint';
    dessin.innerHTML = icones.icone('lanterne');
    nom.textContent = c.nom;
    role.textContent = seul ? `${seul.nom} veille ici` : c.qui ? 'Ta lanterne brûle ici' : 'Un vieux poteau, sans lanterne';
    mot.textContent = c.qui ? '' : c.reste > 1 ? `Il te reste ${c.reste}${nb}lanternes.` : c.reste ? 'C’est ta dernière lanterne.' : 'Tes trois lanternes sont déjà plantées. Va en reprendre une, et reviens.';
    boite.replaceChildren(...c.choix.map((o) => {
      const b = bouton('choix-quete', o.texte, `<i>${icones.icone(DESSINS[o.code] || 'oeil')}</i><span><b>${propre(o.texte)}</b><small>${propre(o.detail)}</small></span>`);
      auToucher(b, () => {
        const r = R.agitRelais(state, c.id, o.code), suite = r.ok && o.code === 'planter' && R.choixRelais(state, c.id);
        if (!r.ok) dit(r.reason || 'Ce n’est plus possible');
        // la lanterne brûle : si l'on peut y poster quelqu'un, on le propose tout de suite ; sinon, c'est fini
        if (suite && suite.choix.length > 1) { montre(state, suite); veille(feuille, 400); } else ferme();
      });
      return b;
    }));
    principal = boite.firstChild || fermer;
  }
  return {
    element, ferme,
    get ouvert() { return ouvert; },
    get principal() { return principal; },
    ouvre(state, id) {
      const c = R.choixRelais(state, id);
      if (!c) return false;
      montre(state, c);
      ouvert = true;
      element.classList.add('ouvert');
      veille(element, 300);
      return true;
    },
    retour() { if (!ouvert) return false; ferme(); return true; },
  };
}

// ───────────────────────── Le brevet ─────────────────────────
/** Le nouveau grade, une fois que Brune a parlé : { rang, nom, charge, avantage } (voir dialogue() dans core/monde.js). */
export const brevet = (R, state, p) => `<div class="brevet" style="--c:${couleurCamp(R, state)}">${fanion(R.GRADES[p.rang].id)}<p class="brevet-sur">${propre(state.perso?.nom || 'Recrue')}, te voilà</p><h3>${propre(p.nom)} du Guet</h3>
  <dl><dt>${CHARGE}</dt><dd>${propre(p.charge)}</dd><dt>${GAIN}</dt><dd>${propre(p.avantage)}</dd></dl></div>`;

const couleurCamp = (R, state) => (R.COULEURS.find((c) => c.id === state.camp.couleur) || R.COULEURS[0]).hex;
/** L'insigne cousu sur un fanion à la couleur du camp (--c). */
const fanion = (grade) => `<i class="fanion">${icones.insigne(grade)}</i>`;

// ───────────────────────── La page du journal ─────────────────────────
/**
 * @param {object} R les règles ; @param {object} state ; @param {() => void} refait à appeler quand un choix a changé la page
 * @param {boolean} [debout] une seule colonne ; couché, un Bras droit a ses choix à gauche ; à droite son grade, puis qui veille où, puis l'échelle : tout ce qui compte se voit sans défiler
 * @returns {[HTMLElement, HTMLElement]} où on en est (et ce qu'on décide), puis les six grades
 */
export function pageGuet(R, state, refait, debout = true) {
  const g = R.etatCamp(state), rang = g.grade.rang, page = el('div', 'guet', { style: `--c:${couleurCamp(R, state)}` });
  const reste = Math.max(0, g.a - g.renom), part = g.suivant ? Math.min(1, (g.renom - g.de) / (g.a - g.de)) : 1;
  const fin = g.manque && `${g.manque[0].toLowerCase()}${g.manque.slice(1)}`;
  const suite = g.prete ? `${R.vaVoir('brune')}. Elle a quelque chose à te dire.`
    : !g.suivant ? 'Il n’y a pas de plus haut grade. Brune fait semblant de ne pas s’en vexer.'
      : reste && fin ? `Il te manque ${reste} de renommée, et il faut ${fin}.` : reste ? `Il te manque ${reste} de renommée. Rends des quêtes${rang ? ', les petites aussi' : ''}.` : `Il ne reste qu’à ${fin}.`;
  page.append(el('div', 'guet-tete', {}, `${fanion(g.grade.id)}<div><small>Ton grade</small><h3>${propre(g.grade.nom)}</h3></div>
    <div class="renom"><p><span><b>${g.renom}</b> de renommée</span>${g.suivant ? `<span>${propre(g.suivant.nom)}${nb}: <b>${g.a}</b></span>` : ''}</p><div class="renom-barre" role="progressbar" aria-label="Renommée" aria-valuemin="${g.de}" aria-valuemax="${g.a}" aria-valuenow="${g.renom}"><i style="width:${Math.round(part * 100)}%"></i></div></div>
    <p class="guet-suite${g.prete ? ' prete' : ''}">${g.prete ? `<i>${icones.flamme('bleue')}</i>` : ''}<span>${propre(suite)}</span></p>`));
  if (rang >= 4) page.append(choix(R, state, refait));
  const serre = !debout && rang >= 4, grades = echelle(R, rang, serre);
  if (serre) grades.firstChild.after(veilleurs(R, state)); else if (rang >= 2) page.append(veilleurs(R, state));
  return [page, grades];
}

/** Les six grades : ceux qu'on a, le prochain ; des autres, seulement le nom. `dabord` : le nôtre passe devant, à part ; à sa place dans l'échelle, il ne reste que son nom. */
function echelle(R, rang, dabord = false) {
  const ligne = (g, seul = false) => {
    const quoi = g.rang === rang ? 'actuel' : g.rang < rang ? 'gagne' : g.rang === rang + 1 ? 'prochain' : 'cache', dit = quoi !== 'cache' && !seul;
    return `<li class="${seul ? 'gagne' : quoi}"><i>${icones.insigne(dit || seul ? g.id : '')}</i><div><b>${propre(g.nom)}${quoi === 'actuel' ? '<em>c’est toi</em>' : quoi === 'prochain' ? '<em>ensuite</em>' : ''}</b>${dit ? `<p><strong>${CHARGE}${nb}:</strong> ${propre(g.charge)}</p><p class="avantage"><strong>${GAIN}${nb}:</strong> ${propre(g.avantage)}</p>` : ''}</div></li>`;
  };
  return el('div', 'guet', {}, `${dabord ? `<ol class="echelle">${ligne(R.GRADES[rang])}</ol>` : ''}<h4>Les grades du Guet</h4><ol class="echelle">${R.GRADES.map((g) => ligne(g, dabord && g.rang === rang)).join('')}</ol>`);
}

/** Bras droit : les couleurs du camp, et de quoi sont faits ses remparts. */
function choix(R, state, refait) {
  const c = state.camp, e = el('div', 'guet-choix'), debout = state.quetes.faites.includes('g5');
  const rangee = (quoi, titre, cls, options) => {
    const r = el('div', cls, { role: 'radiogroup', 'aria-label': titre });
    r.append(...options.map(([id, nom, html, style]) => {
      const b = bouton('', nom, html);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(c[quoi] === id));
      if (style) b.style.setProperty('--c', style);
      auToucher(b, () => { if (c[quoi] !== id && R.choisitCamp(state, quoi, id).ok) refait(); });
      return b;
    }));
    return r;
  };
  const couleur = R.COULEURS.find((x) => x.id === c.couleur);
  e.append(el('h4', '', {}, `Les couleurs du camp<small>${propre(couleur?.nom)}</small>`), rangee('couleur', 'Les couleurs du camp', 'couleurs', R.COULEURS.map((x) => [x.id, x.nom, `<i></i><u>${icones.icone('coche')}</u>`, x.hex])),
    el('h4', '', {}, 'Les remparts'), rangee('rempart', 'Les remparts', 'remparts', R.REMPARTS.map((x) => [x.id, x.nom, `<i>${icones.mur(x.id)}</i><span><b>${propre(x.nom)}</b><small>${propre(x.dit)}</small></span>`])),
    el('p', `guet-note${debout ? ' sue' : ''}`, {}, debout ? 'Tu peux changer d’avis quand tu veux : au camp, ça se voit tout de suite.' : 'Tu peux changer d’avis quand tu veux. Les bannières changent tout de suite, les remparts quand ils seront debout.'));
  return e;
}

/** Les lanternes plantées, et qui veille à côté. On est peut-être loin de la forêt : on lit le camp, pas la carte du moment. */
function veilleurs(R, state) {
  const { relais, grade } = state.camp, plantees = Object.keys(relais), reste = R.CAMP.lanternes - plantees.length, nomme = (id) => R.quiCest(id);
  const lignes = R.ZONES.foret.relais.filter((r) => relais[r.id]).map((r) => {
    const seul = relais[r.id] !== 'lanterne';
    return `<li><i>${icones.icone('lanterne')}</i><span><b>${propre(r.nom)}</b><small>${propre(seul ? `${majuscule(nomme(relais[r.id]))} y veille` : 'Une lanterne, personne à côté')}</small></span></li>`;
  });
  const libres = grade >= 3 ? R.RECRUES.filter((id) => !Object.values(relais).includes(id)) : [];
  const mots = [reste ? `Il te reste ${reste}${nb}lanterne${reste > 1 ? 's' : ''} à planter. Cherche les vieux poteaux, au bord des sentiers.` : 'Tes trois lanternes sont plantées.',
    libres.length ? `${majuscule(liste(libres.map(nomme)))} ${libres.length > 1 ? 'attendent' : 'attend'} au camp. Va à un relais allumé pour y poster quelqu’un.` : ''];
  return el('div', 'guet-relais', {}, `<h4>Qui veille où</h4>${lignes.length ? `<ul>${lignes.join('')}</ul>` : ''}${mots.filter(Boolean).map((t) => `<p>${propre(t)}</p>`).join('')}`);
}
