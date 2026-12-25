// Le journal : les quêtes en cours, celles qui sont faites, et l'histoire telle qu'on l'a vécue.
// Tout est lu par les fonctions de core/quetes.js (suivi, butsDe, textesDe, recompenseDe, epingle, carnet).
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher } from './menu.js';

/** Ce que chaque quête de l'histoire laisse dans le journal, une fois rendue. */
const RECIT = {
  f1: 'Tancrède m’a appelé Bertrand, puis il m’a demandé du bois. Toute la patrouille dort. Moi, je suis debout, et je ne sais pas pourquoi.',
  f2: 'On accuse les loups. Mais leurs yeux sont creux et luisent d’un bleu froid. La Blême les a vidés.',
  f4: 'La réserve d’huile a été ouverte à la hache. Les loups ne portent pas de bottes. Et seul le Guet savait où elle était.',
  f5: 'Renart Six-Doigts a été payé avec une bourse du Guet. L’homme n’a pas marchandé. Il pleurait.',
  f8: 'Croc-Gris gardait la tour mieux que nous. Il a mordu celui qui éteignait le feu. Sur l’insigne tordu, deux lettres : A. V. Aubin Vaur, notre capitaine.',
  f9: 'La lanterne d’Adèle a suffi. La Veilleuse de Chênebrume brûle. Tancrède se souvient de mon nom. C’est le sien qu’il cherche.',
  m1: 'Aubin est parti vers le sud avec nos braises dans une marmite. La passeuse l’a vu. Elle ne dira rien : il a payé pour ça.',
  m2: 'Isaure a parlé quand même. Il avait les mains brûlées, et il répétait à sa marmite : « Pas elle. »',
  m3: 'Les Veilleuses ne vivent pas de bois. Elles mangent la mémoire de celui qui les garde. À Chênebrume, la suivante devait être Lise, sa fille.',
  m5: 'La cloche du cimetière a sonné. Les noyés ont retrouvé leur porte. Hermance l’a écoutée jusqu’au bout.',
  m8: 'Un champignon grand comme une maison couvait nos braises. Il devait avoir peur du noir, lui aussi.',
  m9: 'Hermance a choisi ce qu’elle donnait au feu : tous ses lundis. Personne ne lui avait jamais dit qu’on pouvait choisir. Tristelande brûle.',
  c1: 'Lise est vivante, et très en colère. Son père a éteint trois feux pour qu’elle n’en garde aucun. Personne ne lui a demandé son avis.',
  c3: 'Martin. Odile. Le grand Paul. Le petit Paul. Suzon. Anselme. Éloi a dit leurs noms à voix haute. Il garde la porte, maintenant.',
  c6: 'Les quatre lanternes de la vieille route sont rallumées. Là-haut, quelque chose a bougé. Il a vu.',
  c7: 'La Vouivre dormait sur les braises. Elle avait froid, c’est tout. Ici, tout le monde a froid.',
  c8: 'J’ai arrêté le capitaine dans la cour du fort. Ses yeux étaient bleus. Il respire encore.',
  c9: 'Aubin a donné sa mémoire au feu, parce qu’il le voulait bien. Il ne connaît plus Lise. Elle lui raconte qui il était, un souvenir par soir.',
};
const VUES = [['encours', 'En cours'], ['faites', 'Faites'], ['histoire', 'L’histoire']];

/** Une parole déjà entre guillemets : ceux qu'elle contient passent au deuxième rang, “ainsi”. */
const cite = (t) => t.replace(/«\s*/g, '“').replace(/\s*»/g, '”');
/** Le premier but qu'on peut faire maintenant, dans une ligne du suivi. */
export function butOuvert(s) {
  for (const b of s.buts) if (!b.fait && !b.ferme) return b;
  return null;
}
/** Ce que promet une quête : l'expérience, puis l'objet. */
export function cadeaux(R, state, id) {
  const r = R.recompenseDe(state, id), p = r.promesse;
  const teinte = p && R.RARETES[p.rarete] ? R.RARETES[p.rarete].couleur : '';
  return `<p class="cadeaux">${r.xp ? `<span>${icones.icone('xp')}${r.xp}${nb}points d’expérience</span>` : ''}${p ? `<span>${icones.icone('sac')}${p.parmi > 1 ? `Un objet à choisir parmi ${p.parmi}` : p.n > 1 ? `${p.n}${nb}objets` : 'Un objet'}${p.rarete !== 'commun' ? ` <b class="rarete" style="--r:${teinte}">${propre(R.RARETES[p.rarete].nom.toLowerCase())}</b>` : ''}</span>` : ''}</p>`;
}

export function createJournal({ regles: R, surCarte, surSuit }) {
  const e = el('div', 'journal', {}, '<header class="page-tete"><h2>Journal</h2><div class="bascule" role="radiogroup" aria-label="Ce que montre le journal"></div></header><div class="journal-corps"><div class="defile journal-liste"></div><div class="defile journal-detail"></div></div>');
  const liste = un(e, '.journal-liste'), detail = un(e, '.journal-detail');
  let vue = 'encours', choisie = null, etat = null;
  const boutons = VUES.map(([id, nom]) => {
    const b = bouton('', nom, nom);
    b.setAttribute('role', 'radio');
    auToucher(b, () => { vue = id; choisie = null; liste.scrollTop = detail.scrollTop = 0; montre(); });
    un(e, '.bascule').append(b);
    return [id, b];
  });

  /** Une quête : ce qu'on nous a dit, ce qu'il reste à faire, ce qu'on y gagne. */
  function fiche(id) {
    const q = R.QUETES[id], encours = !!etat.quetes.encours[id], prete = encours && R.estPrete(etat, id);
    const buts = R.butsDe(etat, id).map((b) => {
      const fait = !encours || b.fait;
      return `<li class="${fait ? 'fait' : b.ferme ? 'ferme' : ''}"><i>${fait ? icones.icone('coche') : ''}</i><span>${propre(b.texte)}</span>${b.n > 1 ? `<b>${encours ? b.compte : b.n}/${b.n}</b>` : ''}</li>`;
    }).join('');
    const d = el('div', 'journal-fiche', {}, `<h3>${propre(q.titre)}</h3>${encours ? `<p class="conseil${q.niveau > etat.hero.niveau ? ' dur' : ''}">Niveau conseillé${nb}: ${q.niveau}</p>` : ''}<p class="dit">${propre(cite(R.textesDe(etat, id, encours ? 'propose' : 'rendu').slice(-2).join(' ')))}</p><ul class="buts">${buts}</ul>
      ${encours ? `<p class="rend">${prete ? 'C’est fait. Retourne voir' : 'À rendre à'} <b>${propre(R.PNJS[q.rend].nom)}</b>${q.zone !== etat.zone ? `, ${propre(R.ZONES[q.zone].nom)}` : ''}</p>${cadeaux(R, etat, id)}` : ''}`);
    if (!encours) return d;
    const boite = el('div', 'journal-actions'), tenue = etat.quetes.epingles.includes(id);
    const suivre = bouton(`papier-btn${tenue ? ' tenu' : ''}`, 'Garder cette quête en premier', `<i>${icones.icone('epingle')}</i><span>${tenue ? 'Suivie' : 'Suivre'}</span>`);
    suivre.setAttribute('aria-pressed', String(tenue));
    auToucher(suivre, () => { R.epingle(etat, id); surSuit(); montre(); });
    const voir = bouton('papier-btn', 'Voir sur la carte', `<i>${icones.icone('carte')}</i><span>Voir sur la carte</span>`);
    auToucher(voir, () => surCarte(id));
    boite.append(suivre, voir);
    d.append(boite);
    return d;
  }

  function montre() {
    e.dataset.vue = vue;
    for (const [id, b] of boutons) b.setAttribute('aria-checked', String(id === vue));
    liste.replaceChildren(); detail.replaceChildren();
    if (vue === 'histoire') { histoire(); return; }
    const { encours, faites, epingles } = etat.quetes, enCours = vue === 'encours', debout = !!e.closest('.debout');
    const rang = (id) => (epingles.includes(id) ? 0 : R.estPrete(etat, id) ? 1 : R.QUETES[id].histoire ? 2 : 3);
    const ids = enCours ? Object.keys(encours).sort((a, b) => rang(a) - rang(b)) : [...faites].reverse();
    if (!ids.length) {
      const pas = enCours && R.prochainPas(etat);
      liste.append(el('p', 'vide', {}, !enCours ? 'Rien encore. Chaque chose en son temps.' : pas ? `Aucune quête en cours. ${propre(pas.nom)} aimerait te parler${pas.ici ? '' : `, vers ${propre(R.ZONES[pas.zone].nom)}`}.` : 'Tu as aidé tout le monde. Le tableau du refuge a toujours de petits travaux.'));
      return;
    }
    if (!ids.includes(choisie)) choisie = debout && !enCours ? null : ids[0];
    for (const id of ids) {
      const q = R.QUETES[id], prete = enCours && R.estPrete(etat, id), but = enCours && !prete ? butOuvert({ buts: R.butsDe(etat, id) }) : null;
      const b = bouton(`journal-quete${id === choisie ? ' choisie' : ''}`, q.titre, `<i>${enCours ? icones.flamme(prete ? 'bleue' : 'doree') : icones.icone('coche')}</i><span><b>${propre(q.titre)}</b><small>${!enCours ? propre(R.ZONES[q.zone].nom) : prete ? `Retourne voir ${propre(R.PNJS[q.rend].nom)}` : propre(but?.texte)}</small></span><em>${but?.n > 1 ? `${but.compte}/${but.n}` : ''}</em>`);
      b.setAttribute('aria-expanded', String(id === choisie));
      auToucher(b, () => { choisie = debout && choisie === id ? null : id; montre(); });
      liste.append(b);
      if (id === choisie) (debout ? liste : detail).append(fiche(id));
    }
  }

  /** L'histoire, dans l'ordre où on l'a vécue ; à côté, les pages trouvées du carnet du capitaine. */
  function histoire() {
    let html = R.INTRO.map((t) => `<p>${propre(t)}</p>`).join(''), zone = null;
    for (const id of etat.quetes.faites) {
      if (!RECIT[id]) continue;
      const q = R.QUETES[id];
      if (q.zone !== zone) { zone = q.zone; html += `<h3>${propre(R.ZONES[zone].nom)}</h3>`; }
      html += `<p>${propre(RECIT[id])}</p>`;
    }
    liste.append(el('div', 'recit', {}, `${html}<i class="cul-de-lampe">${icones.flamme(etat.veilleuses.length ? 'doree' : 'grise')}</i>`));
    const pages = R.carnet(etat);
    detail.append(el('div', 'recit notes', {}, `<h3>Pages trouvées</h3>${pages.length ? pages.map((p) => `<div class="page-trouvee"><b>${propre(p.titre)}</b><p>${propre(p.texte)}</p></div>`).join('') : '<p class="vide">Aucune. Quelqu’un a peut-être perdu les siennes en route.</p>'}`));
  }

  return {
    id: 'journal', nom: 'Journal', e,
    /** `quoi` : l'id d'une quête à montrer. */
    ouvre(state, quoi) { etat = state; if (quoi && state.quetes.encours[quoi]) { vue = 'encours'; choisie = quoi; } montre(); },
  };
}
