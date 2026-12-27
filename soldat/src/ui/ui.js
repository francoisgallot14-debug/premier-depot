// L'interface : cadres (soi, l'ennemi ou l'ami choisi), bouton Attaque, barre de sorts, joysticks dessinés, quêtes suivies, boussole, bouton d'action, écrans.
// Elle lit l'état du jeu et n'écrit dans la page que quand une valeur affichée change.
// Elle ne connaît aucune règle : tout vient de src/core (voir REGLES).
import * as coeur from '../core/index.js';
import * as quetes from '../core/quetes.js';
import * as gens from '../core/dialogues.js';
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, memo, texte, classe, auToucher, poseMatieres, createTiroir, createCarnet, createPause } from './menu.js';
import { createAnnonces, gainDe } from './annonces.js';
import { createBoussole, createCarte, noye } from './carte.js';
import { createJournal, butOuvert } from './journal.js';
import { createTalents } from './talents.js';
import { createDialogue } from './dialogue.js';
import { createRelais } from './guet.js';
import { createAvis } from './avis.js';
import { filtreFantomes, veille } from './fantomes.js';

const PAS = 1 / 31;                  // l'interface est relue ~30 fois par seconde de jeu
const PAS_LENT = 0.2;                // quêtes suivies et bouton d'action : cinq fois par seconde suffisent
const APPUI_LONG = 480;              // garder le doigt sur un sort ouvre sa fiche (ms)
const FICHE_RESTE = 1400;            // et elle reste encore un peu quand il se lève
const BREF = { ms: 450, px: 12 };    // un toucher bref ; au-delà, le doigt regarde autour ou attend
/** Tout ce que l'interface demande aux règles : les vraies fonctions, sous leur vrai nom. `on.regles` peut en remplacer (démonstrations, essais). */
const REGLES = { ...coeur, ...quetes, ...gens };
const { RAISONS } = coeur;
const FLECHE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8L17 17.4L10 13.8L3 17.4Z" fill="currentColor" stroke="#1a120b" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/></svg>';

// L'icône du bouton d'action selon ce qu'on a devant soi
const ACTIONS = { pnj: 'parler', coffre: 'ouvrir', objet: 'ramasser', butin: 'butin', passage: 'passer', veilleuse: 'rallumer', point: 'activer', relais: 'planter' };
// Les effets montrés à côté des barres de vie, les plus importants d'abord
const ORDRE_EFFETS = ['etourdi', 'racine', 'gele', 'mur', 'ralenti', 'marque', 'poison', 'brule', 'saigne'];

/**
 * @param {HTMLElement} root conteneur vide au-dessus du canvas
 * @param {{
 *   regles?: object,                     voir REGLES
 *   onSpell: (id:string) => {ok:boolean, code?:string, reason?:string},
 *   onAttaque?: () => {ok:boolean, reason?:string},   le bouton Attaque : l'allume ou l'éteint (basculeAttaque du cœur)
 *   onNextTarget?: () => boolean, onReleaseTarget?: () => void,
 *   onParle?: (id) => void,              on parle à l'ami choisi en touchant son cadre : à montrer à l'image
 *   vues?: {id, nom}[], vue?: () => string, onVue?: (id:string) => void,   les vues de la caméra, celle du moment, en choisir une ; sans elles, pas de réglage
 *   braises?: boolean, onBraises?: (oui:boolean) => void,   le chemin de braises : montré ou pas, et le réglage de la pause ; sans onBraises, pas de réglage
 *   onInteract?: (quoi) => any,          remplace interagit(state) du cœur ; doit renvoyer la même chose
 *   onZone?: (id) => any,                derrière le rideau, juste après changeZone : refaire la 3D (peut être async)
 *   onSac?: () => void,                  le bouton Sac : ouvrir la fiche
 *   onPlay?, onRevive?, onRestart?, onTitre?: () => void, onCopie?: () => string,
 *   onTalents?: () => void,              talents ou voie validés : c'est le moment d'enregistrer
 *   onChapitre?: () => void,             l'écran de fin de chapitre est refermé
 *   onPause?: (paused:boolean) => void,
 *   onQuality?: (q:'auto'|'economie'|'belle') => void, quality?: string,
 *   onScreen?: (ecran:string) => void,
 *   portraitPnj?: (id) => string|Promise<string>|null,   image d'un personnage (vignettes.portrait)
 *   vignette?: (objet) => string|Promise<string>|null,   image d'un objet (vignettes.objet)
 *   aides?: string[], onAides?: (faites:string[]) => void,   les aides déjà vues sur ce téléphone, à garder : aucune ne revient
 *   titre?: boolean,                     false : l'écran titre est fait ailleurs
 * }} on
 *   onSpell : appelle castSpell et renvoie son résultat.
 *   onScreen : à chaque changement d'écran, y compris 'titre' à la création. Sert à couper le toucher hors du jeu.
 */
export function createUi(root, on = {}) {
  const R = { ...REGLES, ...on.regles };
  const reduit = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  root.classList.add('ui');
  root.replaceChildren();
  poseMatieres(root);
  filtreFantomes();

  const overlay = el('div', 'surcouche', { 'aria-hidden': 'true' });
  const vignette = el('div', 'vignette', { 'aria-hidden': 'true' });
  const jeu = el('div', 'jeu');
  root.append(overlay, vignette, jeu);
  const joue = (e, images, opts) => { if (!reduit) e.animate(images, opts); };
  const secoue = (e, x, duration) => joue(e, [0, -x, x, -x / 2, 0].map((v) => ({ transform: `translateX(${v}px)` })), { duration });

  // ───────────────────────── Joysticks ─────────────────────────
  /** cx, cy : où il est dessiné au repos (calculé au redimensionnement). */
  function creeManche(cote) {
    const e = el('div', `manche ${cote}`, { 'aria-hidden': 'true' }, `<div class="manche-base">${icones.mancheBase()}</div><div class="manche-bouton">${icones.mancheBouton(cote === 'droite')}</div>`);
    jeu.append(e);
    return { e, base: e.children[0], bouton: e.children[1], cx: 0, cy: 0 };
  }
  const manches = { gauche: creeManche('gauche'), droite: creeManche('droite') };
  const zone = { gauche: 0, droite: 0, haut: 0, bas: 0 };   // où le pouce prend un joystick (calculé au redimensionnement)

  // ───────────────────────── Cadre du soldat ─────────────────────────
  const cadre = el('div', 'cadre soldat', { role: 'group', 'aria-label': 'Ton personnage' }, `
    <div class="portrait"><span class="peint">${icones.portraitSoldat()}</span><i class="feu"></i><b class="grade"></b><b class="insigne">${icones.iconeCombat()}</b></div>
    <div class="corps">
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><i class="glace"></i><span class="nombre"></span></div>
      <div class="jauge-xp" role="img"><i></i></div>
      <div class="ligne"><span class="puce absorbe">${icones.iconeEcu()}<b></b></span></div>
    </div><b class="gain"></b>`);
  // ───────────────────────── Cadre de la cible ─────────────────────────
  const cible = el('div', 'cadre cible', { role: 'group', 'aria-label': 'La cible' }, `
    <div class="portrait"><span class="peint"></span><b class="grade"></b><b class="rang"></b></div>
    <div class="corps">
      <div class="entete"><span class="nom"></span><span class="sait"></span></div>
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><span class="nombre"></span></div>
      <div class="ligne"><span class="puce danger"></span><span class="puce portee"></span></div>
    </div>`);
  const lacher = bouton('rond lacher', 'Lâcher la cible', icones.iconeFermer());
  cible.append(lacher);
  // ───────────────────────── Cadre de l'ami choisi : à la même place que celui de l'ennemi, en vert, sans barre de vie ─────────────────────────
  const ami = el('div', 'cadre cible ami', { role: 'group', 'aria-label': 'La personne choisie' });
  const amiParle = bouton('ami-parle', 'Parler', `
    <span class="portrait"><span class="peint"></span></span>
    <span class="corps"><span class="nom"></span><span class="ruban-ami"></span><span class="puce portee"></span></span>`);
  const quitter = bouton('rond lacher', 'Ne plus le choisir', icones.iconeFermer());
  ami.append(amiParle, quitter);
  // ───────────────────────── Bouton Attaque ─────────────────────────
  // il reste allumé tant qu'on ne le touche pas encore : éteint, « frappe », « loin » ou « tourne » (allumé, mais ça ne peut pas frapper)
  const attaque = bouton('attaque', 'Attaque', `<span class="onde"></span><span class="reste"><i class="d">${icones.demiAnneau()}</i><i class="g">${icones.demiAnneau()}</i></span>
    <span class="medaillon">${icones.medaillonAttaque()}<span class="dessin"></span></span><span class="fleche avance">${icones.flecheAvance()}</span><span class="fleche tourne">${icones.flecheTourne()}</span><small></small>`);
  // le sac et la carte, à un doigt : à côté du menu
  const btnSac = bouton('rond raccourci btn-sac', 'Sac', `<span>${icones.icone('sac')}</span><i class="pastille"></i>`), btnCarte = bouton('rond raccourci btn-carte', 'Carte', `<span>${icones.icone('carte')}</span>`);
  // changer de vue se fait dans la pause (ou avec V) : son nom s'affiche un instant
  const vues = on.vues || [], nomVue = el('b', 'vue-nom', { role: 'status' });
  // à droite, sous le pouce : passer à l'ennemi suivant
  const echange = bouton('echange', 'Cible suivante', `<span class="medaillon">${icones.medaillonCible()}</span>`);
  // au-dessus du pouce gauche : manger, seulement quand on est blessé et tranquille
  const manger = bouton('manger', 'Manger', `<span class="medaillon">${icones.medaillonAction()}</span><i>${icones.icone('repas')}</i><span class="reste"><i class="d">${icones.demiAnneau()}</i><i class="g">${icones.demiAnneau()}</i></span><b></b><small>Manger</small>`);
  manger.inert = true; manger.dataset.traverse = '';      // le pouce qui s'y pose pour marcher marche quand même
  const tiroir = createTiroir(ouvrePage);
  jeu.append(cadre, cible, ami, nomVue, btnSac, btnCarte, manger, tiroir.tiroir, tiroir.bouton, echange, attaque);
  // un doigt posé ailleurs referme le tiroir
  addEventListener('pointerdown', (e) => { if (tiroir.ouvert && !tiroir.tiroir.contains(e.target) && !tiroir.bouton.contains(e.target)) tiroir.bascule(false); }, { signal: stop.signal, capture: true });

  /** Barre de vie : le vert part d'un coup, la part perdue se vide juste après (transition CSS). */
  function jauge(cadreEl) {
    const j = un(cadreEl, '.jauge'), plein = un(j, '.plein'), perte = un(j, '.perte');
    const nombre = texte(un(j, '.nombre'));
    const label = memo((v) => j.setAttribute('aria-label', v));
    let avant = -1;
    return {
      met(pv, max, sec) {
        const v = Math.ceil(pv - 1e-6);
        nombre(String(v));
        label(`${v} points de vie sur ${max}`);
        const f = Math.round((pv / max) * 1000) / 10;   // au dixième de pour cent
        if (f === avant) return;
        const t = `translateX(${f - 100}%)`;
        if (sec || avant < 0) {                         // nouvelle cible : pas d'effet
          perte.style.transition = plein.style.transition = 'none';
          requestAnimationFrame(() => requestAnimationFrame(() => { perte.style.transition = plein.style.transition = ''; }));
        }
        plein.style.transform = perte.style.transform = t;
        avant = f;
      },
    };
  }
  /** Les petits ronds des effets en cours (4 au plus), avec le temps qui reste. */
  function rangeeEffets(ligne) {
    const places = Array.from({ length: 4 }, () => {
      const e = el('span', 'effet', {}, '<i></i><b></b>');
      ligne.append(e);
      const dessin = un(e, 'i');
      return {
        type: memo((v) => {
          e.classList.toggle('la', !!v);
          if (!v) return;
          dessin.innerHTML = icones.iconeEffet(v);
          e.classList.toggle('bon', !!icones.EFFETS[v]?.bon);
          e.setAttribute('aria-label', (icones.EFFETS[v] || icones.EFFETS.autre).nom);
        }),
        temps: texte(un(e, 'b')),
      };
    });
    let i = 0;
    const pose = (type, t) => { if (i < places.length) { places[i].type(type); places[i].temps(t > 0 && t < 100 ? String(Math.ceil(t)) : ''); i++; } };
    return (qui, plus, plusT) => {
      i = 0;
      const ef = qui?.effets;
      if (plus) pose(plus, plusT);
      if (ef) for (const type of ORDRE_EFFETS) if (ef[type]) pose(type, ef[type].t);
      while (i < places.length) places[i++].type('');
    };
  }
  const pvSoldat = jauge(cadre), pvCible = jauge(cible);
  const effetsSoldat = rangeeEffets(un(cadre, '.ligne')), effetsCible = rangeeEffets(un(cible, '.ligne'));
  const glace = un(cadre, '.glace'), portraitH = un(cadre, '.portrait'), portraitC = un(cible, '.portrait');
  const metGlace = memo((v) => { glace.style.transform = `translateX(${v - 100}%)`; });
  const metAbsorbe = texte(un(cadre, '.absorbe b')), aBouclier = classe(cadre, 'a-bouclier');
  let photo = '';
  const classeH = memo((c) => { if (c && !photo) un(cadre, '.peint').innerHTML = icones.portraitClasse(c); });
  const enCombat = classe(cadre, 'en-combat'), pvBas = classe(root, 'pv-bas'), pvMoyen = classe(cadre, 'pv-moyen');
  // niveau et expérience
  const barreXp = un(cadre, '.jauge-xp'), remplitXp = un(barreXp, 'i'), gain = un(cadre, '.gain');
  const metNiveau = memo((v) => { const g = un(cadre, '.grade'); g.textContent = v || ''; g.hidden = !v; barreXp.hidden = !v; });
  const metXp = memo((v) => { remplitXp.style.transform = `translateX(${v / 10 - 100}%)`; });
  const labelXp = memo((v) => barreXp.setAttribute('aria-label', v));
  // cible
  const enHaut = memo((v) => { jeu.classList.toggle('avec-cible', v !== ''); });        // un cadre est affiché : le suivi et les aides descendent
  const cibleVisible = memo((v) => { cible.classList.toggle('visible', v); cible.inert = !v; });
  const cibleMorte = classe(cible, 'morte');
  const malTourne = classe(cible, 'mal-tourne'), aPortee = classe(cible, 'a-portee'), porteeTxt = texte(un(cible, '.portee')), dangerTxt = texte(un(cible, '.danger'));
  const nomCible = texte(un(cible, '.nom')), gradeCible = memo((v) => { const g = un(cible, '.grade'); g.textContent = v || ''; g.hidden = !v; });
  const teinteCible = memo((v) => { cible.dataset.ecart = v; });
  const rangCible = memo((v) => {
    cible.dataset.rang = v;
    un(cible, '.rang').innerHTML = v === 'elite' ? icones.icone('elite') : v === 'chef' ? icones.icone('chef') : '';
  });
  // « Tu connais ses gestes » : un cran par défaite contre ce chef-là (voir core/gestes.js)
  const gestesCible = memo((n) => { const g = un(cible, '.sait'); g.innerHTML = n ? `<span class="puce"><i>Tu connais ses gestes</i><i>Gestes</i>${nb}<b>▲${n}</b></span>` : ''; g.setAttribute('aria-label', n ? `Tu connais ses gestes, ${n} sur ${R.GESTES.max}` : ''); });
  const especeCible = memo((v) => { un(cible, '.peint').innerHTML = icones.portraitMob(v); });
  cibleVisible(false);
  // ami
  const amiVisible = memo((v) => { ami.classList.toggle('visible', v); ami.inert = !v; }), amiPres = classe(ami, 'a-portee');
  const nomAmi = texte(un(ami, '.nom')), roleAmi = texte(un(ami, '.ruban-ami')), porteeAmi = texte(un(ami, '.portee'));
  const imageAmi = memo((id) => {
    const cadreAmi = un(ami, '.peint');
    cadreAmi.innerHTML = icones.portraitInconnu();
    if (id) Promise.resolve(on.portraitPnj?.(id)).then((url) => { if (url && amiId === id) cadreAmi.innerHTML = `${icones.cadreVide()}<img alt="" src="${propre(url)}">`; }).catch(() => {});
  });
  let amiId = null;
  amiVisible(false);
  // attaque
  const armeAttaque = memo((c) => { un(attaque, '.dessin').innerHTML = icones.motifArme(c); });
  const motAttaque = texte(un(attaque, 'small')), coteAttaque = memo((v) => { attaque.dataset.cote = v; });
  const MOTS_ATTAQUE = { eteint: 'Attaque', frappe: 'Attaque', loin: 'Trop loin', tourne: 'Tourne-toi' };
  const etatAttaque = memo((v) => {
    attaque.dataset.etat = v;
    motAttaque(MOTS_ATTAQUE[v]);
    attaque.setAttribute('aria-pressed', String(v !== 'eteint'));
    attaque.setAttribute('aria-label', { eteint: 'Attaque, éteinte', frappe: 'Attaque, allumée', loin: 'Attaque, allumée, trop loin', tourne: 'Attaque, allumée, pas en face' }[v]);
  });

  // ───────────────────────── Boussole, quêtes suivies, bouton d'action ─────────────────────────
  const boussole = createBoussole();
  // une ligne : la quête, ce qu'il reste à faire, et de quel côté. `data-traverse` : un doigt qui glisse dessus regarde autour, comme à côté (voir touch.js)
  const suivi = el('div', 'suivi', { role: 'group', 'aria-label': 'Quêtes suivies' }, `<div class="suivi-liste">${`<button type="button" class="suivi-quete" data-traverse><span class="suivi-mots"><i></i><b></b><small></small></span><span class="suivi-ou"><u>${FLECHE}</u><em></em></span></button>`.repeat(3)}</div>`);
  const suiviTete = bouton('suivi-tete', 'Replier les quêtes', `${icones.flamme('doree')}<b></b>`);   // seul ce petit bouton prend le doigt
  suivi.prepend(suiviTete);
  const lignesSuivi = [...suivi.querySelectorAll('.suivi-quete')].map((e) => ({
    la: classe(e, 'la'), prete: memo((v) => { e.classList.toggle('prete', !!v); un(e, 'i').innerHTML = v ? icones.flamme('bleue') : ''; }),
    titre: texte(un(e, 'b')), but: texte(un(e, 'small')), e, ou: null,
    metres: texte(un(e, 'em')), loin: classe(e, 'loin'), tourne: memo((v) => { un(e, 'u').style.transform = `rotate(${v}deg)`; }),
  }));
  /** Un toucher bref sur une ligne : cette quête passe devant, et la boussole la montre. */
  for (const [i, l] of lignesSuivi.entries()) {
    let x = 0, y = 0, t = 0;
    l.e.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; t = e.timeStamp; });
    auToucher(l.e, (e) => { if (e.type !== 'pointerup' || (e.timeStamp - t < BREF.ms && Math.hypot(e.clientX - x, e.clientY - y) < BREF.px)) passeDevant(i); });
  }
  const nombreSuivi = texte(un(suivi, '.suivi-tete b')), suiviVisible = classe(suivi, 'la'), suiviPlie = classe(suivi, 'plie');
  let plie = false;
  auToucher(suiviTete, () => { plie = !plie; suiviPlie(plie); suiviTete.setAttribute('aria-expanded', String(!plie)); });

  const action = bouton('action', 'Agir', `<span class="medaillon">${icones.medaillonAction()}</span><i></i><small></small>`);
  const actionDessin = memo((v) => { un(action, 'i').innerHTML = icones.icone(v); });
  const actionMot = texte(un(action, 'small')), actionLabel = memo((v) => action.setAttribute('aria-label', v));
  const actionVisible = memo((v) => { action.classList.toggle('la', v); action.inert = !v; });
  let devant = null, actionNeuve = true;
  auToucher(action, agit);
  /** Le bouton d'action (ou la touche E) : parler ouvre le dialogue, le reste est fait par les règles. */
  function agit() {
    if (ecran !== 'jeu' || !devant || !dernier) return;
    actionNeuve = false;
    action.classList.remove('invite');
    joue(action, [{ transform: 'scale(.9)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    const { type, id } = devant;
    if (type === 'passage' && porteOuverte(id)) { voyage(id); return; }
    const ecoute = type === 'pnj' && !!R.attendParole(dernier, id);     // une quête nous envoyait l'écouter
    const res = on.onInteract ? on.onInteract(devant) : R.interagit(dernier);
    if (res?.dialogue) parle({ ...res.dialogue, ecoute });
    else if (res && res.ok === false && res.reason) dit(res.reason);
    lentT = -1;
  }
  /** La porte laisse-t-elle passer ? (sinon, interagit() du cœur dit pourquoi) */
  function porteOuverte(vers) {
    const p = R.ZONES[dernier.zone].passages.find((x) => x.vers === vers);
    return !!p && !dernier.hero.inCombat && (!p.veilleuse || dernier.veilleuses.includes(p.veilleuse));
  }
  /** Passe dans une autre zone derrière le rideau : d'abord les règles, puis la 3D. */
  function voyage(vers) {
    const z = R.ZONES[vers];
    return change({ ...z, allumee: dernier.veilleuses.includes(vers) }, () => { if (on.onInteract) on.onInteract(devant); else R.interagit(dernier); return on.onZone?.(vers); });
  }
  async function change(z, pendant) {
    va('zone');
    // si le voyage rate (image perdue pour de bon), le rideau ne reste pas là sans fin
    try { await annonces.ouvreRideau(z, pendant); } catch (e) {
      console.error(e);
      on.onEchec?.(e);
      message('Le voyage s’est arrêté', 'Ta partie est gardée. Recharge la page pour la reprendre ici.', 0);
      return;
    }
    if (ecran === 'zone') va('jeu');
  }
  jeu.append(boussole.e, suivi, action);
  actionVisible(false);

  // ───────────────────────── Barre de sorts ─────────────────────────
  const barre = el('div', 'barre', { role: 'toolbar', 'aria-label': 'Sorts' });
  const raison = el('div', 'raison', { role: 'status', 'aria-live': 'polite' });
  const incante = el('div', 'incante', { role: 'status' }, '<span class="incante-fond"><i></i></span><b></b>');
  const rail = el('div', 'rail', { 'aria-hidden': 'true' });
  let sorts = [], cleBarre = '', partieBarre = null;
  jeu.append(barre, raison, incante);

  /** Refait la barre quand la classe, la voie ou le niveau change. Une partie qu'on reprend ne fait pas briller les sorts déjà connus. */
  function refaitBarre(state) {
    const h = state.hero, cle = `${h.classe}/${h.spe}/${h.niveau}/${h.sorts.length}`;
    if (state === partieBarre && cle === cleBarre) return;
    const places = R.barreSorts(state), memes = sorts.length === places.length && places.every((p, i) => p.id === sorts[i].id);
    const brille = state === partieBarre, connus = new Set(brille ? sorts.filter((s) => s.connu).map((s) => s.id) : []);     // sinon, choisir sa voie ferait briller toute la barre
    partieBarre = state; cleBarre = cle;
    if (!memes) {
      sorts = places.map(creeSort);
      barre.replaceChildren(rail, ...sorts.map((s) => s.b), aides.sort, aides.fiche);
      requestAnimationFrame(mesure);
    }
    places.forEach((p, i) => { if (p.id) sorts[i].appris(p.appris, brille && !connus.has(p.id)); });
    pause.sorts(places.filter((p) => p.appris).map((p) => ({ id: p.id, nom: R.SORTS[p.id].nom, texte: R.SORTS[p.id].texte })));
  }

  function creeSort(place, i) {
    const { id, niveau } = place;
    if (!id) {                                           // la signature viendra avec la voie choisie
      const b = bouton('sort ferme', `Sort signature, niveau ${niveau}`, `<span class="douille">${icones.douille()}</span><b class="plus-tard">${niveau}</b>`);
      return { id: null, i, b, nom: '', niveau, connu: false };
    }
    const s = R.SORTS[id];
    const b = bouton('sort', s.nom, `
      <span class="douille">${icones.douille()}</span><b class="plus-tard">${niveau}</b>
      <span class="onde"></span>
      <span class="medaillon">${icones.medaillonSort(id, false)}<span class="dessin">${icones.motifSort(id)}</span></span>
      <span class="voile"><i class="d"><u></u></i><i class="g"><u></u></i><em></em></span>
      <span class="reste"><i class="d">${icones.demiAnneau()}</i><i class="g">${icones.demiAnneau()}</i></span>
      <span class="eclat"></span>
      <b class="compte"></b><small class="neuf-mot">Nouveau</small><small class="mot"></small>`);
    b.dataset.sort = id;
    b.style.setProperty('--halo', icones.TEINTES[id].halo);
    b.title = s.texte;
    const voile = un(b, '.voile'), reste = un(b, '.reste');
    let su = null;
    const sort = {
      id, i, b, nom: s.nom, niveau, connu: false, porteeMin: s.porteeMin,
      onde: un(b, '.onde'), eclat: un(b, '.eclat'),
      tour: horloge(un(voile, '.d u'), un(voile, '.g u'), un(voile, 'em')),
      duree: horloge(un(reste, '.d svg'), un(reste, '.g svg'), null),
      etat: memo((v) => {
        b.dataset.etat = v;
        b.setAttribute('aria-label', `${s.nom}, ${{ pret: 'prêt', actif: 'en cours', recharge: 'en recharge', impossible: 'impossible pour l’instant', ferme: `à apprendre au niveau ${niveau}` }[v]}`);
        b.setAttribute('aria-disabled', String(v === 'impossible' || v === 'recharge' || v === 'ferme'));
      }),
      compte: texte(un(b, '.compte')), fin: classe(b, 'fin'), mot: texte(un(b, '.mot')),
      avantCd: 0,
      /** Il brille jusqu'à ce qu'on s'en serve une première fois. */
      nouveau: classe(b, 'nouveau'), neuf: false,
      appris(v, brille) {
        if (v === su) return;
        su = sort.connu = v;
        b.classList.toggle('ferme', !v);
        sort.nouveau(sort.neuf = v && brille);
        if (!v) { sort.etat('ferme'); sort.tour.suis(-1); sort.duree.suis(-1); sort.compte(''); sort.mot(''); }
        else if (brille) {                               // on vient de l'apprendre : il se forge sous les yeux
          b.classList.add('forge');
          setTimeout(() => b.classList.remove('forge'), 1500);
        }
      },
    };
    return sort;
  }

  /**
   * Horloge circulaire : deux demi-disques qui tournent. L'animation est lancée une fois et avance seule
   * (transform, donc sans repeindre) ; on ne la recale que si elle s'écarte du temps du jeu.
   */
  function horloge(droite, gauche, aiguille) {
    const r = (a) => ({ transform: `rotate(${a}deg)` });
    let anims = null, marche = false, dureeS = 0;
    const arrete = () => { if (anims) { for (const a of anims) a.cancel(); anims = null; marche = false; } };
    return {
      /** t : temps écoulé en secondes, ou -1 pour arrêter. `duree` : le tour complet, en secondes (un talent peut la changer). */
      suis(t, avance, duree) {
        if (t < 0) { arrete(); return; }
        if (duree !== dureeS) { arrete(); dureeS = duree; }
        if (!anims) {
          const opts = { duration: dureeS * 1000, fill: 'both' };
          anims = [
            droite.animate([r(0), { ...r(180), offset: 0.5 }, { transform: 'rotate(180deg)', visibility: 'hidden', offset: 0.5 }, { ...r(180), visibility: 'hidden' }], opts),
            gauche.animate([r(0), { ...r(0), offset: 0.5 }, r(180)], opts),
          ];
          if (aiguille) anims.push(aiguille.animate([r(0), r(360)], opts));
          for (const a of anims) { a.pause(); a.currentTime = t * 1000; }
          marche = false;
        }
        if (Math.abs(Number(anims[0].currentTime) - t * 1000) > 140) for (const a of anims) a.currentTime = t * 1000;
        if (marche !== avance) { marche = avance; for (const a of anims) if (avance) a.play(); else a.pause(); }
      },
    };
  }

  let sortDoux = 0;
  /** Un sort demandé (doigt ou clavier) : réaction tout de suite, puis lancement. */
  function pressSpell(quoi) {
    const s = typeof quoi === 'number' ? sorts[quoi] : sorts.find((x) => x.id === quoi);
    if (!s || ecran !== 'jeu') return null;
    if (!s.connu) {
      secoue(s.b, 4, 260);
      dit(s.id ? `${s.nom}${nb}: au niveau ${s.niveau}` : `Ton sort signature viendra au niveau ${s.niveau}`);
      return { ok: false, code: 'pas_appris', reason: '' };
    }
    const res = on.onSpell?.(s.id) || { ok: false, reason: '' };
    joue(s.b, [{ transform: 'scale(.88)' }, { transform: 'scale(1.05)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    if (res.ok) {
      s.onde.animate([{ opacity: 0.95, transform: 'scale(.92)' }, { opacity: 0, transform: 'scale(1.62)' }], { duration: 420, easing: 'cubic-bezier(.15,.7,.3,1)' });
      cacheRaison();
      aideFaite('sort');
      s.nouveau(s.neuf = false);
    } else {
      if (res.code === 'pas_en_face') deDos = true;
      secoue(s.b, 6, 300);
      s.onde.animate([{ opacity: 0.8, transform: 'scale(1.04)', borderColor: '#ff6a55' }, { opacity: 0, transform: 'scale(1.3)', borderColor: '#ff6a55' }], { duration: 380, easing: 'ease-out' });
      if (res.reason) dit(res.reason);
    }
    force = true;
    return res;
  }

  let raisonAnim = null, raisonFin = 0, raisonLa = false;
  function dit(t) {
    if (t === RAISONS.pas_en_face && aide === 'face') return;     // l'aide qu'on lit le dit déjà, et dit quoi faire
    raisonLa = true; montre(null);                                // une seule chose à lire à la fois (voir choisisAide)
    raison.textContent = t;
    raison.classList.toggle('haut', t === RAISONS.pas_en_face);   // couché, elle cacherait le loup qui est dans son dos
    raison.classList.toggle('longue', t.length > 34);             // celles de la Blême tiennent en deux lignes
    clearTimeout(raisonFin);
    barre.classList.add('parle');
    raisonAnim?.cancel();
    const duree = Math.max(1500, 700 + t.length * 42);
    raisonAnim = raison.animate([
      { opacity: 0, transform: 'translate(-50%, 8px) scale(.94)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.09 },
      { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.82 }, { opacity: 0, transform: 'translate(-50%, -4px) scale(1)' },
    ], { duration: duree, fill: 'both' });
    raisonFin = setTimeout(cacheRaison, duree);
  }
  function cacheRaison() {
    clearTimeout(raisonFin);
    raisonAnim?.cancel(); raisonAnim = null;
    raisonLa = false;
    raison.textContent = '';
    barre.classList.remove('parle');
  }

  // La barre d'incantation, au-dessus des sorts
  const incanteVisible = classe(incante, 'la'), incanteNom = texte(un(incante, 'b')), incantePlein = un(incante, 'i');
  const incanteTeinte = memo((id) => { if (id) incante.style.setProperty('--halo', icones.TEINTES[id]?.halo || '#ffe08a'); });
  const metIncante = memo((v) => { incantePlein.style.transform = `translateX(${v - 100}%)`; });
  function montreIncantation(c) {
    incanteVisible(!!c);
    if (!c) return;
    incanteNom(R.SORTS[c.id]?.nom || '');
    incanteTeinte(c.id);
    metIncante(Math.min(100, Math.round((c.t / c.dur) * 200) / 2));
  }

  // La fiche d'un sort : ce qu'il fait, tant que le doigt reste dessus. Elle ne prend aucun doigt.
  const ficheSort = el('div', 'fiche-sort', { role: 'status' });
  const ficheVisible = classe(ficheSort, 'la');
  let longT = 0, sortLu = null;                          // sortLu : le doigt qui la tient ouverte
  jeu.append(ficheSort);
  function fermeSort() { clearTimeout(longT); sortLu = null; ficheVisible(false); }
  function ouvreSort(s, doigt) {
    if (ecran !== 'jeu' || !dernier) return;
    cacheRaison();
    const d = s.id ? R.SORTS[s.id] : null;
    ficheSort.innerHTML = d
      ? `<i>${icones.medaillonSort(s.id)}</i><div><b>${propre(d.nom)}</b>${s.connu ? '' : `<em>Au niveau${nb}${s.niveau}</em>`}<p>${propre(d.texte)}</p><small>${R.detailsSort(dernier, s.id).map((x) => `<span>${propre(x.nom)}${nb}<u>${propre(x.valeur).replaceAll(' ', nb)}</u></span>`).join(' ')}</small></div>`
      : `<div><b>Sort signature</b><em>Au niveau${nb}${s.niveau}</em><p>Le plus fort de tous. Il dépend de la voie que tu choisis au niveau${nb}${R.PROGRESSION.niveauSpe}.</p></div>`;
    const W = root.clientWidth, w = ficheSort.offsetWidth, x = Math.max(8, Math.min(W - w - 8, s.cx - w / 2));
    ficheSort.style.left = `${Math.round(x)}px`;
    ficheSort.style.setProperty('--pointe', `${Math.round(s.cx - x)}px`);
    ficheVisible(true);
    sortLu = doigt;
    aideFaite('fiche');
  }

  // Toute la bande de la barre répond : entre deux boutons, c'est le plus proche qui part
  const appuis = new Map();
  barre.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (e.cancelable) e.preventDefault();
    let s = sorts.find((x) => x.b.contains(e.target));
    if (!s && sorts.length) s = sorts.reduce((a, x) => (Math.abs(x.cx - e.clientX) < Math.abs(a.cx - e.clientX) ? x : a));
    if (!s) return;
    s.b.classList.add('appui');
    appuis.set(e.pointerId, s.b);
    sortDoux = e.timeStamp;
    fermeSort();
    pressSpell(s.i);                                     // il part tout de suite ; la fiche ne vient que si le doigt reste
    longT = setTimeout(() => ouvreSort(s, e.pointerId), APPUI_LONG);
  });
  const leveSort = (e) => {
    const b = appuis.get(e.pointerId);
    if (!b) return;
    appuis.delete(e.pointerId); b.classList.remove('appui');
    clearTimeout(longT);
    if (sortLu === e.pointerId) { sortLu = null; longT = setTimeout(fermeSort, FICHE_RESTE); }
  };
  addEventListener('pointerup', leveSort, { signal: stop.signal });
  addEventListener('pointercancel', leveSort, { signal: stop.signal });
  barre.addEventListener('click', (e) => {               // clavier ou lecteur d'écran
    const s = sorts.find((x) => x.b.contains(e.target));
    if (s && e.timeStamp - sortDoux > 700) pressSpell(s.i);
  });

  auToucher(lacher, () => on.onReleaseTarget?.());
  auToucher(quitter, () => on.onReleaseTarget?.());
  auToucher(amiParle, parleAmi);
  auToucher(btnSac, () => ouvrePage('sac'));
  auToucher(btnCarte, () => ouvrePage('carte'));
  let mangerX = 0, mangerY = 0;
  manger.addEventListener('pointerdown', (e) => { mangerX = e.clientX; mangerY = e.clientY; });
  auToucher(manger, (e) => { if (e.type !== 'pointerup' || Math.hypot(e.clientX - mangerX, e.clientY - mangerY) < BREF.px) presseManger(); });
  const rebond = (b, creux = 0.88) => joue(b, [{ transform: `scale(${creux})` }, { transform: 'scale(1.05)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
  const attente = horloge(un(attaque, '.reste .d svg'), un(attaque, '.reste .g svg'), null);      // ce qui reste avant le prochain coup
  const bouchees = horloge(un(manger, '.reste .d svg'), un(manger, '.reste .g svg'), null);      // ce qui reste du repas
  const mangerVisible = memo((v) => { manger.classList.toggle('la', v); manger.inert = !v; }), mangerEnCours = classe(manger, 'mange'), mangerVide = classe(manger, 'vide');
  const mangerCompte = texte(un(manger, 'b')), mangerDit = memo((n) => manger.setAttribute('aria-label', `Manger, il te reste ${n} repas`));
  /** Le bouton Manger (ou F). */
  function presseManger() {
    if (ecran !== 'jeu' || !dernier) return null;
    const res = on.onMange?.() || { ok: false };
    if (res.ok) { if (!res.deja) { rebond(manger); aideFaite('manger'); } } else { secoue(manger, 6, 300); if (res.reason) dit(res.reason); }
    force = true;
    return res;
  }
  let attaqueT = -1e9, coupMax = 0, coupAvant = 0;
  /** Le bouton Attaque (doigt ou barre d'espace) : il s'allume, il s'éteint, ou il dit pourquoi il refuse. */
  function pressAttaque() {
    if (ecran !== 'jeu' || !dernier) return null;
    const allume = dernier.hero.attaque, res = on.onAttaque?.() || { ok: false };
    rebond(attaque);
    if (res.ok) {
      if (allume || aide !== 'attaque') aideFaite('attaque');       // éteinte, ou allumée sans qu'on ait rien eu à dire : c'est compris
      if (!allume) un(attaque, '.onde').animate([{ opacity: 0.95, transform: 'scale(.92)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 380, easing: 'cubic-bezier(.15,.7,.3,1)' });
      cacheRaison();
    } else {
      secoue(attaque, 6, 300);
      if (res.reason) dit(res.reason);
    }
    force = true;
    return res;
  }
  // dès que le doigt se pose, comme les sorts
  attaque.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.cancelable) e.preventDefault(); attaqueT = e.timeStamp; attaque.classList.add('appui'); pressAttaque(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) attaque.addEventListener(t, () => attaque.classList.remove('appui'));
  attaque.addEventListener('click', (e) => { if (e.timeStamp - attaqueT > 700) pressAttaque(); });      // lecteur d'écran
  /** Toucher le cadre d'un ami : on lui parle si on est assez près. */
  function parleAmi() {
    const p = ecran === 'jeu' && dernier?.hero.alive ? R.getAmi(dernier) : null;
    if (!p) return;
    if (devant?.type === 'pnj' && devant.id === p.id) { agit(); return; }
    if (Math.hypot(p.x - dernier.hero.x, p.z - dernier.hero.z) > R.MONDE.portee.pnj) { dit('Approche-toi pour lui parler'); return; }
    const ecoute = !!R.attendParole(dernier, p.id);      // autre chose est plus près de nous : c'est quand même à lui qu'on parle
    on.onParle?.(p.id);
    parle({ ...R.dialogue(dernier, p.id), ecoute });
    lentT = -1;
  }

  // ───────────────────────── La vue ─────────────────────────
  let vueAnim = null;
  /** La touche V : la vue suivante, et son nom un instant. */
  function vueSuivante() {
    if (ecran !== 'jeu' || vues.length < 2) return;
    const v = vues[(vues.findIndex((x) => x.id === on.vue?.()) + 1) % vues.length];
    on.onVue?.(v.id);
    nomVue.textContent = `Vue${nb}: ${v.nom}`;
    vueAnim?.cancel();
    vueAnim = nomVue.animate([{ opacity: 0, transform: 'translateX(8px)' }, { opacity: 1, transform: 'none', offset: 0.07 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: 2000 });
  }
  let echangeT = -1e9;                                   // dès que le doigt se pose : en plein combat, chaque instant compte
  const suivante = (e) => {
    if (ecran !== 'jeu' || e.timeStamp - echangeT < 60) return;
    echangeT = e.timeStamp;
    if (on.onNextTarget?.() === false) dit('Personne d’autre à viser'); else aideFaite('cible');
    joue(echange, [{ transform: 'scale(.86)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 230, easing: 'ease-out' });
    force = true;
  };
  echange.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.cancelable) e.preventDefault(); suivante(e); });
  echange.addEventListener('click', (e) => { if (e.timeStamp - echangeT > 700) suivante(e); });

  // ───────────────────────── Aides de la première fois ─────────────────────────
  /**
   * Chacune ne vient qu'une fois sur ce téléphone, une seule à la fois, au moment où elle sert. Dans l'ordre où elles passent.
   * quand : ce qui la fait venir ; tant : ce qu'elle reste, en secondes (sans `tant`, jusqu'au geste ; un combat la fait patienter) ; calme : jamais pendant un combat.
   */
  const AIDES = {
    marcher: { texte: `Joystick gauche${nb}:<br>avance, recule, pas de côté`, quand: () => true },
    tourner: { texte: `Joystick droit${nb}:<br>tourne et regarde autour de toi`, quand: () => true },
    braises: { texte: 'Les braises au sol<br>te montrent où aller', tant: 8, calme: true, quand: () => guide && objectif?.x != null && Math.hypot(objectif.x - dernier.hero.x, objectif.z - dernier.hero.z) > 5 },
    face: { texte: `Joystick droit${nb}:<br>tourne-toi vers l’ennemi`, tant: 6, quand: () => deDos },
    attaque: { texte: 'Appuie sur Attaque pour frapper,<br>appuie encore pour arrêter', tant: 9, quand: () => !!moment.loup && !moment.attaque },
    approche: { texte: `Approche et fais-lui face${nb}:<br>tes coups partent alors tout seuls`, tant: 9, quand: () => !!moment.loup && moment.attaque && !moment.aPortee },
    sort: { texte: 'Touche un sort pour le lancer', tant: 9, quand: () => moment.combat },
    cible: { texte: 'Ce bouton passe<br>à l’ennemi suivant', tant: 7, quand: () => moment.combat && !!moment.loup && moment.autour > 1 },
    loup: { texte: 'Touche un ennemi<br>pour le choisir', tant: 7, quand: () => !moment.loup && moment.vu && moment.proche < (moment.chasse ? 24 : 15) },
    butin: { texte: 'Touche Ramasser<br>pour prendre ton butin', tant: 7, quand: () => devant?.type === 'butin' },
    mieux: { texte: 'Tu as trouvé un meilleur objet.<br>Ouvre ton sac.', tant: 8, calme: true, quand: () => trouveMieux && dernier.sac.some((o) => gainDe(R, dernier, o) > 0) },
    manger: { texte: 'Ta vie ne remonte pas toute seule.<br>Arrête-toi et touche Manger.', tant: 9, calme: true, quand: () => dernier.hero.hp < dernier.hero.maxHp * 0.7 && dernier.repas > 0 },
    vendre: { texte: '', tant: 9, calme: true, quand: () => dernier.sac.length >= 12 && !dernier.pieces && !!marchandIci() },
    talent: { texte: 'Tu as un point de talent.<br>Ouvre le menu, puis Talents.', tant: 8, calme: true, quand: () => dernier.hero.points > 0 },
    fiche: { texte: 'Garde le doigt sur un sort <br>pour lire sa fiche', tant: 7, calme: true, quand: () => sorts.some((x) => x.neuf) },
    quetes: { texte: 'Touche une quête<br>pour la passer en premier', tant: 7, calme: true, quand: () => entrees.length > 1 && !plie },
  };
  let guide = !!on.onBraises && on.braises !== false;       // le chemin de braises est-il montré ?
  /** L'aide « vendre » nomme celui qui achète ici, s'il est déjà là. */
  const marchandIci = () => { const id = R.marchandDe(dernier.zone, dernier); if (id) marchand(id); return id; };
  const marchand = memo((id) => { un(aides.vendre, 'span').innerHTML = `Ton sac se remplit.<br>Vends à ${propre((R.PNJS[id]?.nom || '').split(' ')[0])}, au refuge.`; });
  const AIDE = { mini: 2.5, souffle: 0.3, calme: 3 };    // secondes : elle reste au moins, et attend après la précédente (plus longtemps au calme)
  const aides = Object.fromEntries(Object.entries(AIDES).map(([id, a]) => [id, el('div', `aide aide-${id}`, {}, `${id === 'loup' ? icones.iconeMain() : ''}<span>${a.texte}</span>`)]));
  const faites = new Set(on.aides || []);
  /** Ce que les aides regardent, relu à chaque passage. */
  const moment = { loup: null, attaque: false, aPortee: false, combat: false, vu: false, proche: Infinity, autour: 0, chasse: false };
  let aide = null, tenue = 0, repit = AIDE.calme, aideT = 0, vuT = 0, marche = 0, vire = 0, deDos = false, trouveMieux = false;
  for (const id in aides) if (id !== 'sort' && id !== 'fiche') jeu.append(aides[id]);      // ces deux-là vivent dans la barre
  const montre = memo((nom) => {
    for (const k in aides) aides[k].classList.toggle('visible', k === nom);
    manches.gauche.e.classList.toggle('invite', nom === 'marcher');
    manches.droite.e.classList.toggle('invite', nom === 'tourner' || nom === 'face');
    barre.classList.toggle('invite', nom === 'sort');
    echange.classList.toggle('invite', nom === 'cible');
    attaque.classList.toggle('invite', nom === 'attaque');
    tiroir.bouton.classList.toggle('invite', nom === 'talent');
    tiroir.tiroir.dataset.montre = nom === 'talent' ? 'talents' : '';
    btnSac.classList.toggle('invite', nom === 'mieux');
    manger.classList.toggle('invite', nom === 'manger');
  });
  /** Son geste est fait, ou elle a assez duré : elle ne reviendra pas. */
  function aideFaite(nom) {
    if (faites.has(nom) || !AIDES[nom]) return;
    faites.add(nom);
    on.onAides?.([...faites]);
  }
  function choisisAide(state, loup, dist, loupVu, portee) {
    const h = state.hero, dt = Math.max(0, Math.min(0.2, state.time - aideT));
    aideT = state.time;
    moment.loup = loup; moment.attaque = h.attaque; moment.combat = h.inCombat;
    if (!faites.has('loup')) {                               // vuT : depuis quand on voit un ennemi, ou (négatif) depuis quand on n'en voit plus. Une bête qui passe au bord de l'image ne compte pas.
      vuT = (on.ennemiVisible ? on.ennemiVisible() : loupVu) ? Math.max(0, vuT) + dt : Math.min(0, vuT) - dt;
      moment.vu = moment.vu ? vuT > -0.8 : vuT >= 0.3;
    }
    moment.aPortee = !!loup && dist <= portee && R.faitFace(state);
    // le geste n'éteint que l'aide qu'on lit : une cible venue toute seule n'apprend pas à choisir
    if (loup && aide === 'loup') aideFaite('loup');
    if (moment.aPortee && aide === 'approche') aideFaite('approche');
    if (moment.aPortee || !loup) deDos = false;
    const la = AIDES[aide], lutte = h.inCombat || !!loup;
    if (ecran !== 'jeu' || !h.alive || annonces.visible) {  // une seule chose à lire à la fois ; à peine entrevue, elle reviendra
      if (la?.calme && tenue >= AIDE.mini) aideFaite(aide);  // lue avant l'annonce : elle ne revient pas après
      if (tenue < 1.5 || faites.has(aide)) aide = null;
      repit = 0;
      montre(null);
      return;
    }
    if (raisonLa) return;                                    // une phrase courte passe : l'aide reprend juste après
    if (la) {
      tenue += dt;
      const cede = lutte && (la.calme || !la.tant);          // le combat commence : ce n'est plus le moment
      if (tenue >= (la.tant || Infinity) || (la.tant && tenue >= AIDE.mini && (cede || !la.quand()))) aideFaite(aide);
      if (cede || faites.has(aide) || (aide === 'loup' && !la.quand())) { aide = null; repit = 0; }      // plus d'ennemi à toucher : à peine lue, elle reviendra avec lui
    } else {
      repit += dt;
      const calme = !lutte && !annonces.enAttente && repit >= AIDE.calme;
      if (repit >= AIDE.souffle) for (const [id, a] of Object.entries(AIDES)) if (!faites.has(id) && (calme || !a.calme) && !(lutte && !a.tant) && a.quand()) { aide = id; tenue = 0; break; }
    }
    montre(aide);
  }

  // ───────────────────────── Écrans ─────────────────────────
  const titre = el('section', 'ecran titre', { 'aria-label': 'Petit Soldat' }, `
    <div class="enseigne"><h1><span>Petit</span> <span>Soldat</span></h1>${icones.ornementEpee()}
    <p>Une épée, un bouclier et une forêt pleine de loups.</p></div>`);
  const jouer = bouton('gros jouer', 'Jouer', '<span>Jouer</span>');
  titre.append(jouer);
  let attend = false;
  /** Pendant la préparation : part de 0 à 1, puis null quand on peut jouer. Le bouton se remplit. */
  function chargement(part) {
    attend = part != null;
    jouer.classList.toggle('attend', attend);
    jouer.setAttribute('aria-disabled', String(attend));
    un(jouer, 'span').textContent = attend ? 'Chargement…' : 'Jouer';
    if (attend) jouer.style.setProperty('--part', `${Math.round(part * 100)}%`);
  }

  const mort = el('section', 'ecran mort', { 'aria-label': 'Tu es à terre' }, '<h2>Tu es à terre</h2><p>Le refuge n’est jamais loin. Reprends ton souffle.</p><p class="lecon" hidden></p>');
  const lecon = un(mort, '.lecon'), consolation = texte(un(mort, 'p'));
  const relever = bouton('gros', 'Se relever', '<span>Se relever</span>');
  mort.append(relever);

  const pause = createPause({
    quality: on.quality, onQuality: on.onQuality, signal: stop.signal, onReprend: () => fermeMenu(),
    vues, vue: on.vue, onVue: on.onVue,
    braises: on.braises, onBraises: on.onBraises && ((oui) => { guide = oui; on.onBraises(oui); }),
    onRestart: on.onRestart && (() => { va('jeu'); on.onRestart(); }), onTitre: on.onTitre, onCopie: on.onCopie,
  });

  // Le carnet : journal, carte, talents
  const outils = { regles: R, on, dit: (t) => annonces.petite({ titre: t }), reduit };
  const journal = createJournal({ ...outils, surCarte: (quete) => carnet.ouvre('carte', dernier, quete), surSuit: () => { lentT = -1; } });
  const carte = createCarte(outils), talents = createTalents(outils);
  const carnet = createCarnet({ pages: [journal, carte, talents], surPage: (id) => { if (id === 'talents') aideFaite('talent'); if (id === 'journal') pastille('journal', false); }, onFerme: () => va('jeu') });
  const sacNeuf = classe(btnSac, 'neuf');
  /** Point rouge : il y a quelque chose à voir. */
  function pastille(id, oui) { if (id === 'sac') sacNeuf(oui); else tiroir.pastille(id, oui); }
  /** Un bouton de l'écran, un choix du tiroir, une touche. */
  function ouvrePage(id, quoi) {
    if (id === 'pause') ouvreMenu();
    else if (id === 'sac') { if (ecran === 'jeu') { pastille('sac', false); aideFaite('mieux'); trouveMieux = false; on.onSac?.(); } }
    else if (ecran === 'carnet' && carnet.page === id && quoi === undefined) va('jeu');      // la même touche ouvre et referme
    else if ((ecran === 'jeu' || ecran === 'carnet') && dernier) { va('carnet'); carnet.ouvre(id, dernier, quoi); }
  }

  let chapitre = false;               // la fin d'un chapitre attend que la conversation soit finie
  const dialogue = createDialogue({ ...outils, dit, surFini: () => {
    if (ecran === 'dialogue') va('jeu');
    lentT = -1; force = true;
    if (chapitre) finitChapitre();
  } });
  // un vieux relais : y planter une lanterne, y poster quelqu'un
  const relais = createRelais({ regles: R, dit, surFerme: () => { if (ecran === 'relais') va('jeu'); } });
  function parle(quoi) {
    if (!dernier) return;
    va('dialogue');
    dialogue.ouvre(dernier, quoi);
  }
  /** Une page trouvée, une inscription : on la lit, sauf si ce n'est pas le moment (les pages restent dans le journal). */
  function lis(e, state) {
    if (!e.texte) return;
    if (e.veilleuse) { annonces.recit(e.texte); return; }     // le grand moment : on lit sans rien lâcher
    if ((ecran === 'jeu' || ecran === 'dialogue') && !state.hero.inCombat) { va('dialogue'); dialogue.lit(e); }
    else if (e.page) annonces.petite({ sur: 'Page trouvée', titre: e.titre, dessin: icones.icone('lire') });
  }
  /** Une page de récit : { sur, titre, lignes, bouton, theme, feux, allumee } (voir annonces.js). */
  async function raconte(o) {
    va('fin');
    await annonces.montreFin(o);
    if (ecran === 'fin') va('jeu');
  }
  async function finitChapitre() {
    chapitre = false;
    const f = R.FIN_CHAPITRE;
    await raconte({ sur: f.sousTitre, titre: f.titre, lignes: f.texte });
    on.onChapitre?.();
  }

  // voile sombre qui s'ouvre (le soldat se relève, nouvelle partie) et message quand l'image ne peut pas s'afficher
  const voile = el('div', 'rideau', { 'aria-hidden': 'true' });
  const panne = el('section', 'panne', { role: 'alert', hidden: '' }, '<div><h2></h2><p></p></div>');
  const recharger = bouton('gros', 'Recharger', '<span>Recharger</span>');
  panne.firstChild.append(recharger);
  auToucher(recharger, () => location.reload());
  const annonces = createAnnonces({
    regles: R, reduit, image: (o) => on.vignette?.(o),
    // pendant une annonce, plus aucune aide ne reste ; pendant une grande, le suivi s'efface aussi
    montree: (a) => { if (a) montre(null); jeu.classList.toggle('grand-moment', a?.genre === 'grande'); },
  });
  jeu.append(annonces.e, annonces.lueur);
  if (on.titre !== false) root.append(titre);
  const avis = createAvis();
  root.append(mort, dialogue.e, relais.element, carnet.e, pause.e, annonces.rideau, annonces.fin, voile, avis.e, panne);
  let sortie = 0;
  /** `delai` : secondes avant de proposer « Recharger » (absent : jamais). */
  function message(titreMsg, texteMsg, delai) {
    clearTimeout(sortie);
    recharger.hidden = delai !== 0;
    if (titreMsg && delai > 0) sortie = setTimeout(() => { recharger.hidden = false; }, delai * 1000);
    panne.hidden = !titreMsg;
    un(panne, 'h2').textContent = titreMsg || '';
    un(panne, 'p').textContent = texteMsg || '';
  }

  // Au clavier : Entrée lance le bouton principal de l'écran, même si rien n'est sélectionné
  const principal = () => ({ titre: jouer, menu: pause.reprendre, mort: relever, carnet: carnet.fermer, dialogue: dialogue.principal, relais: relais.principal }[ecran]);
  let clavier = false;
  addEventListener('pointerdown', () => { clavier = false; }, { signal: stop.signal, capture: true });
  addEventListener('keydown', (e) => {
    clavier = true;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const but = principal();
    if (!but || !root.contains(but)) return;
    if (e.code === 'Enter' && !root.contains(document.activeElement)) { e.preventDefault(); but.click(); }
    else if (e.code === 'Tab' && !root.contains(document.activeElement)) { e.preventDefault(); but.focus(); }
  }, { signal: stop.signal });

  /**
   * Les écrans : 'titre' 'jeu' 'menu' (pause) 'mort' 'carnet' 'dialogue' 'relais' 'zone' (rideau) 'fin' (de chapitre)
   * 'autre' (un écran fait ailleurs : fiche, création…).
   */
  const ECRANS = { titre, mort, menu: pause.e, carnet: carnet.e, dialogue: dialogue.e, relais: relais.element, zone: annonces.rideau, fin: annonces.fin };
  /** Écrans pendant lesquels le monde s'arrête. En parlant, il continue : un coup reçu referme le dialogue. */
  const ARRETE = new Set(['menu', 'carnet', 'relais', 'zone', 'fin', 'autre']);
  let ecran = '';
  function va(nom) {
    if (nom === ecran) return;
    const avant = ecran, etaitArrete = ARRETE.has(avant);
    ecran = nom;
    root.dataset.ecran = nom;
    for (const n in ECRANS) ECRANS[n].inert = n !== nom;
    jeu.inert = nom !== 'jeu';
    if (ECRANS[nom] && avant) veille(ECRANS[nom], nom === 'mort' ? 600 : 300);     // un double toucher n'agit pas sur l'écran qui s'ouvre
    if (nom !== 'jeu') { cacheRaison(); fermeSort(); repos(); tiroir.bascule(false); for (const s of sorts) s.b.classList.remove('appui'); appuis.clear(); }
    if (nom === 'titre' || nom === 'mort') montre(null);
    if (nom !== 'menu') pause.pasSur(); else pause.relisVue();
    if (avant === 'carnet') carnet.quitte(); else if (avant === 'relais') relais.ferme();
    annonces.gele(nom !== 'jeu' && nom !== 'zone');
    // le clavier arrive sur le bon bouton ; en jeu, plus rien n'est sélectionné
    const but = clavier && principal();
    if (but) setTimeout(() => but.focus({ preventScroll: true }), nom === 'mort' ? 500 : 60);
    else document.activeElement?.blur?.();
    force = true; lentT = -1;
    if (ARRETE.has(nom) !== etaitArrete) on.onPause?.(ARRETE.has(nom));
    on.onScreen?.(nom);
  }
  let suspendu = false;               // la pause, un appel : une conversation était ouverte, on la retrouvera à la même réplique
  const ouvreMenu = () => { if (ecran === 'jeu' || ecran === 'dialogue') { suspendu = ecran === 'dialogue'; va('menu'); } };
  const fermeMenu = () => { if (ecran === 'menu') va(suspendu ? 'dialogue' : 'jeu'); };
  auToucher(jouer, () => { if (ecran === 'titre' && !attend) { va('jeu'); on.onPlay?.(); } });
  auToucher(relever, () => { if (ecran === 'mort') { va('jeu'); on.onRevive?.(); } });

  // ───────────────────────── Géométrie (lue seulement au redimensionnement) ─────────────────────────
  function mesure() {
    const W = root.clientWidth, H = root.clientHeight, debout = H >= W;
    root.classList.toggle('debout', debout);       // d'abord la mise en page, ensuite les mesures
    repos();
    for (const m of Object.values(manches)) { const r = m.e.getBoundingClientRect(); m.cx = r.left + r.width / 2; m.cy = r.top + r.height / 2; }
    zone.gauche = W * (debout ? 0.5 : 0.44); zone.droite = W * (debout ? 0.5 : 0.56);
    zone.haut = H * (debout ? 0.55 : 0.34);
    zone.bas = debout ? barre.getBoundingClientRect().top : H;
    for (const s of sorts) { const r = s.b.getBoundingClientRect(); s.cx = r.left + r.width / 2; }
    if (ecran === 'carnet') carnet.rafraichit(dernier);
  }
  function repos(seul) {
    for (const m of seul ? [seul] : Object.values(manches)) {
      m.e.classList.remove('tenu');
      m.base.style.transform = m.bouton.style.transform = '';
    }
  }
  const ro = new ResizeObserver(mesure);
  ro.observe(root);
  // les annonces et les aides se posent sous le suivi, qui change de hauteur avec les quêtes
  const roSuivi = new ResizeObserver(() => hautSuivi(Math.ceil(suivi.offsetHeight)));
  const hautSuivi = memo((v) => jeu.style.setProperty('--suivi-h', `${v}px`));
  roSuivi.observe(suivi);
  // téléphone retourné tête-bêche : même taille, mais l'encoche change de côté
  addEventListener('orientationchange', () => setTimeout(mesure, 250), { signal: stop.signal });

  const stick = {
    /** Le doigt posé ici prend-il un joystick, et lequel ? À la souris, seulement sur le joystick lui-même. */
    zone(x, y, type) {
      if (ecran !== 'jeu') return null;
      if (type === 'mouse') return Object.keys(manches).find((c) => Math.hypot(x - manches[c].cx, y - manches[c].cy) < 70) || null;
      if (y < zone.haut || y > zone.bas) return null;
      return x <= zone.gauche ? 'gauche' : x >= zone.droite ? 'droite' : null;
    },
    /** Dessine un joystick (à brancher sur onStick de createTouch). */
    draw(cote, p) {
      const m = manches[cote];
      if (!p.active) { repos(m); return; }
      m.e.classList.add('tenu');
      const dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy), k = d > 56 ? 56 / d : 1;
      m.base.style.transform = `translate(${p.x0 - m.cx}px,${p.y0 - m.cy}px)`;
      m.bouton.style.transform = `translate(${p.x0 - m.cx + dx * k}px,${p.y0 - m.cy + dy * k}px)`;
    },
  };

  // ───────────────────────── À chaque image ─────────────────────────
  let force = true, vu = -1, tAvant = -1, immobile = 0, lentT = -1, dernier = null;
  let hpAvant = null, absAvant = 0, cibleId = null, cibleHp = 0, adieu = 0, metres = 0;
  let objectif = null, objectifLoin = '', aRendre = false, refuge = null;

  // Les lignes du suivi : les quêtes du joueur ({ id… }, voir suivi dans core/quetes.js) et le prochain pas de l'histoire ({ pas }).
  let entrees = [], suiviVu = null, zoneVue = '';
  /**
   * L'histoire garde toujours une ligne. Si aucune de ses quêtes n'est en cours, on dit qui aller voir pour la suite :
   * en tête, ou juste après la quête que le joueur a mise devant. Un grade qui nous attend passe avant le reste, sauf avant cette quête-là, comme pour les braises (voir cap).
   */
  function relisSuivi(state) {
    const q = R.suivi(state);
    if (q === suiviVu && zoneVue === state.zone) return;                // la même liste tant qu'aucune quête ne bouge
    suiviVu = q; zoneVue = state.zone;
    entrees = q.slice(0, 3);
    const pas = R.prochainPas(state), choisie = entrees.length > 0 && state.quetes.epingles.includes(entrees[0].id);
    if (pas?.promotion) { entrees.splice(pas.ici && !choisie ? 0 : 1, 0, { pas, titre: pas.titre, prete: true, ou: pas }); entrees.length = Math.min(3, entrees.length); return; }
    const cours = Object.keys(state.quetes.encours), suite = (id) => R.QUETES[id].histoire;
    if (cours.some(suite) || (cours.length && !R.ORDRE_QUETES.some((id) => suite(id) && R.disponible(state, id)))) return;
    if (!pas) return;
    entrees.splice(choisie ? 1 : 0, 0, { pas, titre: pas.titre, prete: false, ou: pas });
    entrees.length = Math.min(3, entrees.length);
  }
  /** La ligne touchée passe en premier : on épingle sa quête, ou on relâche les autres si c'est l'histoire. */
  function passeDevant(i) {
    const s = entrees[i];
    if (!s || ecran !== 'jeu' || !dernier) return;
    const { epingles } = dernier.quetes;
    if (i && s.pas) for (const id of [...epingles]) R.epingle(dernier, id);
    else if (i) { if (epingles.includes(s.id)) R.epingle(dernier, s.id); R.epingle(dernier, s.id); }
    if (i) aideFaite('quetes');
    for (const e of [lignesSuivi[0].e, boussole.e]) joue(e, [{ filter: 'brightness(1.9)', transform: 'scale(1.05)' }, { filter: 'none', transform: 'none' }], { duration: 480, easing: 'ease-out' });
    lentT = -1; force = true;
  }
  /** Distance jusqu'à un but, arrondie pour ne pas trembler : « Ici » quand on y est, vide si on ne sait pas. La boussole montre celle de la première ligne, mot pour mot. */
  function distance(ou, h) {
    if (ou?.x == null) return '';
    const d = Math.hypot(ou.x - h.x, ou.z - h.z);
    return d <= Math.max(4, ou.r || 0) ? 'Ici' : `${d > 40 ? Math.round(d / 5) * 5 : Math.round(d)}${nb}m`;
  }

  /** Cinq fois par seconde : les quêtes suivies, ce qu'on peut faire ici, les pastilles. */
  function relisLent(state) {
    relisSuivi(state);
    const n = entrees.length;
    const montrable = (ou) => (ou && ou.ici !== false && noye(state, ou) ? null : ou);      // noyé dans la Blême : on ne montre pas du doigt ce qu'on ne peut pas rejoindre
    objectif = n ? montrable(entrees[0].ou) : null;
    aRendre = n > 0 && entrees[0].prete;
    refuge = state.map.refuge || R.ZONES[state.zone].refuge;
    objectifLoin = '';
    suiviVisible(n > 0);
    nombreSuivi(n ? String(n) : '');
    for (let i = 0; i < 3; i++) {
      const l = lignesSuivi[i], s = entrees[i];
      l.la(i < n);
      l.ou = s ? montrable(s.ou) : null;
      if (!s) continue;
      const b = s.prete || s.pas ? null : butOuvert(s), veutTeVoir = s.pas?.promotion && `${s.pas.nom.split(' ').at(-1)} veut te voir`, ailleurs = s.ou && s.ou.ici === false ? ` · ${R.ZONES[s.ou.zone].nom}` : '';
      l.prete(s.prete);
      l.titre(s.titre);
      l.but((veutTeVoir ? veutTeVoir : b ? (b.n > 1 ? `${b.texte}  ${b.compte}/${b.n}` : b.texte) : s.pas ? R.vaVoir(s.pas.pnj) : R.vaVoir(R.QUETES[s.id].rend, 'Retourne')) + ailleurs);
      const m = distance(l.ou, state.hero);
      l.metres(m); l.loin(!!m && m !== 'Ici');
      if (!i && m !== 'Ici') objectifLoin = m;
    }
    // ce que les aides ont besoin de savoir, tant qu'elles n'ont pas servi
    if (!faites.has('loup') || !faites.has('cible')) {
      const h = state.hero;
      moment.proche = Infinity; moment.autour = 0;
      for (const m of state.mobs) {
        if (m.mode === 'dead') continue;
        const d = Math.hypot(m.x - h.x, m.z - h.z);
        if (d < moment.proche) moment.proche = d;
        if (d < 16 && m.mode === 'chase') moment.autour++;
      }
      moment.chasse = entrees.some((s) => s.id && !s.prete && R.QUETES[s.id].buts.some((b) => b.type === 'tuer' || b.type === 'butin'));
    }
    devant = ecran === 'jeu' && state.hero.alive ? R.interactionProche(state) : null;
    actionVisible(!!devant);
    if (devant) {
      actionDessin(devant.action === 'Lire' ? 'lire' : devant.action === 'Changer' || devant.action === 'Regarder' ? 'oeil' : ACTIONS[devant.type] || 'activer');
      actionMot(devant.action || 'Agir');
      actionLabel(devant.nom ? `${devant.action}, ${devant.nom}` : devant.action);
      action.classList.toggle('invite', actionNeuve);
    }
    const h = state.hero, neuf = h.points > 0 || (h.niveau >= R.PROGRESSION.niveauSpe && !h.spe);
    tiroir.pastille('talents', neuf);
    carnet.pastille('talents', neuf);
  }

  /**
   * À appeler à chaque image, après update() du jeu.
   * @param {object} state @param {{move?: {x:number,y:number}, look?: {x:number,y:number}, wolfSeen?: boolean, yaw?: number}} [extra]
   *   move, look : joysticks gauche et droit (pour les deux premières aides)
   *   wolfSeen : un ennemi proche est à l'écran (pour l'aide « touche un ennemi », si on ne donne pas ennemiVisible)
   *   yaw : direction où regarde la caméra, pour la boussole (sinon, celle du personnage)
   */
  function update(state, extra) {
    dernier = state;
    // le jeu avance-t-il ? sinon les horloges s'arrêtent aussi
    immobile = state.time === tAvant ? immobile + 1 : 0;
    const dt = Math.max(0, state.time - tAvant);
    tAvant = state.time;
    const avance = immobile < 2;
    if (extra?.move && ecran === 'jeu') {
      if (Math.hypot(extra.move.x, extra.move.y) > 0.3) marche += Math.min(dt, 0.1);
      if (marche > 0.7) aideFaite('marcher');
      if (extra.look && Math.hypot(extra.look.x, extra.look.y) > 0.3) vire += Math.min(dt, 0.1);
      if (vire > 0.5) aideFaite('tourner');
    }
    if (!force && avance && Math.abs(state.time - vu) < PAS) return;
    if (!force && !avance && immobile > 3) return;
    force = false;
    vu = state.time;

    const h = state.hero;
    refaitBarre(state);
    if (lentT < 0 || Math.abs(state.time - lentT) >= PAS_LENT) { lentT = state.time; relisLent(state); }

    // soldat
    pvSoldat.met(h.hp, h.maxHp, false);
    const part = h.hp / h.maxHp;
    pvMoyen(part < 0.55);
    pvBas(h.alive && part < 0.3);
    enCombat(h.inCombat);
    metNiveau(h.niveau);
    classeH(h.classe);
    if (h.niveau) {
      metXp(h.xpMax ? Math.round((h.xp / h.xpMax) * 1000) : 1000);
      labelXp(h.xpMax ? `Niveau ${h.niveau}, ${h.xp} points d’expérience sur ${h.xpMax}` : `Niveau ${h.niveau}, le plus haut`);
    }
    const abs = h.shield ? h.shield.amount : 0;
    if (h.shield) { metGlace(Math.round((abs / h.shield.max) * 1000) / 10); metAbsorbe(String(Math.ceil(abs))); }
    aBouclier(!!h.shield);
    effetsSoldat(h, h.mur ? 'mur' : '', h.mur?.t);
    if (hpAvant != null && h.hp < hpAvant - 0.5) {
      vignette.animate([{ opacity: 0.85 }, { opacity: part < 0.3 ? 0.55 : 0 }], { duration: 420, easing: 'ease-out' });
      secoue(portraitH, 4, 260);
      if (ecran === 'dialogue') dialogue.ferme();        // on nous attaque : la conversation attendra
    } else if (abs && abs < absAvant - 0.5) {
      glace.animate([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 260 });
    }
    hpAvant = h.hp; absAvant = abs;
    montreIncantation(h.incante);
    const regard = extra?.yaw ?? h.yaw;
    boussole.met(regard, h.x, h.z, objectif, refuge, aRendre, objectifLoin);
    // la petite flèche de chaque ligne : vers le haut, c'est droit devant
    for (const l of lignesSuivi) if (l.ou?.x != null) l.tourne((Math.round(((regard - Math.atan2(l.ou.x - h.x, l.ou.z - h.z)) * 180) / Math.PI / 6) * 6) % 360);

    // cible
    const portee = R.porteeAuto(h), mobs = state.mobs;
    const loup = R.getTarget(state), d = R.targetDistance(state), pnj = loup ? null : R.getAmi(state);
    if (pnj) { cibleId = null; adieu = 0; cibleVisible(false); }      // un ami prend la place de l'ennemi, sans attendre
    const pres = !!loup && d <= portee, ok = pres && R.faitFace(state);
    annonces.combat(h.inCombat || (!!loup && h.attaque));      // dès qu'on marche sur lui, prêt à frapper, rien ne le cache
    if (loup) {
      const neuf = loup.id !== cibleId;
      if (neuf) {
        cibleId = loup.id; cibleHp = loup.hp;
        especeCible(loup.espece);
        nomCible(loup.nom);
        rangCible(loup.rang);
        joue(portraitC, [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      }
      gradeCible(loup.niveau);
      teinteCible(R.couleurNiveau(state, loup));
      gestesCible(R.gestesConnus(state, loup));
      cibleMorte(false);
      cibleVisible(true);
      adieu = 0;
      pvCible.met(loup.hp, loup.maxHp, neuf);
      if (loup.hp < cibleHp - 0.5) secoue(portraitC, 3, 200);
      cibleHp = loup.hp;
      aPortee(ok); malTourne(pres && !ok);
      if (Math.abs(d - metres) > 0.6) metres = d;       // le chiffre ne tremble pas entre deux valeurs
      porteeTxt(ok ? 'À portée' : pres ? 'Pas en face' : `Trop loin · ${Math.round(metres)}${nb}m`);
      dangerTxt(loup.technique?.def?.nom || '');           // l'attaque qu'il prépare : le sol la dessine, son nom est ici
      effetsCible(loup);
    } else if (cibleId != null) {
      // la cible vient de mourir : on laisse voir la barre vide un instant
      let w = null;
      for (let i = 0; i < mobs.length; i++) if (mobs[i].id === cibleId) w = mobs[i];
      if (w && w.mode === 'dead' && w.deadT < 0.9 && h.alive) {
        if (!adieu) { adieu = 1; pvCible.met(0, w.maxHp, false); cibleMorte(true); effetsCible(null); aPortee(false); malTourne(false); porteeTxt('Vaincu'); dangerTxt(''); }
      } else { cibleId = null; adieu = 0; cibleVisible(false); }
    }
    if (pnj) {
      const loin = Math.hypot(pnj.x - h.x, pnj.z - h.z), parlable = loin <= R.MONDE.portee.pnj;
      if (pnj.id !== amiId) { amiId = pnj.id; imageAmi(pnj.id); metres = loin; joue(un(ami, '.portrait'), [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }
      nomAmi(pnj.nom); roleAmi((pnj.role || '').split(',')[0]);        // « Commande le Guet, une jambe dans le plâtre » : le début suffit ici
      if (Math.abs(loin - metres) > 0.6) metres = loin;
      porteeAmi(parlable ? 'Parle-lui' : `À ${Math.round(metres)}${nb}m`);
      amiPres(parlable);
    } else amiId = null;
    amiVisible(!!pnj);
    enHaut(pnj ? 'ami' : cible.classList.contains('visible') ? 'ennemi' : '');

    // le bouton Attaque
    armeAttaque(h.classe);
    etatAttaque(!h.attaque || !loup ? 'eteint' : ok ? 'frappe' : pres ? 'tourne' : 'loin');
    if (h.attaque && loup) {
      const cote = R.angleDiff(h.yaw, Math.atan2(loup.x - h.x, loup.z - h.z));
      if (Math.abs(cote) < 2.8) coteAttaque(cote > 0 ? 'gauche' : 'droite');       // juste derrière nous, la flèche n'hésite pas
    }
    if (h.swingCd > coupAvant + 0.02) coupMax = h.swingCd;
    coupAvant = h.swingCd;
    attente.suis(h.attaque && h.swingCd > 0 ? coupMax - h.swingCd : -1, avance, coupMax);

    // le bouton Manger : blessé et tranquille, ou en train de manger
    mangerVisible(h.alive && (!!h.repas || (!h.inCombat && part < 0.9)));
    mangerEnCours(!!h.repas); mangerVide(!h.repas && !state.repas);
    mangerCompte(String(state.repas)); mangerDit(state.repas);
    bouchees.suis(h.repas ? h.repas.t : -1, avance, R.REPAS.duree);

    // sorts
    for (const s of sorts) {
      if (!s.connu) continue;
      const st = R.spellStatus(state, s.id);
      const actif = st.activeMax > 0 && st.active > 0;
      const etat = actif ? 'actif' : st.cd > 0 ? 'recharge' : st.usable ? 'pret' : 'impossible';
      s.etat(etat);
      s.tour.suis(etat === 'recharge' ? st.cdMax - st.cd : -1, avance, st.cdMax);
      s.duree.suis(actif ? st.activeMax - st.active : -1, avance, st.activeMax);
      s.compte(actif ? String(Math.ceil(st.active)) : etat !== 'recharge' ? '' : st.cd >= 1 ? String(Math.ceil(st.cd)) : `0,${Math.max(1, Math.min(9, Math.ceil(st.cd * 10)))}`);
      s.fin(etat === 'recharge' && st.cd < 1);
      s.mot(s.porteeMin && etat === 'impossible' ? (st.code === 'trop_pres' || st.code === 'trop_loin' ? RAISONS[st.code] : '') : '');
      if (s.avantCd > 0 && st.cd <= 0) {
        s.eclat.animate([{ opacity: 1, transform: 'scale(.6)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1.32)' }], { duration: 520, easing: 'ease-out' });
        joue(s.b, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
      }
      s.avantCd = st.cd;
    }

    choisisAide(state, loup, d, extra?.wolfSeen !== false, portee);
    if ((ecran === 'jeu' || ecran === 'dialogue') && !h.alive && h.deadT > 1.3) va('mort');
    else if (ecran === 'mort' && h.alive) va('jeu');
  }

  // ───────────────────────── Ce qui arrive dans le monde ─────────────────────────
  let gainTotal = 0, gainFin = 0;
  function onEvent(e, state) {
    switch (e.type) {
      case 'xp': {                                       // les petits gains rapprochés s'additionnent
        gainTotal += e.amount;
        gain.textContent = `+${gainTotal}`;
        gain.getAnimations().forEach((a) => a.cancel());
        gain.animate([{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'translateX(4px)' }], { duration: 1700 });
        clearTimeout(gainFin);
        gainFin = setTimeout(() => { gainTotal = 0; }, 1300);
        break;
      }
      case 'niveau':
        cadre.classList.remove('monte'); void cadre.offsetWidth; cadre.classList.add('monte');
        break;
      case 'quete_avance': case 'quete_prise': case 'quete_prete': case 'quete_rendue': case 'quete_abandonnee': {
        lentT = -1; force = true;
        if (e.objets?.length) pastille('sac', true);
        noteTrouvaille(e.objets, state);
        if (e.type === 'quete_rendue' && R.promotionPrete(state)) for (const id of [...state.quetes.epingles]) R.epingle(state, id);      // un grade vient de tomber : ce qu'on avait mis devant avant ne le cache pas
        const i = e.type === 'quete_avance' ? entrees.findIndex((q) => q.id === e.id) : -1;
        if (i >= 0 && i < 3) joue(lignesSuivi[i].e, [{ filter: 'brightness(1.8)', transform: 'translateX(5px)' }, { filter: 'none', transform: 'none' }], { duration: 520, easing: 'ease-out' });
        break;
      }
      case 'lecture': lis(e, state); break;
      case 'relais_ouvre': if (ecran === 'jeu' && relais.ouvre(state, e.id)) va('relais'); break;
      case 'brume': if (ecran === 'jeu') dit(e.texte); break;      // on bute contre la Blême : elle dit pourquoi
      case 'promotion': case 'relais': case 'territoire': case 'brume_levee': case 'pnj_change': lentT = -1; force = true; suiviVu = null; break;
      case 'chapitre': chapitre = true; if (ecran !== 'dialogue') finitChapitre(); break;
      case 'loot_take': aideFaite('butin');              // sans « break » : c'est aussi un objet de plus
      case 'coffre_ouvert': pastille('sac', true); noteTrouvaille(e.objets, state); break;
      case 'vente': aideFaite('vendre'); break;
      case 'pas_en_face': deDos = true; break;
      case 'swing': if (e.kind === 'auto') joue(un(attaque, '.dessin'), [{ transform: 'none' }, { transform: 'rotate(-24deg) scale(1.1)', offset: 0.3 }, { transform: 'rotate(16deg) scale(1.04)', offset: 0.55 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); break;
      case 'hero_death': {                               // on se relève au refuge, ou à une lanterne si elle est plus proche (voir ouRevenir, core/camp.js)
        const loin = (l) => Math.hypot(l.x - state.hero.x, l.z - state.hero.z), camp = loin(state.map.refuge);
        consolation(`${R.lanternes(state).some((l) => loin(l) < camp) ? 'Ta lanterne brûle encore, pas loin.' : 'Le refuge n’est jamais loin.'} Reprends ton souffle.`);
        lecon.hidden = true;
        break;
      }
      case 'gestes': lecon.hidden = false; lecon.innerHTML = `${e.crans > 1 ? 'Tu lis de mieux en mieux ses gestes.' : 'Tu commences à lire ses gestes.'} <b>▲${e.crans}</b><small>${propre(e.nom)}${nb}: la prochaine fois, tu frapperas plus fort et tu encaisseras mieux.</small>`; break;
      default:
    }
    annonces.evenement(e, state);
  }
  /** Un des objets trouvés vaut-il mieux que ce qu'on porte ? L'aide le dira une fois. */
  function noteTrouvaille(objets, state) { if (!faites.has('mieux') && objets?.some((o) => gainDe(R, state, o) > 0)) trouveMieux = true; }

  va('titre');
  mesure();

  return {
    update,
    /** À appeler pour chaque événement du jeu : annonces, quêtes, expérience, pastilles. */
    onEvent,
    /** Lance un sort comme si on touchait son bouton (index 0-5 ou nom). */
    pressSpell,
    /** Le bouton Attaque (barre d'espace), le bouton Manger (F), la vue suivante (V). */
    pressAttack: pressAttaque, pressEat: presseManger, nextView: vueSuivante,
    /** Le bouton d'action (touche E). */
    interact: agit,
    /** Joysticks : `stick.zone` et `stick.draw` se branchent sur createTouch. */
    stick,
    /** Une aide a servi, elle ne reviendra pas (voir AIDES) : 'marcher' | 'tourner' | 'loup' | 'approche' | 'sort'… */
    helpDone: aideFaite,
    /** Petite phrase au-dessus de la barre. */
    say: dit,
    openMenu: ouvreMenu, closeMenu: fermeMenu,
    /** Échap ou bouton retour : ferme ce qui est ouvert, sinon ouvre la pause. */
    toggleMenu() {
      if (avis.retour()) return;
      if (ecran === 'menu') fermeMenu();
      else if (ecran === 'carnet') va('jeu');
      else if (ecran === 'dialogue') dialogue.ferme();
      else if (ecran === 'relais') relais.retour();
      else if (tiroir.ouvert) tiroir.bascule(false);
      else ouvreMenu();
    },
    /** Ouvre une page : 'journal' | 'carte' | 'talents' | 'sac' | 'pause'. */
    openPage: ouvrePage,
    /** Ouvre la conversation : ce que renvoie dialogue(state, pnj) du cœur. */
    talk: parle,
    /** Point rouge sur le sac ou dans le tiroir : badge('sac', true). */
    badge: pastille,
    /** Image du personnage dans son cadre (vignettes.portrait) ; sans argument, le dessin de sa classe. */
    portrait(url) { photo = url || ''; classeH(''); if (photo) un(cadre, '.peint').innerHTML = `${icones.cadreVide()}<img alt="" src="${propre(photo)}">`; },
    /** Annonces à la main : annonces.grande({ sur, titre, sous, dessin }), annonces.petite({ sur, titre, dessin }). */
    annonces,
    /** Change de zone derrière un rideau qui porte son nom ; `pendant` (peut être async) fait le travail. Renvoie une promesse. */
    changeZone: change,
    /** Page de récit : { sur, titre, lignes:[…], bouton, theme, feux }. La promesse finit quand le joueur continue. La fin du chapitre s'ouvre toute seule. */
    story: raconte,
    /** Un écran fait ailleurs prend la place (true), ou la rend au jeu (false). */
    other: (oui) => va(oui ? 'autre' : 'jeu'),
    /** Préparation du jeu : part de 0 à 1, puis null. */
    loading: chargement,
    /** Message qui recouvre tout (image perdue, téléphone trop ancien) ; message(null) l'enlève. 3e valeur : secondes avant le bouton « Recharger ». */
    message,
    /** Un avis qui attend une réponse, par-dessus tout (voir avis.js) : avis.ouvre({ titre, lignes, choix }), avis.ferme(). */
    avis,
    /** Une phrase d'alerte en haut de la pause, tant que le souci dure ('' : plus de souci). */
    alerte: pause.alerte,
    /** Rideau sombre qui s'ouvre, pour cacher un changement de lieu. */
    curtain() { voile.animate([{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' }); },
    showTitle: () => va('titre'),
    play: () => va('jeu'),
    setQuality: pause.metQualite,
    get screen() { return ecran; },
    /** Le monde doit-il s'arrêter ? (pause, carnet, rideau, écran fait ailleurs ; pas pendant un dialogue) */
    get paused() { return ARRETE.has(ecran); },
    /** Couche vide sous l'interface, au-dessus de la 3D (nombres de dégâts…). */
    overlay,
    layout: zone,
    dispose() {
      stop.abort(); ro.disconnect(); roSuivi.disconnect(); annonces.dispose();
      for (const t of [sortie, raisonFin, gainFin, longT]) clearTimeout(t);
      root.replaceChildren(); root.classList.remove('ui');
    },
  };
}
