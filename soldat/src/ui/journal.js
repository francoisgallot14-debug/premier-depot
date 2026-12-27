// Le journal : les quêtes en cours, celles qui sont faites, l'histoire telle qu'on l'a vécue, et sa place au Guet (guet.js).
// Tout est lu par les fonctions de core/quetes.js (suivi, butsDe, textesDe, recompenseDe, epingle, carnet).
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher, resteABas } from './menu.js';
import { pageGuet } from './guet.js';

/** Ce que chaque quête de l'histoire laisse dans le journal, une fois rendue. */
const RECIT = {
  f1: 'Tancrède m’a donné le nom de Bertrand, puis du bois à ramasser. Toute la patrouille dort. Moi, je suis debout, et je ne sais pas pourquoi.',
  f2: 'On accuse les loups. Mais leurs yeux sont creux et luisent d’un bleu froid. La Blême les a vidés. Leurs peaux tiennent chaud à ceux qui dorment.',
  f3: 'Perrine a perdu une roue et quarante-deux saucisses. J’en ai rapporté trois. Les renards n’y avaient pas touché. Ce soir, le camp sent la soupe.',
  g1: 'Colin inspectait un chêne depuis la veille. En bas, un cerf l’attendait. J’ai planté ses pieux autour du camp. C’est penché. Il paraît que c’est parfait.',
  f4: 'La réserve d’huile a été ouverte à la hache. Les loups ne portent pas de bottes. Et seul le Guet savait où elle était.',
  g2: 'Mahaut était en cage, derrière un cadenas qu’elle avait forgé elle-même. Un très beau cadenas. Maintenant, elle nous fait des louches. On l’entend de partout.',
  g3: 'Trois recrues s’étaient perdues le premier jour. Odon arrêtait les arbres, Ysolde balayait une cabane vide, le petit Luc comptait les grenouilles. On est neuf autour du feu. J’ai recompté.',
  g4: 'Colin voulait une tour. Il a le vertige. De là-haut, on voit tout le camp, toute la Blême, et une fumée à l’est qui n’est pas la nôtre.',
  f5: 'Renart Six-Doigts a été payé avec une bourse du Guet. L’homme n’a pas marchandé. Il pleurait.',
  g5: 'Trois tentes et un feu froid : c’était nous. Il y a un rempart, maintenant, et des portes à fermer le soir. Brune en a fait le tour sur les épaules du petit Luc. Je n’ai rien dit.',
  f8: 'Croc-Gris gardait la tour mieux que nous. Il a mordu celui qui éteignait le feu. Sur l’insigne tordu, deux lettres : A. V. Aubin Vaur, notre capitaine.',
  f9: 'La lanterne d’Adèle a suffi. La Veilleuse de Chênebrume brûle. Tancrède se souvient de mon nom. C’est le sien qu’il cherche.',
  m1: 'Aubin est parti vers le sud avec nos braises dans une marmite. La passeuse l’a vu. Elle ne dira rien : il a payé pour ça. Moi, elle me fait demi-tarif, comme aux chèvres.',
  m2: 'Isaure a parlé quand même. Il avait les mains brûlées, et il répétait à sa marmite : « Pas elle. »',
  m3: 'Les Veilleuses ne vivent pas de bois. Elles mangent la mémoire de celui qui les garde. À Chênebrume, la suivante devait être Lise, sa fille.',
  m5: 'La cloche du cimetière a sonné. Les noyés ont retrouvé leur porte. Le soir, des bougies brûlaient aux Pilotis. Personne n’a dit qui les avait mises.',
  m8: 'Un champignon grand comme une maison couvait nos braises. Il devait avoir peur du noir, lui aussi.',
  m9: 'Hermance a choisi ce qu’elle donnait au feu : tous ses lundis. Personne ne lui avait jamais dit qu’on pouvait choisir. Tristelande brûle, et deux voisins se sont enfin dit leurs noms.',
  c1: 'Lise est vivante, et très en colère. Son père a éteint trois feux pour qu’elle n’en garde aucun. Personne ne lui a demandé son avis.',
  c3: 'Martin. Odile. Le grand Paul. Le petit Paul. Suzon. Anselme. Éloi a dit leurs noms à voix haute. Il garde la porte, maintenant.',
  c6: 'Les quatre lanternes de la vieille route sont rallumées. Là-haut, quelque chose a bougé. Il a vu.',
  c7: 'La Vouivre dormait sur les braises. Elle avait froid, c’est tout. Ici, tout le monde a froid.',
  c8: 'J’ai arrêté le capitaine dans la cour du fort. Ses yeux étaient bleus. Il respire encore.',
  c9: 'Aubin a donné sa mémoire au feu, parce qu’il le voulait bien. Il ne connaît plus Lise. Elle lui raconte qui il était, un souvenir par soir. À Chênebrume, trois lanternes brûlent au rempart.',
};
const VUES = [['encours', 'En cours'], ['faites', 'Faites'], ['histoire', 'L’histoire'], ['guet', 'Le Guet']];

/** Une parole entre guillemets : ceux qu'elle contient passent au deuxième rang, “ainsi”. Un papier du tableau a déjà les siens. */
const cite = (t) => (/^\s*«/.test(t) ? t : `«${nb}${t.replace(/«\s*/g, '“').replace(/\s*»/g, '”')}${nb}»`);

/** L'écart entre le niveau d'une quête et le sien, en un mot : la couleur (la même que pour les monstres) ne fait que le répéter. */
const MESURE = { gris: 'une promenade', vert: 'facile', jaune: 'à ta mesure', orange: 'corsé', rouge: 'trop dur pour l’instant' };
/** { niveau, ecart, mot } : de quoi écrire le niveau conseillé d'une quête (data-ecart donne la couleur, voir .conseil). */
export function conseil(R, state, id) {
  const { niveau } = R.QUETES[id], ecart = R.couleurNiveau(state, { niveau });
  return { niveau, ecart, mot: MESURE[ecart] };
}
/** Une quête en cours telle que le suivi la montre, même si elle n'y est pas : { id, titre, prete, buts, ou… } (voir suivi dans core/quetes.js). */
export function reperes(R, state, ...ids) {
  const l = R.refaitSuivi(state);                     // refait : en pause, le suivi du jeu n'a pas encore appris ce qu'on vient d'y épingler
  for (const id of ids) if (state.quetes.encours[id] && !l.some((s) => s.id === id)) l.push({ id, titre: R.QUETES[id].titre, prete: R.estPrete(state, id), buts: R.butsDe(state, id), ou: {} });
  for (const s of l) s.ou = { ...state.monde.suivi.find((v) => v.id === s.id)?.ou };       // le repère du moment : entre deux buts aussi proches, on montre celui que suivent les braises
  R.vaOu(state, l);
  return l;
}
/** Ce qu'il faut faire maintenant, dans une ligne du suivi : le but où mènent les braises (`ou.but`, voir vaOu) ; s'il n'y a nulle part où aller, le premier qu'on peut faire. */
export function butOuvert(s) {
  const vise = s.buts[s.ou?.but];
  if (vise && !vise.fait) return vise;
  for (const b of s.buts) if (!b.fait && !b.ferme) return b;
  return null;
}
/** Ce que promet une quête : l'expérience, puis l'objet. */
export function cadeaux(R, state, id) {
  const r = R.recompenseDe(state, id), p = r.promesse;
  const teinte = p && R.RARETES[p.rarete] ? R.RARETES[p.rarete].couleur : '';
  return `<p class="cadeaux">${r.xp ? `<span>${icones.icone('xp')}${r.xp}${nb}points d’expérience</span>` : ''}${p ? `<span>${icones.icone('sac')}${p.parmi > 1 ? `Un objet à choisir parmi${nb}${p.parmi}` : p.n > 1 ? `${p.n}${nb}objets` : 'Un objet'}${p.rarete !== 'commun' ? ` <b class="rarete" style="--r:${teinte}">${propre(R.RARETES[p.rarete].nom.toLowerCase())}</b>` : ''}</span>` : ''}</p>`;
}

export function createJournal({ regles: R, surCarte, surSuit }) {
  const e = el('div', 'journal', {}, '<header class="page-tete"><h2>Journal</h2><div class="bascule" role="radiogroup" aria-label="Ce que montre le journal"></div></header><div class="journal-corps"><div class="defile journal-liste"></div><div class="defile journal-detail"></div></div>');
  const liste = un(e, '.journal-liste'), detail = un(e, '.journal-detail');
  let vue = 'encours', choisie = null, etat = null;
  const boutons = VUES.map(([id, nom]) => {
    const b = bouton('', nom, `${nom}<small></small>`);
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
    const c = conseil(R, etat, id), loin = R.PNJS[q.rend].zone !== etat.zone && R.PNJS[q.rend].zone, parole = `<p class="dit">${propre(cite(R.textesDe(etat, id, encours ? 'propose' : 'rendu').slice(-2).join(' ')))}</p>`;
    // ce qu'il faut faire et ce qu'on y gagne d'abord : l'histoire se relit ensuite, à son rythme
    const d = el('div', 'journal-fiche', {}, `<h3>${propre(q.titre)}</h3>${encours ? `<p class="conseil" data-ecart="${c.ecart}">Niveau conseillé${nb}: ${c.niveau}, ${c.mot}</p>` : parole}<ul class="buts">${buts}</ul>
      ${encours ? `<p class="rend">${prete ? 'C’est fait. ' : ''}${propre(prete ? R.vaVoir(q.rend, 'Retourne') : `À rendre ${R.aQui(q.rend)}`)}${loin ? `, ${propre(R.ZONES[loin].nom)}` : ''}</p>${cadeaux(R, etat, id)}${parole}` : ''}`);
    if (!encours) return d;
    const boite = el('div', 'journal-actions'), tenue = etat.quetes.epingles.includes(id);
    const suivre = bouton(`papier-btn${tenue ? ' tenu' : ''}`, 'Garder cette quête en premier', `<i>${icones.icone('epingle')}</i><span>${tenue ? 'Suivie' : 'Suivre'}</span>`);
    suivre.setAttribute('aria-pressed', String(tenue));
    auToucher(suivre, () => { R.epingle(etat, id); surSuit(); montre(id); });
    const voir = bouton('papier-btn', 'Voir sur la carte', `<i>${icones.icone('carte')}</i><span><em>Voir sur la </em>carte</span>`);
    auToucher(voir, () => surCarte(id));
    boite.append(suivre, voir);
    d.prepend(boite);                                    // couché, à côté du titre ; debout, juste avant la parole (order, dans style.css)
    if (!q.histoire) d.append(abandon(id));
    return d;
  }

  /** Laisser tomber un à-côté : un mot discret tout en bas, puis une question à sa place. Jamais pour l'histoire. */
  function abandon(id) {
    const boite = el('div', 'journal-abandon');
    const demande = bouton('papier-btn discret', 'Abandonner cette quête', '<span>Abandonner</span>');
    auToucher(demande, () => {
      const garder = bouton('papier-btn', 'Garder la quête', '<span>Garder</span>'), sur = bouton('papier-btn sur', 'Oui, abandonner la quête', '<span>Abandonner</span>');
      auToucher(garder, () => boite.replaceChildren(demande));
      auToucher(sur, () => {
        if (!R.abandonneQuete(etat, id).ok) return;
        choisie = null;
        surSuit();
        montre();
      });
      boite.replaceChildren(el('p', '', { role: 'alert' }, propre(`Abandonner cette quête${nb}? Ce que tu as déjà fait sera perdu, mais tu pourras la reprendre du début.`)), garder, sur);
      boite.scrollIntoView({ block: 'nearest' });
    });
    boite.append(demande);
    return boite;
  }

  /** `touchee` : la ligne qu'on vient de toucher ; elle reste sous le doigt, même si une autre se replie au-dessus d'elle. */
  function montre(touchee) {
    const ligne = () => touchee && liste.querySelector(`[data-id="${touchee}"]`), avant = ligne(), haut = avant ? avant.offsetTop - liste.scrollTop : liste.scrollTop;
    remplit();
    const apres = ligne(), suite = apres?.nextElementSibling;
    liste.scrollTop = apres ? apres.offsetTop - haut : haut;
    if (suite?.classList.contains('journal-fiche')) {   // ce qui se déplie se voit en entier, si ça tient
      const bas = suite.offsetTop + suite.offsetHeight - liste.offsetTop - liste.scrollTop - liste.clientHeight;
      if (bas > 0) liste.scrollTop += Math.min(bas, apres.offsetTop - liste.offsetTop - liste.scrollTop);
    }
    resteABas(liste); resteABas(detail); resteABas(liste.parentNode);       // debout, « L'histoire » défile d'un bloc
  }
  function remplit() {
    e.dataset.vue = vue;
    const { encours, faites, epingles } = etat.quetes, n = { encours: Object.keys(encours).length, faites: faites.length };
    for (const [id, b] of boutons) { b.setAttribute('aria-checked', String(id === vue)); un(b, 'small').textContent = n[id] || ''; }
    boutons[3][1].classList.toggle('prete', !!R.promotionPrete(etat));       // Brune a un grade à donner : un point sur l'onglet
    liste.replaceChildren(); detail.replaceChildren();
    if (vue === 'histoire') { histoire(); return; }
    const enCours = vue === 'encours', debout = !!e.closest('.debout');
    if (vue === 'guet') {                                // debout, une seule colonne ; couché, les grades à côté
      const [ici, grades] = pageGuet(R, etat, () => montre(), debout);
      liste.append(ici); (debout ? liste : detail).append(grades);
      if (!debout && !un(grades, '.guet-relais')) detail.scrollTop += un(grades, '.actuel').getBoundingClientRect().top - detail.getBoundingClientRect().top - 44;     // couché, on tombe sur le sien (un Bras droit l'a déjà en haut)
      return;
    }
    const rang = (id) => (epingles.includes(id) ? 0 : R.estPrete(etat, id) ? 1 : R.QUETES[id].histoire ? 2 : 3);
    // faites : région par région, la dernière rendue en premier
    const recentes = [...faites].reverse(), regions = [...new Set(recentes.map((id) => R.QUETES[id].zone))];
    const ids = enCours ? Object.keys(encours).sort((a, b) => rang(a) - rang(b)) : regions.flatMap((z) => recentes.filter((id) => R.QUETES[id].zone === z));
    if (!ids.length) {
      const pas = enCours && R.prochainPas(etat), qui = pas && R.quiCest(pas.pnj);
      liste.append(el('p', 'vide', {}, !enCours ? 'Rien encore. Chaque chose en son temps.' : pas ? `Aucune quête en cours. ${propre(qui[0].toUpperCase() + qui.slice(1))} aimerait te parler${pas.ici ? '' : `, vers ${propre(R.ZONES[pas.zone].nom)}`}.` : 'Tu as aidé tout le monde. Le tableau du refuge a toujours de petits travaux.'));
      return;
    }
    if (!ids.includes(choisie)) choisie = debout && !enCours ? null : ids[0];
    const ou = enCours ? Object.fromEntries(reperes(R, etat, ...ids).map((s) => [s.id, s.ou])) : {};
    const sansToi = etat.camp.rattrapees || [];      // une partie d'avant le camp : comptées comme faites sans avoir été jouées
    let region = null;
    for (const id of ids) {
      const q = R.QUETES[id], prete = enCours && R.estPrete(etat, id), but = enCours && !prete ? butOuvert({ buts: R.butsDe(etat, id), ou: ou[id] }) : null, c = conseil(R, etat, id);
      if (!enCours && q.zone !== region) {
        region = q.zone;
        const combien = ids.filter((x) => R.QUETES[x].zone === region).length;
        liste.append(el('h4', 'journal-region', {}, `${propre(R.ZONES[region].nom)}<small>${combien}${nb}quête${combien > 1 ? 's' : ''}</small>`));
      }
      const loin = ou[id]?.zone && !ou[id].ici ? `<small class="ailleurs">${propre(R.ZONES[ou[id].zone].nom)}</small>` : '';
      const b = bouton(`journal-quete${id === choisie ? ' choisie' : ''}`, q.titre, `<i>${enCours ? icones.flamme(prete ? 'bleue' : 'doree') : icones.icone('coche')}</i><span><b>${propre(q.titre)}</b><small>${propre(!enCours ? (sansToi.includes(id) ? 'Faite sans toi' : `Pour ${R.quiCest(q.donneur)}`) : prete ? R.vaVoir(q.rend, 'Retourne') : but?.texte)}</small>${loin}</span>${enCours ? `<em>${but?.n > 1 ? `${but.compte}/${but.n}` : ''}<small class="conseil" data-ecart="${c.ecart}">niv.${nb}${c.niveau}</small></em>` : ''}`);
      b.dataset.id = id;
      b.setAttribute('aria-expanded', String(id === choisie));
      auToucher(b, () => { choisie = debout && choisie === id ? null : id; detail.scrollTop = 0; montre(id); });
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
    /** `quoi` : l'id d'une quête à montrer, ou une vue (voir VUES). */
    ouvre(state, quoi) { etat = state; if (VUES.some(([v]) => v === quoi)) vue = quoi; else if (quoi && state.quetes.encours[quoi]) { vue = 'encours'; choisie = quoi; } liste.scrollTop = detail.scrollTop = 0; montre(quoi); },
  };
}
