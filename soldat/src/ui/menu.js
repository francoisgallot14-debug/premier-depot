// Ce que tous les écrans partagent : petits outils pour écrire dans la page, matières (papier, cuir),
// le tiroir de boutons qui se déplie, le carnet à onglets (journal, carte, talents) et la pause.
import * as icones from './icons.js';
import { appli } from '../appli.js';

export const nb = '\u00a0';          // espace insécable
/** Colle les nombres à leur unité (« 3 s ») et la ponctuation double à son mot. */
export const insecable = (t = '') => t.replace(/(\d) (?=\S)/g, `$1${nb}`).replace(/ ([:;!?»])/g, `${nb}$1`).replace(/« /g, `«${nb}`);
/** Texte venu des données : jamais lu comme du code de page. */
export const propre = (t = '') => insecable(String(t)).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/** Crée un élément. `attrs` : attributs ; `html` : contenu. */
export function el(tag, cls, attrs, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  return e;
}
export const bouton = (cls, label, html) => el('button', cls, { type: 'button', 'aria-label': label }, html);
export const un = (p, s) => p.querySelector(s);

/** Garde la dernière valeur écrite : n'écrit que si elle change. */
export function memo(ecrire) {
  let avant;
  return (v) => { if (v !== avant) { avant = v; ecrire(v); } };
}
export const texte = (e) => memo((v) => { e.textContent = v; });
export const classe = (e, nom) => memo((v) => { e.classList.toggle(nom, !!v); });

/** Un bouton qui répond au doigt même si d'autres doigts sont posés (l'événement click, lui, ne vient pas toujours). */
export function auToucher(b, f) {
  let id = null, fait = -1e9;
  b.addEventListener('pointerdown', (e) => { if (e.button) return; id = e.pointerId; b.classList.add('appui'); });
  const fin = (e, ok) => {
    if (e.pointerId !== id) return;
    id = null;
    b.classList.remove('appui');
    if (!ok) return;
    const r = b.getBoundingClientRect(), m = 14;
    if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return;
    fait = e.timeStamp;
    f(e);
  };
  b.addEventListener('pointerup', (e) => fin(e, true));
  b.addEventListener('pointercancel', (e) => fin(e, false));
  b.addEventListener('click', (e) => { if (e.timeStamp - fait > 700) f(e); });   // clavier, lecteur d'écran
  return b;
}
/** Dit au style qu'une page défilante continue plus bas (classe « encore » : elle s'estompe au bord). À rappeler quand son contenu change. */
export function resteABas(e) {
  const regarde = () => e.classList.toggle('encore', e.scrollHeight - e.scrollTop - e.clientHeight > 6);
  if (!e.dataset.suivi) { e.dataset.suivi = 'oui'; e.addEventListener('scroll', regarde, { passive: true }); }
  regarde();
}
/** Un bouton qui demande confirmation : le premier toucher change son texte, le second agit. */
export function deuxFois(b, question, f) {
  const mot = un(b, 'span'), normal = mot.textContent;
  let sur = 0;
  const annule = () => { clearTimeout(sur); sur = 0; b.classList.remove('sur'); mot.textContent = normal; };
  auToucher(b, () => {
    if (sur) { annule(); f(); return; }
    b.classList.add('sur');
    mot.textContent = question;
    sur = setTimeout(annule, 2600);
  });
  return annule;
}

// ───────────────────────── Matières ─────────────────────────
/** Deux petites images qui se répètent sans couture : les fibres du papier et le grain du cuir. Calculées une fois. */
let matieres = null;
function fabriqueMatieres() {
  if (matieres) return matieres;
  let g = 77;
  const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const carreau = (T, dessine) => {
    const c = document.createElement('canvas');
    c.width = c.height = T;
    const x = c.getContext('2d');
    // chaque trait est dessiné neuf fois : ce qui sort d'un bord rentre par l'autre
    dessine((f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { x.setTransform(1, 0, 0, 1, i * T, j * T); f(x); } }, T);
    return `url(${c.toDataURL('image/png')})`;
  };
  const papier = carreau(220, (partout, T) => {
    for (let i = 0; i < 26; i++) {                   // grandes taches très pâles
      const x = h() * T, y = h() * T, r = 18 + h() * 46, c = h() > 0.5 ? '120,74,30' : '255,250,235';
      partout((g2) => { const d = g2.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, `rgba(${c},.055)`); d.addColorStop(1, `rgba(${c},0)`); g2.fillStyle = d; g2.fillRect(x - r, y - r, 2 * r, 2 * r); });
    }
    for (let i = 0; i < 170; i++) {                  // fibres
      const x = h() * T, y = h() * T, a = h() * 6.3, l = 3 + h() * 9, o = 0.03 + h() * 0.07;
      partout((g2) => { g2.strokeStyle = `rgba(${i % 3 ? '96,60,28' : '255,252,240'},${o})`; g2.lineWidth = 0.7; g2.beginPath(); g2.moveTo(x, y); g2.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.7) * l * 1.6, y + Math.sin(a + 0.7) * l * 1.6); g2.stroke(); });
    }
  });
  const cuir = carreau(160, (partout, T) => {
    for (let i = 0; i < 900; i++) {                  // grain : petites bosses éclairées par le haut
      const x = h() * T, y = h() * T, r = 1.1 + h() * 1.9, o = 0.05 + h() * 0.09;
      partout((g2) => { g2.fillStyle = `rgba(0,0,0,${o})`; g2.beginPath(); g2.ellipse(x, y + 0.8, r, r * 0.8, 0, 0, 7); g2.fill(); g2.fillStyle = `rgba(255,214,168,${o * 0.55})`; g2.beginPath(); g2.ellipse(x, y - 0.4, r * 0.8, r * 0.5, 0, 0, 7); g2.fill(); });
    }
  });
  return (matieres = { papier, cuir });
}
export function poseMatieres(root) {
  const m = fabriqueMatieres();
  root.style.setProperty('--papier', m.papier);
  root.style.setProperty('--cuir', m.cuir);
}

// ───────────────────────── Le tiroir : Journal, Talents, Pause (le sac et la carte ont leur bouton à l'écran) ─────────────────────────
/** Ce que le bouton du haut déplie. */
export const TIROIR = [
  { id: 'journal', nom: 'Journal' },
  { id: 'talents', nom: 'Talents' },
  { id: 'pause', nom: 'Pause' },
];
/**
 * @param {(id:string) => void} choisit appelé avec l'id touché
 * @returns {{ bouton, tiroir, ouvert:boolean, bascule(v?), pastille(id, oui) }} deux éléments à poser dans la page
 */
export function createTiroir(choisit) {
  const b = bouton('rond btn-menu', 'Menu', `${icones.iconeMenu()}<i class="pastille"></i>`);
  const tiroir = el('div', 'tiroir', { role: 'menu', 'aria-label': 'Menu' });
  const cases = {};
  let ouvert = false;
  const neuf = new Set(), signale = classe(b, 'neuf');
  for (const [i, t] of TIROIR.entries()) {
    const c = bouton('tiroir-case', t.nom, `<span class="jeton">${icones.icone(t.id)}</span><small>${t.nom}</small><i class="pastille"></i>`);
    c.setAttribute('role', 'menuitem');
    c.dataset.id = t.id;
    c.style.setProperty('--i', i);
    auToucher(c, () => { bascule(false); choisit(t.id); });
    tiroir.append(c);
    cases[t.id] = { c, neuf: classe(c, 'neuf') };
  }
  function bascule(v = !ouvert) {
    if (v === ouvert) return;
    ouvert = v;
    tiroir.classList.toggle('ouvert', v);
    tiroir.inert = !v;
    b.classList.toggle('ouvert', v);
    b.setAttribute('aria-expanded', String(v));
  }
  tiroir.inert = true;
  b.setAttribute('aria-expanded', 'false');
  auToucher(b, () => bascule());
  return {
    bouton: b, tiroir, bascule,
    get ouvert() { return ouvert; },
    /** Point rouge : il y a quelque chose à voir (point de talent, objet nouveau). */
    pastille(id, oui) {
      if (oui) neuf.add(id); else neuf.delete(id);
      cases[id]?.neuf(oui);
      signale(neuf.size > 0);
    },
  };
}

// ───────────────────────── Le carnet : trois onglets, une page ─────────────────────────
/**
 * @param {{ pages: {id, nom, e:HTMLElement, ouvre(state, quoi), ferme?()}[], surPage?:(id) => void, onFerme:() => void }} o   surPage : on arrive sur cette page
 * @returns {{ e, page, ouvre(id, state, quoi), quitte(), rafraichit(state), pastille(id, oui) }}
 */
export function createCarnet({ pages, surPage, onFerme }) {
  const e = el('section', 'ecran carnet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Carnet' });
  const reliure = el('div', 'reliure'), feuille = el('div', 'feuille');
  const onglets = el('div', 'onglets', { role: 'tablist' });
  const fermer = bouton('rond carnet-fermer', 'Fermer', icones.iconeFermer());
  let page = null, etat = null;
  const par = {};
  for (const p of pages) {
    const b = bouton('onglet', p.nom, `<span>${icones.icone(p.id)}</span><b>${p.nom}</b><i class="pastille"></i>`);
    b.setAttribute('role', 'tab');
    auToucher(b, () => ouvre(p.id, etat));
    onglets.append(b);
    p.e.classList.add('page');
    p.e.setAttribute('role', 'tabpanel');
    p.e.hidden = true;
    feuille.append(p.e);
    par[p.id] = { p, b, neuf: classe(b, 'neuf') };
  }
  auToucher(fermer, onFerme);
  reliure.append(feuille, onglets, fermer);
  e.append(reliure);
  e.addEventListener('pointerup', (ev) => { if (ev.target === e) onFerme(); });
  function ouvre(id, state, quoi) {
    etat = state;
    if (page !== id) {
      if (page) { par[page].p.ferme?.(); par[page].p.e.hidden = true; }
      page = id;
      for (const k in par) { par[k].b.setAttribute('aria-selected', String(k === id)); }
      e.dataset.page = id;
      par[id].p.e.hidden = false;
    }
    surPage?.(id);
    par[id].p.ouvre(state, quoi);
  }
  return {
    e, fermer, ouvre,
    get page() { return page; },
    /** On referme le carnet : la page range ce qui n'était que de passage. */
    quitte() { if (page) par[page].p.ferme?.(); },
    rafraichit(state) { if (page) par[page].p.ouvre(state); },
    pastille(id, oui) { par[id]?.neuf(oui); },
  };
}

// ───────────────────────── Pause ─────────────────────────
const QUALITES = [['auto', 'Auto'], ['economie', 'Économie'], ['belle', 'Belle']];
/**
 * @param {{ quality?:string, onQuality?, onReprend:()=>void, onRestart?:()=>void, onTitre?:()=>void,
 *   vues?:{id,nom}[], vue?:()=>string, onVue?:(id)=>void, braises?:boolean, onBraises?:(oui)=>void, onCopie?:()=>string, signal:AbortSignal }} o
 *   vues : les vues de la caméra (camera.js) ; une rangée de boutons pour en choisir une.
 *   braises : les braises qui volent vers le prochain but ; onBraises : le joueur en veut, ou pas. Sans onBraises, pas de rangée.
 *   onTitre : « Écran titre » (la partie est gardée) ; sans lui, « Recommencer ».
 *   onCopie : renvoie le texte de la partie ; « Copier ma partie » apparaît.
 */
export function createPause(o) {
  const e = el('section', 'ecran menu', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' });
  // la planche, ses rivets et son titre ne bougent pas ; c'est ce qu'il y a dessus qui défile
  const planche = el('div', 'planche', {}, '<i class="coin a"></i><i class="coin b"></i><i class="coin c"></i><i class="coin d"></i><h2>Pause</h2><div class="planche-corps defile"></div>'), corps = un(planche, '.planche-corps');
  const reprendre = auToucher(bouton('gros', 'Reprendre', '<span>Reprendre</span>'), o.onReprend);
  /** Une rangée de boutons dont un seul est choisi : [[valeur, texte]…]. Rend { e, met(valeur) }. */
  function rangeeChoix(nom, label, liste, choisit) {
    const e = el('div', 'reglage', { role: 'radiogroup', 'aria-label': label }, `<label>${nom}</label><div class="choix"></div>`);
    const boutons = liste.map(([v, t]) => {
      const b = el('button', '', { type: 'button', role: 'radio' }, t);
      auToucher(b, () => { met(v); choisit(v); });
      un(e, '.choix').append(b);
      return [v, b];
    });
    const met = memo((q) => { for (const [v, b] of boutons) b.setAttribute('aria-checked', String(v === q)); });
    return { e, met };
  }
  const qualite = rangeeChoix('Qualité', 'Qualité de l’image', QUALITES, (q) => o.onQuality?.(q)), metQualite = qualite.met;
  metQualite(o.quality || 'auto');
  const vue = o.vues?.length > 1 ? rangeeChoix('Vue', 'Hauteur de la vue', o.vues.map((v) => [v.id, v.nom]), (v) => o.onVue?.(v)) : null;
  vue?.e.classList.add('vues');
  const braises = o.onBraises ? rangeeChoix(`${icones.flamme()}Chemin de braises`, 'Des braises montrent où aller', [['oui', 'Oui'], ['non', 'Non']], (v) => o.onBraises(v === 'oui')) : null;
  braises?.e.classList.add('braises');
  braises?.met(o.braises === false ? 'non' : 'oui');

  const rangee = el('div', 'rangee');
  const plein = bouton('petit', 'Plein écran', `${icones.iconePleinEcran()}<span>Plein écran</span>`);
  const quitte = bouton('petit', o.onTitre ? 'Écran titre' : 'Recommencer', `<span>${o.onTitre ? 'Écran titre' : 'Recommencer'}</span>`);
  let pasSur = () => {};
  if (o.onTitre) auToucher(quitte, () => o.onTitre());               // la partie est gardée : rien à confirmer
  else pasSur = deuxFois(quitte, `Vraiment${nb}?`, () => o.onRestart?.());
  rangee.append(plein, quitte);
  const colonne = el('div', 'colonne'), alerte = el('p', 'alerte', { role: 'status', hidden: '' });
  colonne.append(alerte, reprendre, qualite.e, ...(vue ? [vue.e] : []), ...(braises ? [braises.e] : []), rangee);
  if (o.onCopie) {
    const copier = bouton('petit', 'Copier ma partie', '<span>Copier ma partie</span>');
    auToucher(copier, () => copie(o.onCopie() || '', un(copier, 'span')));
    const r = el('div', 'rangee');
    r.append(copier);
    colonne.append(r);
  }
  // le texte de la partie, à copier à la main : un téléphone, ou la page qui montre le jeu, peut refuser le presse-papiers
  const main = el('div', 'copie-main', { role: 'dialog', 'aria-label': 'Le texte de ta partie' }, `<div class="copie-page"><h3>Ta partie</h3><p>Ton téléphone refuse la copie automatique. Garde le doigt appuyé sur le texte, puis «${nb}Copier${nb}».</p><textarea class="defile" readonly spellcheck="false" aria-label="Le texte de ta partie"></textarea></div>`);
  const champ = un(main, 'textarea'), tout = bouton('papier-btn', 'Tout sélectionner', '<span>Tout sélectionner</span>'), note = bouton('papier-btn plein', 'C’est noté', '<span>C’est noté</span>');
  const choisitTout = () => { champ.focus({ preventScroll: true }); champ.select(); champ.setSelectionRange(0, champ.value.length); };
  const range = () => { main.hidden = true; champ.value = ''; };
  auToucher(tout, choisitTout);
  auToucher(note, range);
  { const r = el('div', 'rangee'); r.append(tout, note); main.firstChild.append(r); }
  main.hidden = true;
  /** Met un texte dans le presse-papiers ; si c'est refusé, on montre le texte. */
  async function copie(t, mot) {
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch {
      champ.value = t; main.hidden = false; choisitTout();
      try { ok = document.execCommand('copy'); } catch { /* refusé aussi */ }
      if (ok) range();
    }
    if (!ok) return;
    mot.textContent = 'Partie copiée';
    setTimeout(() => { mot.textContent = 'Copier ma partie'; }, 2200);
  }
  const gestes = `Touche un ennemi ou un ami${nb}: tu le choisis. Bouton Attaque${nb}: frapper${nb}; encore une fois${nb}: arrêter. Joystick gauche${nb}: avancer, reculer, pas de côté. Joystick droit${nb}: tourner et regarder. En haut de l’écran${nb}: glisse pour regarder autour de toi sans te tourner, pince pour zoomer.`;
  colonne.append(el('p', 'gestes', {}, gestes));       // couché ; debout, ce texte est sous les sorts
  const rappel = el('ul', 'rappel', { 'aria-label': 'Tes sorts' });
  corps.append(colonne, rappel);
  e.append(planche, main);
  e.addEventListener('pointerup', (ev) => { if (ev.target === e) o.onReprend(); });

  const docu = document.documentElement;
  const enPlein = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let pleinPossible = false;
  try { pleinPossible = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); } catch { /* cadre isolé */ }
  plein.hidden = !pleinPossible || !!appli;            // l'application est toujours en plein écran
  auToucher(plein, () => {
    try {
      const p = enPlein() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
        : (docu.requestFullscreen || docu.webkitRequestFullscreen).call(docu, { navigationUI: 'hide' });
      // couché, c'est plus confortable à deux pouces ; tous les téléphones ne l'acceptent pas
      p?.then?.(() => { try { if (enPlein()) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* refusé */ } }, () => { plein.hidden = true; });
    } catch { plein.hidden = true; }
  });
  document.addEventListener('fullscreenchange', () => { un(plein, 'span').textContent = enPlein() ? 'Réduire' : 'Plein écran'; }, { signal: o.signal });

  return {
    e, reprendre, metQualite,
    /** Le menu vient de s'ouvrir : on le voit d'en haut, et la vue a pu changer pendant le jeu (touche V). */
    relisVue() { vue?.met(o.vue?.()); corps.scrollTop = 0; resteABas(corps); },
    /** Ce qui ne va pas, au-dessus de « Reprendre » : « Ce téléphone ne garde pas ta partie… ». */
    alerte(t) { alerte.textContent = t || ''; alerte.hidden = !t; },
    /** En quittant le menu : plus rien d'ouvert par-dessus, plus rien à confirmer. */
    pasSur() { pasSur(); range(); },
    /** La liste des sorts : [{ id, nom, texte }], ceux que le joueur connaît. */
    sorts(liste) {
      rappel.innerHTML = liste.map((s) => `<li><i>${icones.medaillonSort(s.id)}</i><span><b>${propre(s.nom)}</b>${propre(s.texte)}</span></li>`).join('') + `<li class="gestes"><span>${gestes}</span></li>`;
      rappel.classList.toggle('beaucoup', liste.length > 5);
    },
  };
}
