// Parler à quelqu'un : une feuille au bas de l'écran, une réplique à la fois, puis on accepte, on rend ou on s'en va.
// Le monde continue pendant ce temps : si on nous attaque, ui.js referme la feuille.
// Une personne par refuge rachète aussi ce qu'il y a dans le sac (core/argent.js) : on coche, on voit la somme, on vend. Elle vend à manger.
// Et la sergente Brune donne les grades du Guet (core/grades.js) : elle parle, on reçoit son brevet, puis la conversation reprend.
// Lit : dialogue(state, pnj) de core/monde.js (ce qu'il a à dire), puis core/quetes.js (textesDe, butsDe, recompenseDe, prendQuete, rendQuete).
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher, resteABas } from './menu.js';
import { veille } from './fantomes.js';
import { cadeaux, conseil } from './journal.js';
import { effetsDits } from './effet.js';
import { gainDe } from './annonces.js';
import { brevet } from './guet.js';

/** Pose une image qui peut arriver plus tard (adresse, ou promesse d'adresse). */
export function image(e, source) {
  if (!source) return;
  const met = (url) => { if (url) { const i = new Image(); i.alt = ''; i.src = url; e.replaceChildren(i); e.classList.add('photo'); } };
  if (typeof source.then === 'function') source.then(met, () => {}); else met(source);
}

export function createDialogue({ regles: R, on, dit, reduit, surFini }) {
  const e = el('section', 'ecran dialogue', { role: 'dialog', 'aria-label': 'Conversation' });
  const feuille = el('div', 'parole', {}, '<div class="parole-portrait"><span></span></div><header><b></b><small></small></header><div class="parole-corps"></div><footer></footer>');
  const portrait = un(feuille, '.parole-portrait span'), nom = un(feuille, 'header b'), role = un(feuille, 'header small'), corps = un(feuille, '.parole-corps'), pied = un(feuille, 'footer');
  const fermer = bouton('rond parole-fermer', 'Au revoir', icones.iconeFermer());
  feuille.append(fermer);
  e.append(feuille);
  let etat = null, pnj = '', ouvert = false, avance = null, principal = null, achete = false;

  auToucher(fermer, ferme);
  // toucher la feuille n'importe où passe à la réplique suivante
  let pose = null;
  e.addEventListener('pointerdown', (ev) => { pose = ev.target.closest('button') ? null : ev.pointerId; });
  e.addEventListener('pointerup', (ev) => { if (pose === ev.pointerId && !ev.target.closest('button')) { if (avance) avance(); else if (!feuille.contains(ev.target)) ferme(); } pose = null; });

  function ferme() {
    if (!ouvert) return;
    ouvert = false; avance = null; principal = null;
    surFini();
  }
  /** Un bouton du bas. genre : 'plein' pour le geste principal. */
  function action(mot, f, genre = '') {
    const b = bouton(`papier-btn ${genre}`, mot, `<span>${propre(mot)}</span>`);
    auToucher(b, f);
    pied.append(b);
    if (genre === 'plein' || !principal) principal = b;
    return b;
  }
  function page(html, genre = '') {
    corps.className = `parole-corps ${genre}`;
    corps.innerHTML = html;
    corps.scrollTop = 0;
    pied.replaceChildren();
    avance = null; principal = null;
    if (!reduit) corps.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
  }

  /** Dit les répliques une à une, puis appelle `fin`. La dernière reste affichée avec `mot` (« Continuer »…) si `fin` a besoin d'un accord. */
  function parle(repliques, fin) {
    let i = 0;
    const suivante = () => {
      if (i >= repliques.length) { fin(); return; }
      const t = repliques[i++];
      page(`<p class="replique">${propre(t)}</p>`);
      avance = suivante;
      action('Continuer', suivante, 'suite');
    };
    suivante();
  }

  /** Le premier écran : ce qu'on a à se dire. `d` : voir dialogue() dans core/monde.js. */
  function accueil(d) {
    if (d.promotion) { promotion(d); return; }
    const { proposees, encours, pretes } = d, n = proposees.length + encours.length + pretes.length;
    // on nous attendait (un but de quête) : les répliques d'abord
    if (d.ecoute && d.repliques.length) { parle(d.repliques, () => { if (pretes.length || proposees.length) accueil({ ...d, repliques: [] }); else ferme(); }); return; }
    if (n === 1 && !d.tableau && !achete) { if (pretes.length) rends(pretes[0]); else if (proposees.length) propose(proposees[0]); else rappelle(encours[0], d.repliques[0]); return; }
    menu(d);
  }
  /** Un nouveau grade : elle parle, puis le brevet. Rien n'est donné avant le « merci » : si l'on s'en va, elle recommencera la prochaine fois. */
  function promotion(d) {
    parle(d.promotion.dit, () => {
      page(brevet(R, etat, d.promotion), 'remise');
      veille(pied, 500);                                 // le toucher qui a fait venir la page ne la referme pas
      action(`Merci, ${nom.textContent.split(' ').at(-1)}`, () => {
        R.promeut(etat);
        const relu = R.dialogue(etat, pnj);              // le grade a pu changer ce qu'elle propose ; ce qu'on venait écouter reste à dire
        const [histoire] = relu.proposees;
        if (d.ecoute) accueil({ ...relu, repliques: d.repliques, ecoute: d.ecoute });
        else if (!relu.ecoute && !relu.promotion && !relu.pretes.length && histoire && R.QUETES[histoire].histoire) propose(histoire);   // la suite de l'histoire s'enchaîne : on est envoyé, on ne choisit pas dans une liste
        else accueil(relu);
      }, 'plein');
    });
  }
  /** Après avoir rendu : s'il reste quelque chose de neuf à se dire, on continue ; sinon, au revoir. */
  function suite() {
    if (pnj === 'brune' && R.promotionPrete(etat)) { accueil(R.dialogue(etat, pnj)); return; }
    const { proposees, pretes, encours } = R.quetesDuPnj(etat, pnj);
    if (pretes.length || proposees.length) accueil({ proposees, pretes, encours, repliques: [], tableau: R.PNJS[pnj].tableau }); else ferme();
  }

  function menu({ proposees, encours, pretes, tableau, repliques }) {
    page(`${repliques[0] ? `<p class="replique${tableau ? ' ecrit' : ''}">${propre(repliques[0])}</p>` : ''}<div class="choix-quetes"></div>`, tableau ? 'affiches' : '');
    const boite = un(corps, '.choix-quetes');
    const ligne = (id, genre, f) => {
      const q = R.QUETES[id], c = genre === 'neuve' && conseil(R, etat, id), b = bouton(`choix-quete ${genre}`, q.titre, `<i>${icones.flamme(genre === 'prete' ? 'bleue' : genre === 'neuve' ? 'doree' : 'grise')}</i><span><b>${propre(q.titre)}</b><small>${genre === 'prete' ? 'C’est fait' : genre === 'neuve' ? (tableau ? propre(q.buts[0].texte) : 'Nouvelle quête') : 'En cours'}</small></span>${c ? `<em class="conseil" data-ecart="${c.ecart}">niv.${nb}${c.niveau}</em>` : ''}`);
      auToucher(b, () => f(id));
      boite.append(b);
      principal ||= b;
    };
    for (const id of pretes) ligne(id, 'prete', rends);
    for (const id of proposees) ligne(id, 'neuve', propose);
    for (const id of encours) ligne(id, 'encours', rappelle);
    if (achete) {
      const l = etat.sac.length;
      const affaire = (mot, dessin, sous, f) => {
        const b = bouton('choix-quete vendre', mot, `<i>${icones.icone(dessin)}</i><span><b>${mot}</b><small>${sous}</small></span>`);
        auToucher(b, () => f());
        boite.append(b);
      };
      affaire('Vendre', 'pieces', l ? `${l}${nb}objet${l > 1 ? 's' : ''} dans ton sac` : 'Ton sac est vide', etal);
      affaire('Acheter à manger', 'repas', `${prixDit()} le repas, tu en as ${etat.repas}`, cuisine);
    }
    if (!boite.children.length) boite.remove();
    action('Au revoir', ferme);
  }

  // ───────── Vendre ─────────
  const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, nb), pieces = (n) => `${nombre(n)}${nb}pièce${n > 1 ? 's' : ''}`;
  /** Le prix d'un repas : si notre grade le fait baisser, l'ancien reste, barré. */
  const prixDit = () => { const p = R.prixRepas(etat.zone, etat), sans = R.prixRepas(etat.zone); return `${p < sans ? `<s aria-label="au lieu de ${sans}">${nombre(sans)}</s> ` : ''}${pieces(p)}`; };
  /** Un objet qu'on regretterait : mieux que ce qu'on porte, ou rare. Il ne part pas sans une question. */
  const precieux = (o) => gainDe(R, etat, o) > 0 || o.rarete === 'rare' || o.rarete === 'legendaire';
  /** Le haut des deux pages : ce qu'il dit, et ce qu'on a en poche. `ecart` : ce qui vient d'y entrer ou d'en sortir. */
  const comptoir = (mot, ecart) => `<div class="etal-tete"><p class="replique">${propre(mot)}</p><p class="bourse" role="status" aria-label="Tu as ${pieces(etat.pieces)}"><i>${icones.icone('pieces')}</i><b>${nombre(etat.pieces)}</b>${ecart ? `<em class="${ecart < 0 ? 'moins' : ''}">${ecart < 0 ? '−' : '+'}${nombre(Math.abs(ecart))}</em>` : ''}</p></div>`;
  /** La table : de quoi manger, un par un ou par cinq. `depense` : ce qu'on vient de payer. */
  function cuisine(depense = 0) {
    const prix = R.prixRepas(etat.zone, etat), { max } = R.REPAS, [invite, merci] = R.PNJS[pnj].nourrit;
    page(`${comptoir(depense ? merci : invite, -depense)}<div class="table"><i>${icones.icone('repas')}</i><p><b>${etat.repas}${nb}repas</b> sur ${max}<small>Un repas rend ${Math.round(R.REPAS.part * 100)}${nb}% de ta vie en ${R.REPAS.duree}${nb}secondes, à l’arrêt et hors combat.</small></p></div>${prix < R.prixRepas(etat.zone) ? `<p class="du-guet"><i>${icones.insigne(R.GRADES[etat.camp.grade].id)}</i><span>Prix du Guet${nb}: ${prixDit()} le repas</span></p>` : ''}<p class="etal-mot" aria-live="polite"></p>`, 'vente');
    if (!depense) veille(pied, 400);                     // le deuxième toucher d'un double toucher n'achète rien
    const mot = un(corps, '.etal-mot');
    if (etat.sac.length) action('Vendre', () => etal());
    for (const n of [1, 5]) {
      const manque = prix * n - etat.pieces, plein = etat.repas + n > max;
      const b = action(`${n}${nb}repas${nb}: ${pieces(prix * n)}`, () => {
        if (plein || manque > 0) { mot.innerHTML = `<strong>${plein ? `Tu ne peux pas en porter plus de ${max}.` : `Il te manque ${pieces(manque)}.`}</strong>`; return; }
        const r = R.acheteRepas(etat, pnj, n);
        if (!r.ok) { dit(r.reason || 'Ce n’est plus possible'); ferme(); return; }
        cuisine(r.pieces);
      }, 'plein');
      b.setAttribute('aria-disabled', String(plein || manque > 0));
    }
  }
  /** L'étal : le sac, avec le prix de chaque objet. On coche, le bouton dit la somme. `vendu` : ce qu'on vient de gagner. */
  function etal(vendu = 0) {
    const choisis = new Set(), sac = [...etat.sac].reverse(), [invite, merci] = R.PNJS[pnj].achete;
    page(`${comptoir(vendu ? merci : sac.length ? invite : 'Le sac est vide. Il n’y a rien à vendre pour l’instant.', vendu)}
      <div class="etal defile"></div><p class="etal-mot" aria-live="polite"></p>`, 'vente');
    const mot = un(corps, '.etal-mot'), grille = un(corps, '.etal');
    if (!sac.length) { grille.remove(); mot.remove(); action('Au revoir', ferme); action('Acheter à manger', () => cuisine(), 'plein'); return; }
    const cases = sac.map((o) => {
      const base = R.baseDe(o), gain = gainDe(R, etat, o), prix = R.prixDe(o, etat);
      const c = bouton('etal-objet', `${R.nomObjet(o)}, ${R.RARETES[o.rarete].nom.toLowerCase()}, ${pieces(prix)}${gain ? `, mieux que le tien de ${gain}` : ''}`,
        `<span class="etal-image">${icones.icone('sac')}</span>${gain ? '<u>▲</u>' : ''}<b>${nombre(prix)}</b><i class="etal-coche">${icones.icone('coche')}</i>`);
      c.style.setProperty('--r', R.RARETES[o.rarete].couleur);
      c.setAttribute('aria-pressed', 'false');
      image(un(c, '.etal-image'), on.vignette?.(o));
      auToucher(c, () => {
        if (!choisis.delete(o.uid)) choisis.add(o.uid);
        const porte = etat.equipement[base.emplacement], non = !R.peutPorter(etat.hero.classe, o);
        mot.innerHTML = `<b>${propre(R.nomObjet(o))}</b>, score ${o.score}. ${non ? 'Pas pour ta classe.' : gain ? `<strong class="bon">Mieux que le tien de ${gain}.</strong>` : porte ? `Tu portes ${porte.score}.` : ''}`;
        relit();
      });
      grille.append(c);
      return c;
    });
    resteABas(grille);
    const moins = sac.filter((o) => !precieux(o));
    const tout = !vendu && moins.length > 1 && action('Cocher le moins bon', () => {
      const deja = moins.every((o) => choisis.has(o.uid));
      for (const o of moins) if (deja) choisis.delete(o.uid); else choisis.add(o.uid);
      mot.textContent = deja ? '' : 'Tout ce qui ne vaut pas mieux que ce que tu portes. Rien de rare.';
      relit();
    });
    if (!tout) action('Acheter à manger', () => cuisine());
    let sur = false;
    const vend = action('Vendre', () => {
      if (!choisis.size) { mot.textContent = 'Touche les objets à vendre.'; return; }
      const beaux = sac.filter((o) => choisis.has(o.uid) && precieux(o)).length;
      if (beaux && !sur) {
        sur = true;
        mot.innerHTML = `<strong>${beaux > 1 ? `${beaux} objets cochés sont rares ou meilleurs que les tiens.` : `Un objet coché est rare ou meilleur que le tien.`}</strong>`;
        un(vend, 'span').textContent = 'Vendre quand même';
        veille(pied, 600);                               // le temps de lire : un double toucher ne répond pas à la question
        return;
      }
      const r = R.vendre(etat, pnj, [...choisis]);
      if (!r.ok) { dit(r.reason || 'Ce n’est plus possible'); ferme(); return; }
      etal(r.pieces);                                    // et de là, on peut acheter à manger
    }, 'plein');
    function relit() {
      sur = false;
      cases.forEach((c, i) => { const la = choisis.has(sac[i].uid); c.classList.toggle('choisi', la); c.setAttribute('aria-pressed', String(la)); });
      const somme = sac.reduce((s, o) => s + (choisis.has(o.uid) ? R.prixDe(o, etat) : 0), 0);
      un(vend, 'span').textContent = somme ? `Vendre${nb}: ${pieces(somme)}` : 'Vendre';
      vend.setAttribute('aria-disabled', String(!somme));
    }
    mot.textContent = vendu ? '' : `Touche les objets à vendre.${sac.some((o) => R.prixDe(o, etat) > R.prixDe(o)) ? ` Prix d’${R.GRADES[etat.camp.grade].nom}${nb}: on te paie mieux.` : ''}`;
    relit();
  }

  const buts = (id) => `<ul class="buts">${R.butsDe(etat, id).map((b) => `<li class="${b.fait ? 'fait' : ''}"><i>${b.fait ? icones.icone('coche') : ''}</i><span>${propre(b.texte)}</span>${b.n > 1 ? `<b>${etat.quetes.encours[id] ? `${b.compte}/${b.n}` : b.n}</b>` : ''}</li>`).join('')}</ul>`;

  function propose(id) {
    parle(R.textesDe(etat, id, 'propose'), () => {
      const q = R.QUETES[id], c = conseil(R, etat, id);
      page(`<h3>${propre(q.titre)}<small class="conseil" data-ecart="${c.ecart}">Niveau conseillé${nb}: ${c.niveau}, ${c.mot}</small></h3>${buts(id)}${cadeaux(R, etat, id)}`, 'contrat');
      action('Plus tard', ferme);
      action('J’accepte', () => {
        const r = R.prendQuete(etat, id);
        if (!r.ok) { dit(r.reason || 'Ce n’est plus possible'); ferme(); return; }
        ferme();
      }, 'plein');
    });
  }
  function rappelle(id) {
    page(`<p class="replique">${propre(R.textesDe(etat, id, 'encours').join(' '))}</p>${buts(id)}`);
    action('J’y vais', ferme, 'plein');
  }
  function rends(id) {
    parle(R.textesDe(etat, id, 'rendu'), () => {
      const r = R.recompenseDe(etat, id), q = R.QUETES[id];
      if (!r.choix.length && !r.objets.length) { donne(id, 0); return; }
      let pris = r.choix.length === 1 ? 0 : -1;
      page(`<h3>${propre(q.titre)}<small class="gain-xp">+${r.xp}${nb}XP</small></h3>${r.choix.length > 1 ? '<p class="consigne">Choisis ce que tu gardes.</p>' : ''}<div class="lots"></div>`, 'recompense');
      const lots = un(corps, '.lots'), cartes = (r.choix.length ? r.choix : r.objets).map((o, i) => {
        const base = R.baseDe(o), porte = etat.equipement?.[base.emplacement], d = o.score - (porte?.score || 0);
        const c = bouton(`lot${pris === i || !r.choix.length ? ' choisi' : ''}`, R.nomObjet(o), `<span class="lot-image">${icones.icone('sac')}</span><b>${propre(R.nomObjet(o))}</b><small>${propre(R.NOMS_EMPLACEMENTS[base.emplacement])} · ${o.score}</small><em class="${d > 0 ? 'plus' : d < 0 ? 'moins' : ''}">${d > 0 ? `▲${nb}${d}` : d < 0 ? `▼${nb}${-d}` : 'égal'}</em><small class="lot-effets">${effetsDits(R.effetObjet({ ...etat.hero, equipement: etat.equipement }, o)).map((x) => `<span>${x.nom}${nb}<b class="${x.sens > 0 ? 'plus' : x.sens < 0 ? 'moins' : ''}">${x.valeur}</b></span>`).join(' ')}</small>`);
        c.style.setProperty('--r', R.RARETES[o.rarete].couleur);
        c.disabled = !r.choix.length;
        image(un(c, '.lot-image'), on.vignette?.(o));
        lots.append(c);
        return c;
      });
      const prendre = action('Prendre', () => { if (r.choix.length && pris < 0) return; donne(id, Math.max(0, pris)); }, 'plein');
      const relit = () => { cartes.forEach((c, i) => { c.classList.toggle('choisi', !r.choix.length || i === pris); }); prendre.setAttribute('aria-disabled', String(r.choix.length > 0 && pris < 0)); };
      cartes.forEach((c, i) => auToucher(c, () => { pris = i; relit(); }));
      relit();
    });
  }
  function donne(id, choix) {
    const r = R.rendQuete(etat, id, choix);
    if (!r.ok) { dit(r.reason || 'Ce n’est pas encore fini'); ferme(); return; }
    if (R.QUETES[id].chapitre) ferme(); else suite();
  }

  function installe(titre, sous, dessin, photo) {
    nom.textContent = titre; role.textContent = sous || '';
    portrait.innerHTML = dessin; portrait.classList.remove('photo');
    image(portrait, photo);
    ouvert = true;
  }

  return {
    e, ferme,
    /** Le bouton que la touche Entrée appuie. */
    get principal() { return principal; },
    get ouvert() { return ouvert; },
    /** @param {object} d ce que renvoie dialogue(state, pnj) du cœur : { pnj, nom, role, tableau, repliques, proposees, encours, pretes }, et `ecoute` si une quête nous envoyait l'écouter */
    ouvre(state, d) {
      etat = state; pnj = d.pnj; achete = !!d.achete;
      e.dataset.genre = d.tableau ? 'tableau' : 'personne';
      installe(d.nom, d.role, d.tableau ? icones.icone('lire') : icones.portraitInconnu(), d.tableau ? null : on.portraitPnj?.(pnj));
      accueil(d);
    },
    /** Lire quelque chose : une page trouvée, une inscription. */
    lit({ titre, texte, page: n }) {
      e.dataset.genre = 'lecture';
      achete = false;
      installe(titre, n ? 'D’une écriture serrée' : '', icones.icone(n ? 'journal' : 'lire'));
      page(`<p class="replique ecrit">${propre(texte)}</p>`);
      action('Fermer', ferme, 'plein');
      avance = ferme;
    },
  };
}
