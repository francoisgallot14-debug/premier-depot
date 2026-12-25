// Les annonces : montée de niveau, zone, lieu découvert, quête prête, coffre rare, Veilleuse rallumée.
// Une seule à la fois, courte, jamais au milieu d'un combat ; aucune ne prend le doigt.
// Aussi : le rideau d'un changement de zone et les pages de récit (début du jeu, fin de chapitre).
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, auToucher } from './menu.js';

const attends = (ms) => new Promise((r) => { setTimeout(r, ms); });
const RIDEAU_MIN = 1500;             // le temps de lire le nom, même si la zone est prête avant (ms)
const FONDU = 380;
const APRES_COMBAT = 0.7;            // un souffle entre la fin du combat et l'annonce (s)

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
/** Une tour : (x, y) son pied, s sa taille. Allumée, elle porte une flamme et une lueur. */
const tourR = (x, y, s, c, allumee, vacille) => `<g transform="translate(${x} ${y}) scale(${s})">${allumee ? '<circle cy="-62" r="74" fill="url(#rFeu)" class="halo-feu"/>' : ''}
  <path d="M-15 30L-9.6 -44H-14V-56H-8.4V-51H-3V-56H3V-51H8.4V-56H14V-44H9.6L15 30Z" fill="${c}"/>${allumee ? `<path class="feu-tour${vacille ? ' vacille' : ''}" d="M0 -90C8 -78 14 -72 12.6 -63C11.4 -57 6 -54 0 -54S-11.4 -57 -12.6 -63C-13.6 -70 -8 -72 -6 -78C-2 -80 .8 -84 0 -90Z" fill="#ffb545"/><path d="M0 -73C4 -68 6 -65 5 -60C4.2 -57 2.4 -56 0 -56S-4.2 -57 -5 -60C-5.6 -64 -1 -67 0 -73Z" fill="#fff0b8"/>` : ''}</g>`;
/** Le fond des rideaux. `allumee` : la Veilleuse du pays brûle. `feux` : pour un récit, les tours [{ x (0 à 1), y, s, allumee, vacille }]. */
function paysage(theme, allumee, feux) {
  const debout = innerHeight > innerWidth, L = debout ? 330 : 800, D = debout ? 330 : 0;     // debout, le ciel est plus haut
  const c = CIELS[theme] || CIELS.foret, h = des(31 + theme.length);
  const loin = theme === 'cols' ? cimes(h, 210, 120) : lisiere(h, theme, 236, 40, 26);
  const tours = (feux || [{ x: 0.73, y: 214, s: 1.05, allumee }]).map((f) => tourR(f.x * L, f.y, f.s * (debout && feux ? 0.62 : 1), c.plans[1], f.allumee, f.vacille)).join('');
  return `<svg class="paysage" viewBox="0 0 ${L} ${340 + D}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="rCiel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.ciel[0]}"/><stop offset=".55" stop-color="${c.ciel[1]}"/><stop offset=".86" stop-color="${c.ciel[2]}"/></linearGradient>
    <radialGradient id="rFeu"><stop stop-color="#ffcf6a" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb040" stop-opacity=".4"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>
    <linearGradient id="rBrume" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e2f1fa" stop-opacity="0"/><stop offset=".5" stop-color="#e2f1fa" stop-opacity=".3"/><stop offset="1" stop-color="#e2f1fa" stop-opacity="0"/></linearGradient></defs>
    <rect width="${L}" height="${340 + D}" fill="url(#rCiel)"/><g transform="translate(0 ${D})"><path d="${loin}" fill="${c.plans[0]}"/>${tours}
    <rect class="brume-r" x="-60" y="196" width="${L + 120}" height="70" fill="url(#rBrume)"/><path d="${lisiere(h, theme, 276, 62, 34)}" fill="${c.plans[1]}"/>
    <rect class="brume-r b" x="-60" y="250" width="${L + 120}" height="60" fill="url(#rBrume)" opacity=".7"/><path d="${lisiere(h, theme, 330, 90, 44)}" fill="${c.plans[2]}"/></g></svg>`;
}

// ───────────────────────── La file d'annonces ─────────────────────────
export function createAnnonces({ regles: R, reduit }) {
  const e = el('div', 'annonce', { role: 'status', 'aria-live': 'polite' });
  const lueur = el('div', 'lueur', { 'aria-hidden': 'true' });
  const rideau = el('section', 'ecran zone', { 'aria-live': 'polite', 'aria-label': 'Voyage' });
  const fin = el('section', 'ecran fin', { role: 'dialog', 'aria-modal': 'true' });
  let file = [], montre = null, minuteur = 0, combat = false, gele = false, rideauA = -1e9;

  /** Ajoute à la file. Une annonce au même titre remplace celle qui attend. */
  function ajoute(a) {
    file = file.filter((x) => x.titre !== a.titre || x.sur !== a.sur);
    file.push(a);
    file.sort((x, y) => (y.rang || 0) - (x.rang || 0));
    if (file.length > 5) file.length = 5;
    plusTard(90);                    // ce qui arrive au même instant se range d'abord
  }
  function plusTard(ms) { if (montre) return; clearTimeout(minuteur); minuteur = setTimeout(suivante, ms); }
  function suivante() {
    if (montre || gele || combat || !file.length) return;
    const a = montre = file.shift();
    e.className = `annonce ${a.genre}${a.dessin ? ' a-dessin' : ''}${a.niveau ? ' niveau' : ''}`;
    e.innerHTML = a.genre === 'grande'
      ? `${a.dessin ? `<div class="annonce-dessin">${a.dessin}</div>` : ''}${a.sur ? `<small>${propre(a.sur)}</small>` : ''}${a.titre ? `<strong${a.couleur ? ` style="color:${a.couleur}"` : ''}>${propre(a.titre)}</strong><i class="filet"></i>` : ''}${a.sous ? `<p>${a.html ? a.sous : propre(a.sous)}</p>` : ''}`
      : `${a.dessin ? `<i>${a.dessin}</i>` : ''}<span>${a.sur ? `<small>${propre(a.sur)}</small>` : ''}<b${a.couleur ? ` style="color:${a.couleur}"` : ''}>${propre(a.titre)}</b></span>`;
    void e.offsetWidth;
    e.classList.add('la');
    if (a.lueur && !reduit) { lueur.className = `lueur ${a.lueur}`; lueur.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0 }], { duration: a.duree + 600, easing: 'ease-out' }); }
    minuteur = setTimeout(() => {
      e.classList.remove('la');
      minuteur = setTimeout(() => { montre = null; suivante(); }, 420);
    }, a.duree);
  }
  /** Oublie ce qui dit déjà ce nom : un moment plus fort arrive. */
  function coupe(titre) {
    file = file.filter((x) => x.titre !== titre);
    if (montre?.titre !== titre) return;
    clearTimeout(minuteur); e.classList.remove('la');
    minuteur = setTimeout(() => { montre = null; suivante(); }, 300);
  }
  const grande = (a) => ajoute({ genre: 'grande', duree: 2900, ...a });
  const petite = (a) => ajoute({ genre: 'petite', duree: 2000, ...a });

  /** Traduit un événement du jeu en annonce. */
  function evenement(ev, state) {
    switch (ev.type) {
      case 'niveau': {
        const sort = ev.sorts?.length ? ev.sorts[ev.sorts.length - 1] : null, dits = [];
        if (sort) dits.push(`<b class="nouveau-sort"><i>${icones.medaillonSort(sort)}</i><span><small>Nouveau sort</small>${propre(R.SORTS[sort].nom)}</span></b>`);
        if (ev.spe) dits.push('<span>Le moment est venu de choisir ta voie</span>');
        else if (ev.points > 0) dits.push(`<span>${ev.points > 1 ? `${ev.points}${nb}points` : `1${nb}point`} de talent à placer</span>`);
        grande({ sur: 'Niveau', titre: String(ev.n), sous: dits.join(''), html: true, duree: sort ? 3900 : 3000, rang: 3, lueur: 'or', niveau: true });
        break;
      }
      case 'zone_entree': {
        const z = R.ZONES[ev.zone];
        file = file.filter((x) => !x.lieu);        // les endroits d'où l'on vient ne comptent plus
        if (performance.now() - rideauA > 6000) grande({ titre: z.nom, sous: z.sousTitre, rang: 1, lieu: true });   // sinon le rideau l'a déjà dit
        break;
      }
      case 'decouverte': grande({ sur: 'Lieu découvert', titre: ev.nom, duree: 2300, lieu: true }); break;
      case 'quete_prete': petite({ sur: 'Quête à rendre', titre: R.QUETES[ev.id].titre, dessin: icones.flamme('bleue'), duree: 2600, rang: 1 }); break;
      case 'coffre_ouvert': {
        if (ev.rare) grande({ sur: 'Coffre rare', titre: ev.objets?.[0] ? nomObjet(ev.objets[0]) : 'Une belle trouvaille', couleur: teinte(ev.objets?.[0]), sous: (ev.objets || []).slice(1).map(nomObjet).join(' · '), dessin: icones.icone('ouvrir'), rang: 2, lueur: 'or', duree: 3400 });
        else for (const o of (ev.objets || []).slice(0, 2)) trouve(o);
        break;
      }
      case 'loot_take': for (const o of ev.objets.slice(0, 3)) trouve(o); break;
      case 'quete_rendue': petite({ sur: 'Quête terminée', titre: R.QUETES[ev.id].titre, dessin: icones.icone('coche'), rang: 2 }); break;
      case 'veilleuse': {
        const z = R.ZONES[ev.zone];
        coupe(z.veilleuse.nom);
        grande({ sur: 'Le feu est revenu', titre: z.veilleuse.nom, sous: 'La Blême recule', dessin: icones.flamme('doree'), rang: 4, lueur: 'grand', duree: 4600 });
        break;
      }
      case 'specialisation': { const s = R.SPECIALISATIONS[ev.spe]; grande({ sur: 'Ta voie', titre: s.nom, sous: `${s.passif.nom}${nb}: ${s.passif.texte}`, rang: 2, duree: 3600 }); break; }
      case 'rare': petite({ titre: 'Une bête rare rôde par ici', dessin: icones.icone('elite'), duree: 2600 }); break;
      default:
    }
  }
  const nomObjet = (o) => R.nomObjet(o);
  const teinte = (o) => (o && o.rarete !== 'commun' ? R.RARETES[o.rarete].couleur : '');
  const trouve = (o) => petite({ titre: nomObjet(o), couleur: teinte(o), dessin: icones.icone('sac') });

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
   * @param {{ sur?:string, titre:string, lignes:string[], bouton?:string, theme?:string, feux?:object[] }} o
   * `feux` : voir paysage() ; par défaut, trois feux et deux au loin, dont un qui vacille.
   */
  function montreFin(o) {
    // les tours encadrent le texte en paysage ; debout, elles sont dessous
    const feux = o.feux || (innerHeight > innerWidth
      ? [[0.15, 228, 1.1], [0.46, 214, 1.25], [0.78, 226, 1.05], [0.62, 200, 0.6, true], [0.92, 204, 0.55]]
      : [[0.092, 232, 1], [0.168, 216, 0.7], [0.908, 230, 0.92], [0.846, 210, 0.44, true], [0.806, 206, 0.38]]).map(([x, y, s, vacille]) => ({ x, y, s, allumee: true, vacille }));
    const lignes = o.lignes || [];
    fin.setAttribute('aria-label', o.titre);
    fin.innerHTML = `${paysage(o.theme || 'cols', false, feux)}<div class="fin-texte">${o.sur ? `<small>${propre(o.sur)}</small>` : ''}<h2>${propre(o.titre)}</h2><i class="filet"></i>${lignes.map((l, i) => `<p style="--d:${(0.7 + i * 1.5).toFixed(1)}s">${propre(l)}</p>`).join('')}</div>`;
    const b = bouton('gros', o.bouton || 'Continuer', `<span>${propre(o.bouton || 'Continuer')}</span>`);
    b.style.setProperty('--d', `${(0.9 + lignes.length * 1.5).toFixed(1)}s`);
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
    e, lueur, rideau, fin, grande, petite, evenement, ouvreRideau, montreFin,
    combat(v) { combat = v; if (!v) plusTard(APRES_COMBAT * 1000); },
    gele(v) { gele = v; if (!v) plusTard(350); },
    /** Tout oublier (nouvelle partie). */
    vide() { file = []; clearTimeout(minuteur); montre = null; e.classList.remove('la'); },
    get enAttente() { return file.length; },
    get bouton() { return un(fin, '.gros'); },
    dispose() { clearTimeout(minuteur); },
  };
}
