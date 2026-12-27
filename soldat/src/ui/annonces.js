// Les annonces : montée de niveau, zone, lieu découvert, quête prête, coffre rare, Veilleuse rallumée ; un coin de forêt qui s'ouvre, le camp qui grandit, un grade.
// Une seule à la fois, courte, jamais pendant un combat ni sur une conversation ; aucune ne prend le doigt.
// Aussi : le rideau d'un changement de zone et les pages de récit (début du jeu, fin de chapitre).
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher } from './menu.js';

const attends = (ms) => new Promise((r) => { setTimeout(r, ms); });
const RIDEAU_MIN = 1500;             // le temps de lire le nom, même si la zone est prête avant (ms)
const FONDU = 380;
const APRES_COMBAT = 0.7;            // un souffle entre la fin du combat et l'annonce (s)
const RETOUR = 700;                  // et après une page ou une conversation (ms) : ce qui change alors sous nos yeux passe d'abord (souffle, jeu/regie.js)
const LUE = 0.6;                     // une annonce coupée avant cette part de sa durée n'a pas été lue : elle reviendra
const PERIME = 5;                    // ce qui a attendu plus longtemps pendant un combat ne se dit plus (s) : le journal et le sac le disent encore ; `garde` y échappe
const LIEU = { reste: 30, marge: 6 };   // un lieu découvert ne se dit plus après tant de secondes, ni à tant de mètres de son bord
const CHEZ = { Les: 'Aux', Le: 'Au', La: 'À la' };

// ───────────────────────── Un paysage découpé, au bas du rideau ─────────────────────────
const des = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;
/** Couleurs du ciel (haut, bas), puis des plans, du plus loin au plus proche. */
const CIELS = {
  foret: { ciel: ['#12241d', '#2f5140', '#7f9a5c'], plans: ['#3f6249', '#274636', '#142a20'] },
  marais: { ciel: ['#141f22', '#33504e', '#8a9c79'], plans: ['#46635c', '#2b4543', '#132425'] },
  cols: { ciel: ['#141c2c', '#3a5270', '#b7c6cf'], plans: ['#6b86a1', '#3f5874', '#18253a'] },
};
function lisiere(h, theme, y, haut, pas) {
  let d = `M-20 400V${y}`;
  for (let x = -20; x < 830; x += pas * (0.6 + h() * 0.8)) {
    const s = haut * (0.55 + h() * 0.75), y0 = y + Math.sin(x / 90 + haut) * haut * 0.35, sorte = h();
    if (theme === 'cols' && sorte < 0.7 || theme === 'foret' && sorte < 0.45) d += `L${x} ${y0}l${s * 0.1} ${-s * 0.34}h${-s * 0.1}l${s * 0.17} ${-s * 0.34}h${-s * 0.08}L${x + s * 0.24} ${y0 - s}l${s * 0.15} ${s * 0.32}h${-s * 0.08}l${s * 0.17} ${s * 0.34}h${-s * 0.1}l${s * 0.1} ${s * 0.34}`;
    else if (theme === 'marais' && sorte < 0.4) d += `L${x} ${y0}l${s * 0.05} ${-s * 0.5}l${-s * 0.2} ${-s * 0.22}l${s * 0.04} ${-s * 0.03}l${s * 0.17} ${s * 0.13}l${s * 0.03} ${-s * 0.46}l${s * 0.03} 0l${s * 0.02} ${s * 0.36}l${s * 0.19} ${-s * 0.2}l${s * 0.03} ${s * 0.03}l${-s * 0.19} ${s * 0.33}l${s * 0.06} ${s * 0.56}`;
    else if (theme === 'marais' && sorte < 0.8) { d += `L${x} ${y0}`; for (let i = 0; i < 5; i++) { const q = s * (0.24 + h() * 0.3); d += `l${1.6 + h()} ${-q}l1.2 0l${0.6 + h()} ${q}`; } }
    else if (theme === 'cols') d += `L${x} ${y0}l${s * 0.3} ${-s * 0.2}l${s * 0.3} ${s * 0.2}`;
    else d += `L${x} ${y0}v${-s * 0.2}c${-s * 0.4} 0 ${-s * 0.4} ${-s * 0.5} ${-s * 0.06} ${-s * 0.5}c${s * 0.04} ${-s * 0.42} ${s * 0.62} ${-s * 0.42} ${s * 0.66} 0c${s * 0.34} 0 ${s * 0.3} ${s * 0.5} ${-s * 0.1} ${s * 0.5}v${s * 0.2}`;
  }
  return `${d}L830 ${y}V400Z`;
}
const cimes = (h, y, haut) => { let d = `M-20 400V${y}`; for (let x = -20; x < 830; x += 60 + h() * 50) d += `L${x} ${y - h() * haut * 0.3}L${x + 34 + h() * 20} ${y - haut * (0.5 + h() * 0.6)}`; return `${d}L840 ${y}V400Z`; };
/** Une tour : (x, y) son pied, s sa taille. Allumée, elle porte une flamme et une lueur. `meurt` : dans tant de secondes, son feu s'éteint et fume. */
const tourR = (x, y, s, c, allumee, vacille, meurt) => {
  const halo = '<circle cy="-62" r="74" fill="url(#rFeu)" class="halo-feu"/>', feu = `<path class="feu-tour${vacille ? ' vacille' : ''}" d="M0 -90C8 -78 14 -72 12.6 -63C11.4 -57 6 -54 0 -54S-11.4 -57 -12.6 -63C-13.6 -70 -8 -72 -6 -78C-2 -80 .8 -84 0 -90Z" fill="#ffb545"/><path d="M0 -73C4 -68 6 -65 5 -60C4.2 -57 2.4 -56 0 -56S-4.2 -57 -5 -60C-5.6 -64 -1 -67 0 -73Z" fill="#fff0b8"/>`;
  const groupe = (html, cls) => `<g class="${cls}" style="--d:${meurt}s">${html}</g>`, eteint = meurt != null;
  return `<g transform="translate(${x} ${y}) scale(${s})">${eteint ? groupe(halo, 'feu-meurt') : allumee ? halo : ''}
  <path d="M-15 30L-9.6 -44H-14V-56H-8.4V-51H-3V-56H3V-51H8.4V-56H14V-44H9.6L15 30Z" fill="${c}"/>${eteint ? groupe(feu, 'feu-meurt') + groupe(FUMEE, 'fumee') : allumee ? feu : ''}</g>`;
};
/** Ce qui reste d'un feu : une braise, et trois volutes qui montent l'une après l'autre. */
const FUMEE = `<ellipse cy="-56" rx="7.5" ry="2.6" fill="#c8542a"/>${[0, 1, 2].map((i) => `<path style="--i:${i}" d="M0 -58C-9 -68 8 -74 0 -85C-8 -96 9 -101 1 -113" fill="none" stroke="#c3d2ca" stroke-width="5.5" stroke-linecap="round"/>`).join('')}`;
/** Le fond des rideaux. `allumee` : la Veilleuse du pays brûle. `feux` : pour un récit, les tours [{ x (0 à 1), y, s, allumee, vacille, meurt }]. */
function paysage(theme, allumee, feux) {
  const debout = innerHeight > innerWidth, L = debout ? 330 : 800, D = debout ? 330 : 0;     // debout, le ciel est plus haut
  const c = CIELS[theme] || CIELS.foret, h = des(31 + theme.length);
  const loin = theme === 'cols' ? cimes(h, 210, 120) : lisiere(h, theme, 236, 40, 26);
  const tours = (feux || [{ x: 0.73, y: 214, s: 1.05, allumee }]).map((f) => tourR(f.x * L, f.y, f.s * (debout && feux ? 0.62 : 1), c.plans[1], f.allumee, f.vacille, f.meurt)).join('');
  return `<svg class="paysage" viewBox="0 0 ${L} ${340 + D}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="rCiel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.ciel[0]}"/><stop offset=".55" stop-color="${c.ciel[1]}"/><stop offset=".86" stop-color="${c.ciel[2]}"/></linearGradient>
    <radialGradient id="rFeu"><stop stop-color="#ffcf6a" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb040" stop-opacity=".4"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>
    <linearGradient id="rBrume" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e2f1fa" stop-opacity="0"/><stop offset=".5" stop-color="#e2f1fa" stop-opacity=".3"/><stop offset="1" stop-color="#e2f1fa" stop-opacity="0"/></linearGradient></defs>
    <rect width="${L}" height="${340 + D}" fill="url(#rCiel)"/><g transform="translate(0 ${D})"><path d="${loin}" fill="${c.plans[0]}"/>${tours}
    <rect class="brume-r" x="-60" y="196" width="${L + 120}" height="70" fill="url(#rBrume)"/><path d="${lisiere(h, theme, 276, 62, 34)}" fill="${c.plans[1]}"/>
    <rect class="brume-r b" x="-60" y="250" width="${L + 120}" height="60" fill="url(#rBrume)" opacity=".7"/><path d="${lisiere(h, theme, 330, 90, 44)}" fill="${c.plans[2]}"/></g></svg>`;
}

// ───────────────────────── La file d'annonces ─────────────────────────
/** Ce qu'un objet du sac apporte de plus que celui qu'on porte : 7, ou 0 s'il n'est pas meilleur (ou pas pour cette classe). */
export function gainDe(R, state, o) {
  const e = R.baseDe(o)?.emplacement;
  return e && R.peutPorter(state.hero.classe, o) ? Math.max(0, o.score - (state.equipement[e]?.score || 0)) : 0;
}

/** image(objet) : l'image d'un objet (adresse, promesse ou null). montree(a) : ce qui est à l'écran a changé (null : plus rien). */
export function createAnnonces({ regles: R, reduit, image, montree }) {
  const e = el('div', 'annonce', { role: 'status', 'aria-live': 'polite' });
  const lueur = el('div', 'lueur', { 'aria-hidden': 'true' });
  const rideau = el('section', 'ecran zone', { 'aria-live': 'polite', 'aria-label': 'Voyage' });
  const fin = el('section', 'ecran fin', { role: 'dialog', 'aria-modal': 'true' });
  let file = [], montre = null, montreA = 0, minuteur = 0, combat = false, combatA = 0, gele = false, rideauA = -1e9;

  /**
   * Ajoute à la file. Une annonce au même titre remplace celle qui attend. Le plus grand `rang` passe d'abord : la Veilleuse (4), un récit (3.5),
   * le grade (3.4), le passage qui s'ouvre (3.3), le camp qui change (3.2), la quête terminée (3.1), le niveau (3), une trouvaille (2)…
   * `vite` : cela change sous nos yeux, maintenant. Ce qui est à l'écran lui cède la place, et revient si on n'a pas eu le temps de le lire.
   */
  function ajoute(a) {
    file = file.filter((x) => x.titre !== a.titre || x.sur !== a.sur);
    a.ne = performance.now();
    file.push(a);
    range();
    if (a.vite && !combat && !gele && montre && !montre.vite && (montre.rang || 0) < a.rang) retire();
    plusTard(90);                    // ce qui arrive au même instant se range d'abord
  }
  function range() { file.sort((x, y) => (y.rang || 0) - (x.rang || 0)); if (file.length > 5) file.length = 5; }
  function plusTard(ms) { if (montre) return; clearTimeout(minuteur); minuteur = setTimeout(suivante, ms); }
  /** Encore vraie ? Une annonce peut attendre longtemps : `avant`, l'heure où elle ne vaut plus rien ; `vaut()`, ce qu'il faut pour la dire ; `garde`, elle passe même après un long combat. */
  const vaut = (a) => (!a.avant || performance.now() < a.avant) && (!a.vaut || a.vaut());
  function suivante() {
    if (montre || gele || combat) return;
    file = file.filter(vaut);
    if (!file.length) return;
    const a = montre = file.shift(), mieux = a.mieux > 0 ? `<em class="mieux" aria-label="Meilleur de ${a.mieux}">▲${nb}${a.mieux}</em>` : '';
    const dessin = a.image ? `<img alt="" src="${propre(a.image)}">` : a.dessin;
    e.className = `annonce ${a.genre}${a.classe ? ` ${a.classe}` : ''}`;
    e.style.setProperty('--r', a.teinte || '');
    e.innerHTML = a.genre === 'grande'
      ? `${dessin ? `<div class="annonce-dessin">${dessin}</div>` : ''}${a.sur ? `<small>${propre(a.sur)}</small>` : ''}${a.titre ? `<strong${a.teinte ? ' class="teinte"' : ''}>${propre(a.titre)}</strong>${mieux}<i class="filet"></i>` : ''}${a.sous ? `<p>${a.html ? a.sous : propre(a.sous)}</p>` : ''}`
      : `${dessin ? `<i>${dessin}</i>` : ''}<span>${a.sur ? `<small>${a.teinte ? '<u></u>' : ''}${propre(a.sur)}</small>` : ''}<b>${propre(a.titre)}</b>${a.plus ? `<em class="plus">${a.plus}</em>` : ''}</span>${mieux}`;
    void e.offsetWidth;
    e.classList.add('la');
    montreA = performance.now();
    montree?.(a);
    if (a.lueur && !reduit) { lueur.className = `lueur ${a.lueur}`; lueur.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0 }], { duration: a.duree + 600, easing: 'ease-out' }); }
    minuteur = setTimeout(efface, a.duree);
  }
  function efface() {
    clearTimeout(minuteur);
    e.classList.remove('la');
    minuteur = setTimeout(() => { montre = null; montree?.(null); suivante(); }, 420);
  }
  /** Une conversation s'ouvre, un combat commence : l'annonce s'en va tout de suite. Si on n'a pas eu le temps de la lire, elle reviendra. */
  function retire() {
    if (!montre || !e.classList.contains('la')) return;
    if (performance.now() - montreA < montre.duree * LUE) { file.unshift(montre); range(); }
    lueur.getAnimations().forEach((x) => x.cancel());
    efface();
  }
  /** Oublie ce qui dit déjà ce nom : un moment plus fort arrive. */
  function coupe(titre) {
    file = file.filter((x) => x.titre !== titre);
    if (montre?.titre !== titre) return;
    efface();
  }
  const grande = (a) => ajoute({ genre: 'grande', duree: 2900, ...a });
  const petite = (a) => ajoute({ genre: 'petite', duree: 2000, ...a });
  /** Un moment du récit, lu sans rien lâcher : un bandeau sombre sur toute la largeur, le temps qu'il faut pour le lire. */
  const recit = (texte) => grande({ sous: texte, classe: 'moment', garde: true, duree: Math.max(7000, 2600 + texte.length * 48), rang: 3.5 });

  /** Traduit un événement du jeu en annonce. */
  function evenement(ev, state) {
    switch (ev.type) {
      case 'niveau': {
        const sort = ev.sorts?.length ? ev.sorts[ev.sorts.length - 1] : null, dits = [];
        if (sort) dits.push(`<b class="nouveau-sort"><i>${icones.medaillonSort(sort)}</i><span><small>Nouveau sort</small>${propre(R.SORTS[sort].nom)}</span></b><span class="sort-texte">${propre(R.SORTS[sort].texte)}</span>`);
        if (ev.spe) dits.push('<span>Le moment est venu de choisir ta voie</span>');
        else if (ev.points > 0) dits.push(`<span>${ev.points > 1 ? `${ev.points}${nb}points` : `1${nb}point`} de talent à placer</span>`);
        grande({ sur: 'Niveau', titre: String(ev.n), sous: dits.join(''), html: true, duree: sort ? 6200 : 3000, rang: 3, garde: true, lueur: 'or', classe: `niveau${sort ? ' a-sort' : ''}` });
        break;
      }
      case 'zone_entree': {
        const z = R.ZONES[ev.zone];
        file = file.filter((x) => !x.lieu);        // les endroits d'où l'on vient ne comptent plus
        if (performance.now() - rideauA > 6000) grande({ titre: z.nom, sous: z.sousTitre, rang: 1, lieu: true });   // sinon le rideau l'a déjà dit
        break;
      }
      case 'decouverte': {                       // seulement tant qu'on y est : après un combat, on est parfois déjà loin
        const l = R.ZONES[state?.zone]?.lieux.find((x) => x.id === ev.lieu), h = state?.hero;
        grande({ sur: 'Lieu découvert', titre: ev.nom, duree: 2300, lieu: true, avant: performance.now() + LIEU.reste * 1000, vaut: l && (() => Math.hypot(h.x - l.x, h.z - l.z) < l.r + LIEU.marge) });
        break;
      }
      case 'quete_prete': petite({ sur: 'Quête à rendre', titre: R.QUETES[ev.id].titre, dessin: icones.flamme('bleue'), duree: 2600, rang: 1, garde: true, vaut: () => !state?.quetes || !!state.quetes.encours[ev.id] }); break;   // rendue entre-temps : rien à dire
      case 'coffre_ouvert': {
        const [o, ...autres] = ev.objets || [];
        if (ev.rare) avecImage(grande, o, { sur: 'Coffre rare', titre: o ? nomObjet(o) : 'Une belle trouvaille', teinte: teinte(o), mieux: o && gainDe(R, state, o), sous: autres.map(nomObjet).join(' · '), dessin: icones.icone('ouvrir'), classe: 'coffre-rare', rang: 2, garde: true, lueur: 'or', duree: 3400 });
        else for (const x of (ev.objets || []).slice(0, 2)) trouve(x, state);
        break;
      }
      case 'loot_drop': {                        // personne ne l'a laissé tomber : une récompense ou un coffre, et plus de place dans le sac
        if (ev.fromId != null) break;
        const ici = () => { const b = state.butins.find((x) => x.id === ev.id), h = state.hero; return !!b && Math.hypot(b.x - h.x, b.z - h.z) < 8; };
        petite({ titre: 'Sac plein : l’objet est à tes pieds.', dessin: icones.icone('sac'), duree: 3600, rang: 3, garde: true, vaut: ici });
        break;
      }
      case 'loot_take': for (const o of ev.objets.slice(0, 3)) trouve(o, state); break;
      case 'quete_abandonnee': coupe(R.QUETES[ev.id].titre); break;
      case 'quete_rendue': coupe(R.QUETES[ev.id].titre); petite({ sur: 'Quête terminée', titre: R.QUETES[ev.id].titre, dessin: icones.icone('coche'), rang: 3.1, quete: ev.id }); break;
      case 'quete_prise': passeALaSuite(); break;
      case 'renom': case 'repas_offert': case 'solde': apporte(ev); break;
      case 'territoire': ouvre(ev); break;
      case 'brume_levee':
        file = file.filter((x) => !x.territoires);
        grande({ sur: 'La Blême s’est levée', titre: 'Toute la forêt est ouverte', rang: 3.3, vite: true, garde: true, lueur: 'grand', classe: 'ouvre', duree: 4200 });
        break;
      case 'construit': {
        if (!ev.texte) break;
        const grade = file.find((x) => x.grade);            // le tableau arrive avec le grade : une seule annonce
        if (grade && !grade.plus) { grade.plus = propre(ev.texte); grade.duree = 4200; } else petite({ sur: ev.cote ? `${chezNous(state?.zone)}, ${ev.cote}` : chezNous(state?.zone), titre: ev.texte, dessin: icones.icone('batir'), duree: Math.max(2600, 1300 + ev.texte.length * 42), rang: 3.2, vite: true, garde: true, classe: 'camp' });
        break;
      }
      case 'promotion': petite({ grade: ev.rang, sur: 'Ton nouveau grade', titre: `${ev.nom} du Guet`, dessin: icones.insigne(R.GRADES[ev.rang].id), duree: 3000, rang: 3.4, garde: true, classe: 'promotion' }); break;
      case 'relais': relais(ev); break;
      case 'veilleuse': {
        const z = R.ZONES[ev.zone];
        coupe(z.veilleuse.nom);
        grande({ sur: 'Le feu est revenu', titre: z.veilleuse.nom, sous: 'La Blême recule', dessin: icones.flamme('doree'), rang: 4, garde: true, lueur: 'grand', duree: 4600 });
        break;
      }
      case 'specialisation': { const s = R.SPECIALISATIONS[ev.spe]; grande({ sur: 'Ta voie', titre: s.nom, sous: `${s.passif.nom}${nb}: ${s.passif.texte}`, rang: 2, garde: true, duree: 3600 }); break; }
      case 'rare': petite({ titre: 'Une bête rare rôde par ici', dessin: icones.icone('elite'), duree: 2600, avant: performance.now() + 15000 }); break;
      default:
    }
  }
  const nomObjet = (o) => R.nomObjet(o);
  /** Où l'on bâtit : « Au camp », « Aux Pilotis », « Au Relais du Grelot ». */
  const chezNous = (zone) => (R.ZONES[zone] && zone !== 'foret' ? R.ZONES[zone].refuge.nom.replace(/^(Les?|La) /, (_, a) => `${CHEZ[a]} `) : 'Au camp');
  /** Ce qu'une quête rendue vaut en plus de l'objet et de l'expérience, sur la même ligne qu'elle : renommée, repas offert, solde. */
  const APPORTS = {
    renom: (e) => [icones.insigne('garde'), `+${e.n}`, 'renommée'],
    repas_offert: (e) => [icones.icone('repas'), `+${e.n}`, 'repas'],
    solde: (e) => [icones.icone('pieces'), `+${e.pieces}`, 'pièces'],
  };
  function apporte(e) {
    const a = file.findLast((x) => x.quete);
    if (!a) return;
    const [dessin, n, mot] = APPORTS[e.type](e);
    a.plus = `${a.plus || ''}<span class="apport"><u>${dessin}</u>${n}<s> ${mot}</s></span>`;
    a.duree = 3400;
  }
  /** On a déjà accepté la suite : « Quête terminée » n'apprend plus rien. Ce qu'elle rapportait se lit avec le grade, s'il attend. */
  function passeALaSuite() {
    const grade = file.find((x) => x.grade), apports = file.map((x) => (x.quete && x.plus) || '').join('');
    file = file.filter((x) => !x.quete);
    if (grade && apports && !grade.plus) { grade.plus = apports; grade.duree = 3600; }
  }
  /** Plusieurs coins s'ouvrent d'un coup : un seul moment, qui les nomme tous. */
  function ouvre(e) {
    const a = file.find((x) => x.territoires), tous = [...(a?.territoires || []), e];
    file = file.filter((x) => x !== a);
    const noms = tous.map((t) => (/^(Les? |La |L’)/.test(t.nom) && t.nom !== tous[0].nom ? t.nom[0].toLowerCase() + t.nom.slice(1) : t.nom));
    grande({ territoires: tous, rang: 3.3, vite: true, garde: true, lueur: 'or', classe: 'ouvre', ...(tous.length < 2 ? { sur: 'Un passage s’ouvre', titre: e.nom, sous: e.texte, duree: 3800 }
      : { sur: 'La Blême recule', titre: `${tous.length} chemins s’ouvrent`, sous: `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`, duree: 4600 }) });
  }
  /** Ce qu'on vient de faire à un relais : seul le dernier geste compte. */
  function relais(e) {
    file = file.filter((x) => x.relais !== e.id);
    const qui = R.PNJS[e.qui]?.nom, sur = { planter: 'Ta lanterne brûle', reprendre: 'Tu reprends ta lanterne', rappeler: 'Plus personne n’y veille', poster: `${qui} y veille` }[e.action];
    petite({ relais: e.id, sur, titre: e.nom, dessin: icones.icone(e.action === 'reprendre' ? 'ramasser' : 'lanterne'), duree: 2600, rang: 1.5 });
  }
  const teinte = (o) => (o && o.rarete !== 'commun' ? R.RARETES[o.rarete].couleur : '');
  /** Un objet trouvé : son nom à l'encre, sa rareté par le bord et une pastille, son image, et ce qu'on y gagne. */
  const trouve = (o, state) => avecImage(petite, o, { sur: o.rarete === 'commun' ? '' : R.RARETES[o.rarete].nom, titre: nomObjet(o), teinte: teinte(o), mieux: gainDe(R, state, o), dessin: icones.icone('sac'), classe: 'objet', duree: 2700 });
  /** L'image se fabrique pendant que l'annonce attend son tour ; si elle arrive après, elle prend la place du dessin. */
  function avecImage(dis, o, a) {
    dis(a);
    const mienne = file.find((x) => x.titre === a.titre && x.sur === a.sur);
    Promise.resolve(o && image?.(o)).then((url) => {
      if (!url || !mienne) return;
      mienne.image = url;
      if (montre === mienne) un(e, a.classe === 'objet' ? 'i' : '.annonce-dessin').innerHTML = `<img alt="" src="${propre(url)}">`;
    }).catch(() => {});
  }

  // ───────── Rideau de voyage ─────────
  /** @param {{nom, sousTitre?, theme?, niveaux?:[number,number], allumee?:boolean}} z @param {() => any} [pendant] ce qui se fait derrière */
  async function ouvreRideau(z, pendant) {
    rideau.innerHTML = `${paysage(z.theme || z.id || 'foret', z.allumee)}<div class="zone-nom"><h2>${propre(z.nom)}</h2><i class="filet"></i><p>${propre(z.sousTitre || '')}</p>${z.niveaux ? `<small>Niveaux ${z.niveaux[0]} à ${z.niveaux[1]}</small>` : ''}</div>`;
    const t = performance.now();
    await attends(FONDU);            // le jeu est caché : on peut travailler
    try { await pendant?.(); } finally {
      await attends(Math.max(0, RIDEAU_MIN - (performance.now() - t)));
      rideauA = performance.now();
    }
  }

  // ───────── Page de récit ─────────
  let suite = null;
  /**
   * @param {{ sur?:string, titre:string, lignes:string[], bouton?:string, theme?:string, eteint?:number, feux?:object[] }} o
   * `feux` : voir paysage() ; par défaut, trois feux et deux au loin, dont un qui vacille.
   * `allumee` : une seule tour, celle de la forêt, qui brûle ou non.
   * `eteint` : la plus grande tour s'éteint quand paraît la ligne de ce numéro (0 : la première), et plus rien ne vacille.
   */
  function montreFin(o) {
    const quand = (i) => 0.7 + i * 1.5;          // la ligne i paraît après tant de secondes
    // les tours encadrent le texte en paysage ; debout, elles sont dessous. La plus grande est la première.
    const feux = o.feux || (innerHeight > innerWidth
      ? [[0.46, 214, 1.25], [0.15, 228, 1.1], [0.78, 226, 1.05], [0.62, 200, 0.6, true], [0.92, 204, 0.55]]
      : [[0.092, 232, 1], [0.168, 216, 0.7], [0.908, 230, 0.92], [0.846, 210, 0.44, true], [0.806, 206, 0.38]])
      .slice(0, o.allumee == null ? 5 : 1).map(([x, y, s, vacille], i) => ({ x, y, s, allumee: o.allumee ?? true, vacille: vacille && o.eteint == null, meurt: !i && o.eteint != null ? quand(o.eteint) + 0.7 : null }));
    const lignes = o.lignes || [];
    fin.setAttribute('aria-label', o.titre);
    fin.innerHTML = `${paysage(o.theme || 'cols', false, feux)}<div class="fin-texte">${o.sur ? `<small>${propre(o.sur)}</small>` : ''}<h2>${propre(o.titre)}</h2><i class="filet"></i>${lignes.map((l, i) => `<p style="--d:${quand(i).toFixed(1)}s">${propre(l)}</p>`).join('')}</div>`;
    const b = bouton('gros', o.bouton || 'Continuer', `<span>${propre(o.bouton || 'Continuer')}</span>`);
    b.style.setProperty('--d', `${(quand(lignes.length) + 0.2).toFixed(1)}s`);
    fin.append(b);
    fin.classList.remove('vite');
    return new Promise((r) => {
      suite = r;
      auToucher(b, () => { const f = suite; suite = null; f?.(); });
      // un toucher ailleurs montre tout de suite le reste du texte
      fin.onpointerup = (ev) => { if (!b.contains(ev.target)) fin.classList.add('vite'); };
    });
  }

  return {
    e, lueur, rideau, fin, grande, petite, recit, evenement, ouvreRideau, montreFin,
    /** Un combat commence ou finit. Rien ne reste sur l'ennemi ; après, on ne dit que ce qui est encore frais, ou qui compte (`garde`). */
    combat(v) {
      if (v === combat) return;
      combat = v;
      const t = performance.now();
      if (v) { combatA = t; retire(); return; }
      for (const a of file) a.attente = (a.attente || 0) + t - Math.max(combatA, a.ne);
      file = file.filter((a) => a.garde || a.attente < PERIME * 1000);
      plusTard(APRES_COMBAT * 1000);
    },
    /** Un écran ou une conversation prend la place (true), ou la rend. */
    gele(v) { gele = v; if (!v) plusTard(RETOUR); else retire(); },
    /** Tout oublier (nouvelle partie). */
    vide() { file = []; clearTimeout(minuteur); montre = null; e.classList.remove('la'); montree?.(null); },
    get enAttente() { return file.length; },
    /** Y a-t-il quelque chose à lire en ce moment ? */
    get visible() { return !!montre; },
    get bouton() { return un(fin, '.gros'); },
    dispose() { clearTimeout(minuteur); },
  };
}
