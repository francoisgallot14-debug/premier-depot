// L'écran des talents : le tronc de la classe, l'arbre de la voie choisie, et le grand choix du niveau 5.
// Un point posé reste « en attente » (en or) : rien ne change tant qu'on n'a pas validé, et il attend encore si on referme le carnet.
// Un refus s'écrit dans l'écran même : les annonces du jeu sont dessous, et arrêtées.
// Tout est lu par core/talents.js (talentsDe, etatTalent, prendTalent, rendTalents, choisisSpe) et core/classes.js.
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher, deuxFois, resteABas } from './menu.js';

/** Le petit dessin de chaque talent (voir GLYPHES dans icons.js). */
const DESSINS = {
  cuir_tanne: 'coeur', main_ferme: 'poing', deuxieme_corde: 'chaine', epaule_en_avant: 'etoile',
  bois_double: 'bouclier', pied_ferme: 'mur', eclats: 'eclair', riposte: 'epee', tourbillon_de_fer: 'tourbillon', second_souffle: 'plume', forteresse: 'couronne',
  fil_aiguise: 'epee', plaie_ouverte: 'goutte', entaille_large: 'tourbillon', sang_chaud: 'sang', elan_rouge: 'botte', soif_de_fer: 'coeur', danse_des_lames: 'couronne',
  oeil_vif: 'oeil', jambes_legeres: 'botte', tir_en_marchant: 'fleche', plume_au_vent: 'plume',
  pointe_lourde: 'fleche', patience: 'sablier', fleche_traversante: 'eclair', au_defaut: 'cible', proie_marquee: 'oeil', dernier_souffle: 'crane', fleche_suivante: 'couronne',
  machoires: 'piege', fioles: 'goutte', deux_pieges: 'chaine', venin_lent: 'sablier', cadeau_de_depart: 'plume', pluie_epaisse: 'fleche', contagion: 'couronne',
  esprit_clair: 'livre', voile_epais: 'bouclier', etincelle_joueuse: 'etoile', pas_de_brume: 'brume',
  braises_vives: 'flamme', mots_presses: 'livre', cendres_volantes: 'eclair', coeur_de_forge: 'coeur', flammeche: 'etoile', sol_brulant: 'flamme', brasier: 'couronne',
  froid_mordant: 'flocon', gel_tenace: 'sablier', eclats_de_givre: 'eclair', cuirasse_de_glace: 'bouclier', briser: 'poing', main_froide: 'flocon', grand_hiver: 'couronne',
};
/** L'encre et l'emblème de chaque arbre. */
const ARBRES = {
  soldat: ['#8a5a2e', 'epee'], rodeur: ['#64792f', 'fleche'], mage: ['#6b4f9c', 'livre'],
  rempart: ['#3f6d9c', 'bouclier'], lame: ['#b03326', 'epee'], traqueur: ['#a9761a', 'cible'], trappeur: ['#557a34', 'piege'], braise: ['#c9561c', 'flamme'], givre: ['#2f86ad', 'flocon'],
};
const DANGER = 'Un monstre te poursuit. Sème-le ou bats-le, puis reviens.';
const points = (n, mot) => `${n}${nb}point${n > 1 ? 's' : ''}${mot ? ` ${mot}` : ''}`;

export function createTalents({ regles: R, on }) {
  const e = el('div', 'talents', {}, `<header class="page-tete"><h2>Talents</h2><p class="solde"></p></header>
    <div class="talents-corps"><div class="defile arbres"></div><aside class="talent-detail"></aside></div><p class="talents-refus" role="status"></p><footer class="talents-pied"></footer>`);
  const arbres = un(e, '.arbres'), detail = un(e, '.talent-detail'), pied = un(e, '.talents-pied'), solde = un(e, '.solde'), avis = un(e, '.talents-refus');
  let etat = null, choisi = null, attente = [], voie = null, change = false;

  /** Le personnage comme il serait une fois les points validés. */
  function essai() {
    const h = etat.hero, talents = { ...h.talents };
    for (const id of attente) talents[id] = (talents[id] || 0) + 1;
    return { hero: { classe: h.classe, spe: h.spe, niveau: h.niveau, talents } };
  }
  /** Retire un point en attente, puis ceux qui ne tiennent plus sans lui. */
  function retire(id) {
    const reste = attente.slice();
    reste.splice(reste.lastIndexOf(id), 1);
    attente = [];
    for (const x of reste) if (R.etatTalent(essai(), x).possible) attente.push(x);
  }

  /** Un geste refusé : on dit pourquoi, là où l'on regarde. */
  function refuse(r) {
    montre(r.code === 'en_combat' ? DANGER : r.reason);
    avis.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 });
  }

  function montre(mot = '') { remplit(mot); resteABas(arbres); }
  function remplit(mot) {
    avis.textContent = mot || (R.poursuivi(etat) ? DANGER : '');
    const h = etat.hero, E = essai(), P = R.PROGRESSION, libres = h.points - attente.length;
    const aChoisir = h.niveau >= P.niveauSpe && (!h.spe || change);
    e.dataset.vue = aChoisir ? 'voie' : 'arbres';
    solde.innerHTML = libres > 0 ? `<b>${points(libres)}</b> à placer` : attente.length ? 'À valider' : h.niveau < P.niveauMax ? `Prochain point au niveau ${h.niveau + 1}` : 'Tous tes points sont placés';
    solde.classList.toggle('dispo', libres > 0);
    const haut = arbres.scrollTop;
    arbres.replaceChildren(); pied.replaceChildren(); detail.replaceChildren();
    if (aChoisir) { choixVoie(); return; }

    arbres.append(arbre(h.classe, R.CLASSES[h.classe].nom, E), h.spe ? arbre(h.spe, R.SPECIALISATIONS[h.spe].nom, E) : promesse());
    arbres.scrollTop = haut;
    if (!choisi || !R.TALENTS[choisi] || R.TALENTS[choisi].classe !== h.classe || (R.TALENTS[choisi].spe && R.TALENTS[choisi].spe !== h.spe)) {
      const liste = [...R.talentsDe(h.classe), ...(h.spe ? R.talentsDe(h.spe) : [])];
      choisi = (liste.find((t) => R.etatTalent(E, t.id).possible) || liste[0]).id;
    }
    for (const c of arbres.querySelectorAll('.talent')) c.classList.toggle('choisi', c.dataset.id === choisi);
    montreDetail(E);

    if (attente.length) {
      const annule = bouton('papier-btn', 'Annuler', '<span>Annuler</span>'), valide = bouton('papier-btn plein', 'Valider', `<span>Valider ${attente.length > 1 ? points(attente.length) : 'ce point'}</span>`);
      auToucher(annule, () => { attente = []; montre(); });
      valide.setAttribute('aria-disabled', String(R.poursuivi(etat)));
      auToucher(valide, valider);
      pied.append(annule, valide);
    } else {
      if (Object.keys(h.talents).length) {
        const rends = bouton('papier-btn discret', 'Reprendre mes points', '<span>Reprendre mes points</span>');
        deuxFois(rends, `Tout reprendre${nb}?`, () => { const r = R.rendTalents(etat); if (r.ok) montre(); else refuse(r); });
        pied.append(rends);
      }
      if (h.spe) {
        const ici = R.auRefuge(etat), autre = bouton('papier-btn discret', 'Changer de voie', `<span>${ici ? 'Changer de voie' : 'Changer de voie : au refuge'}</span>`.replace(' :', `${nb}:`));
        autre.setAttribute('aria-disabled', String(!ici));
        auToucher(autre, () => { if (!R.auRefuge(etat)) { refuse({ reason: 'Rejoins d’abord un refuge pour changer de voie.' }); return; } change = true; voie = null; montre(); });
        pied.append(autre);
      }
    }
  }

  function valider() {
    const poses = [];
    let refus = null;
    while (attente.length && !refus) {
      const r = R.prendTalent(etat, attente[0]);
      if (r.ok) poses.push(attente.shift()); else refus = r;      // ce qui n'a pas pu être appris attend toujours
    }
    if (refus) refuse(refus); else montre();
    if (!poses.length) return;
    for (const id of new Set(poses)) {
      const c = arbres.querySelector(`[data-id="${id}"] .talent-rond`);
      c?.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.22)', filter: 'brightness(1.7)', offset: 0.35 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 560, easing: 'ease-out' });
    }
    on.onTalents?.();
  }

  /** Un arbre : deux colonnes, étage par étage. Un trait relie un talent à celui qu'il ouvre. */
  function arbre(id, nom, E) {
    const [encre, emblem] = ARBRES[id], liste = R.talentsDe(id), mis = R.pointsDepenses(E.hero, id), spe = !!R.SPECIALISATIONS[id];
    const boite = el('section', `arbre ${spe ? 'de-voie' : 'de-classe'}`, { 'aria-label': nom }, `<h3><i>${icones.glyphe(emblem)}</i>${propre(nom)}<small>${points(mis)}</small></h3>`);
    boite.style.setProperty('--encre-a', encre);
    const max = Math.max(...liste.map((t) => t.etage));
    for (let etage = 1; etage <= max; etage++) {
      const rang = liste.filter((t) => t.etage === etage), faut = R.pointsRequis(rang[0]), ferme = mis < faut;
      const ligne = el('div', `etage${ferme ? ' ferme' : ''}`);
      if (ferme) ligne.append(el('small', 'palier', {}, `<i>${icones.icone('cadenas')}</i>${points(faut)} dans l’arbre`));
      for (const t of rang) {
        const s = R.etatTalent(E, t.id), enPlus = attente.filter((x) => x === t.id).length;
        const c = bouton(`talent${s.rang >= t.rangs ? ' plein' : s.rang ? ' pris' : ''}${s.possible ? ' possible' : ''}${enPlus ? ' attente' : ''}${t.requiert ? ' lie' : ''}${t.requiert && E.hero.talents[t.requiert] ? ' lien-vif' : ''}`, `${t.nom}, rang ${s.rang} sur ${t.rangs}`,
          `<span class="talent-rond">${icones.glyphe(DESSINS[t.id])}</span><span class="talent-nom">${propre(t.nom)}<span class="rangs">${Array.from({ length: t.rangs }, (_, i) => `<i class="${i < s.rang - enPlus ? 'oui' : i < s.rang ? 'or' : ''}"></i>`).join('')}</span></span>`);
        c.dataset.id = t.id;
        c.style.gridColumn = String(t.colonne + 1);
        auToucher(c, () => { choisi = t.id; montre(); });
        ligne.append(c);
      }
      boite.append(ligne);
    }
    return boite;
  }

  function montreDetail(E) {
    const t = R.TALENTS[choisi], s = R.etatTalent(E, choisi), enPlus = attente.includes(choisi), [encre] = ARBRES[t.arbre];
    detail.style.setProperty('--encre-a', encre);
    let raison = s.reason;
    if (s.code === 'talent_requis') raison = `Il faut d’abord ${R.TALENTS[t.requiert].nom}`;
    else if (s.code === 'talent_verrouille') raison = `Il faut d’abord ${points(R.pointsRequis(t))} dans cet arbre`;
    detail.innerHTML = `<div class="talent-fiche"><span class="talent-rond grand">${icones.glyphe(DESSINS[t.id])}</span><h4>${propre(t.nom)}<small>Rang ${s.rang} sur ${t.rangs}</small></h4><div class="talent-actions"></div></div>
      <div class="talent-textes">${s.rang ? `<p><small>${enPlus ? 'Une fois validé' : 'Maintenant'}</small>${propre(t.texte(s.rang))}</p>` : ''}${s.rang < t.rangs ? `<p class="suite"><small>${s.rang ? 'Rang suivant' : t.rangs > 1 ? 'Au rang 1' : 'Ce qu’il change'}</small>${propre(t.texte(s.rang + 1))}</p>` : ''}</div>`;
    const actions = un(detail, '.talent-actions');
    if (enPlus) {
      const moins = bouton('papier-btn', 'Retirer le point', '<span>Retirer</span>');
      auToucher(moins, () => { retire(choisi); montre(); });
      actions.append(moins);
    }
    if (s.possible) {
      const plus = bouton('papier-btn or', 'Ajouter un point', '<span>Ajouter</span>');
      auToucher(plus, () => { if (R.etatTalent(essai(), choisi).possible) { attente.push(choisi); montre(); } });
      actions.append(plus);
    } else if (raison && s.code !== 'talent_plein') un(detail, '.talent-textes').append(el('p', 'raison-talent', {}, propre(raison)));
  }

  /** Avant le niveau 5 : ce qui viendra, sans mystère. */
  function promesse() {
    const c = R.CLASSES[etat.hero.classe];
    return el('section', 'arbre promesse', {}, `<h3><i>${icones.icone('cadenas')}</i>Ta voie<small>niveau ${R.PROGRESSION.niveauSpe}</small></h3><p>Tu choisiras entre deux façons de te battre. Tu pourras changer d’avis au refuge.</p>${c.specialisations.map((id) => `<div class="voie-mini" style="--encre-a:${ARBRES[id][0]}"><i>${icones.glyphe(ARBRES[id][1])}</i><span><b>${propre(R.SPECIALISATIONS[id].nom)}</b>${propre(R.SPECIALISATIONS[id].idee)}</span></div>`).join('')}`);
  }

  /** Le grand choix : deux cartes, puis un bouton pour confirmer. */
  function choixVoie() {
    const h = etat.hero, S = R.SPECIALISATIONS, boite = el('div', 'voies', { role: 'radiogroup', 'aria-label': 'Ta voie' });
    solde.textContent = 'Deux voies. Choisis sans crainte.';
    solde.classList.remove('dispo');
    for (const id of R.CLASSES[h.classe].specialisations) {
      const s = S[id], [encre, emblem] = ARBRES[id];
      const c = bouton(`voie${voie === id ? ' choisie' : ''}${h.spe === id ? ' actuelle' : ''}`, s.nom, `<span class="voie-emblem">${icones.glyphe(emblem)}</span>
        <span class="voie-corps"><b>${propre(s.nom)}</b><em>${propre(s.idee)}</em>
        <span class="voie-ligne"><i>${icones.glyphe('etoile')}</i><span><strong>${propre(s.passif.nom)}</strong><br>${propre(s.passif.texte)}</span></span>
        <span class="voie-ligne"><i class="sorti">${icones.medaillonSort(s.signature)}</i><span><strong>${propre(R.SORTS[s.signature].nom)}</strong> <small>au niveau ${R.PROGRESSION.niveauSignature}</small><br>${propre(R.SORTS[s.signature].texte)}</span></span></span>`);
      c.setAttribute('role', 'radio');
      c.setAttribute('aria-checked', String(voie === id));
      c.style.setProperty('--encre-a', encre);
      auToucher(c, () => { voie = id; montre(); });
      boite.append(c);
    }
    arbres.append(boite);
    if (h.spe) {
      const retour = bouton('papier-btn', 'Garder ma voie', '<span>Garder ma voie</span>');
      auToucher(retour, () => { change = false; montre(); });
      pied.append(retour);
    }
    const ok = bouton('papier-btn plein', 'Choisir', `<span>${voie ? `Suivre la voie${nb}: ${propre(S[voie].nom)}` : 'Choisis une voie'}</span>`);
    ok.setAttribute('aria-disabled', String(!voie || R.poursuivi(etat)));
    auToucher(ok, () => {
      if (!voie) return;
      const r = R.choisisSpe(etat, voie);
      if (!r.ok) { refuse(r); return; }
      change = false; voie = null; attente = []; choisi = null;
      arbres.scrollTop = 0;
      montre();
      on.onTalents?.();
    });
    pied.append(ok);
    pied.append(el('p', 'mention', {}, 'Tu pourras en changer au refuge, gratuitement, autant de fois que tu veux.'));
  }

  return {
    id: 'talents', nom: 'Talents', e,
    ouvre(state) {
      const gardes = state === etat ? attente : [];
      etat = state; attente = [];
      for (const id of gardes) if (R.etatTalent(essai(), id).possible) attente.push(id);
      montre();
    },
    ferme() { change = false; voie = null; },
  };
}
