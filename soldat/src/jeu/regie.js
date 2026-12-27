// La régie : ce que l'histoire change (le camp se bâtit, la Blême recule) attend d'être vu. Les règles, elles, n'attendent pas : murs, chemins et sauvegarde
// suivent state.map tout de suite. La régie tient la carte que l'image montre, un peu en retard sur celle des règles, et dit ce qui change au moment où ça se voit.
//   regie.neuf(state)            une zone s'ouvre : tout est déjà en place, rien à raconter
//   regie.note(e, state)         un événement des règles. Vrai : la régie le garde, elle le dira elle-même
//   regie.update(dt, state, vue) à chaque image. vue : { calme, occupe, debout, cap, projette } (voir plus bas)
// Jamais elle ne tourne la caméra : ou bien on regarde, ou bien on s'approche. Ici, rien de l'image ni du navigateur : tout s'essaie sans écran.
import { ACCESSOIRES, ZONES } from '../core/zones.js';
import { creeBrume, distFormes } from '../core/brume.js';

export const REGIE = {
  souffle: 0.3,        // s : une page ou une conversation se ferme, la caméra revient, puis quelque chose peut commencer
  coup: 0.3,           // s : il faut le voir au moins ça : l'image qui balaie en tournant ne compte pas
  entre: 0.4,          // s entre deux chantiers
  ecart: 7,            // m : deux pièces plus éloignées que ça ne se bâtissent pas forcément ensemble
  loin: 45,            // m : au-delà, on ne voit pas bâtir ; une petite chose, moins loin encore (de : 14 m, plus 9 par mètre de haut)
  petit: 14, haut: 9,
  pres: 9,             // m : si près, et droit dessus, on va buter dedans : tout de suite. Si l'on ne fait que passer à côté, un moment pour se retourner
  contre: 3, patience: 3,
  voisin: 25,          // m : on est au camp, le chantier est à portée de vue, et pourtant on ne le voit pas…
  large: 2.5,          // … depuis tant de secondes : une seule pièce à l'image suffit, même en haut, sous la carte « Au camp »
  tard: 6, tourne: 5,  // … depuis tant de secondes : on prévient (« Au camp, derrière toi »), puis on laisse le temps de se tourner, et il se fait quand même
  bord: 15, touche: 7, // m : le bord de la Blême devant soi ; de quel côté qu'on regarde
  leve: 6,             // s : quand elle se lève partout, le ciel change : ça n'attend pas plus
  lignes: 2, rafale: 12,      // au plus tant de lignes « Au camp » en tant de secondes
};
const { hypot, min, max, abs, ceil, sin, cos } = Math;

/** Ce point de l'image (0 à 1, depuis le coin en haut à gauche) est-il vraiment sous les yeux ? Ni sous les bandeaux du haut, ni sous les boutons ; carte : ni, debout, sous la carte qui va le dire. */
export function utile(u, v, debout, carte = false) {
  if (u < 0.03 || u > 0.97) return false;
  return debout ? v > (carte ? 0.31 : 0.15) && v < 0.72 && !(u > 0.75 && v > 0.5) : v > 0.13 && v < 0.78 && !(u < 0.18 && v > 0.6) && !(u > 0.81 && v > 0.35);
}

const cleDe = (p) => `${p.type} ${p.x.toFixed(2)} ${p.z.toFixed(2)} ${(p.rot || 0).toFixed(2)} ${p.s || 1}`;
const parCle = (l) => new Map(l.map((p) => [cleDe(p), p]));
/** La place que prend une pièce (m³) ; un feu qui reprend compte comme une tente. */
const gros = (p) => { const A = ACCESSOIRES[p.type]; return A ? A.l * A.p * A.h * (p.s || 1) : 10; };
/** De quel côté est ce point, quand on regarde vers cap ? Rien à dire s'il est devant. */
export function cote(dx, dz, cap) {
  const devant = dx * sin(cap) + dz * cos(cap), droite = dz * sin(cap) - dx * cos(cap);
  return devant > abs(droite) ? '' : -devant > abs(droite) ? 'derrière toi' : droite > 0 ? 'à ta droite' : 'à ta gauche';
}
/** Un feu qu'on rallume compte comme une pièce : on attend aussi de le voir. */
const feu = ([x, z], evolution) => ({ type: 'feu', x, z, evolution });

/**
 * @param {object} o ce que la régie déclenche
 *   camp(anime), bleme(anime) : l'image rejoint regie.carte ; dit(e) : l'événement part vers l'écran ; direct(type) : cette pièce change sans spectacle, donc sans attendre (une cage qu'on ouvre)
 */
export function createRegie({ camp, bleme, dit, direct = () => false }) {
  /** Ce que l'image montre. Toujours le même objet : le décor et la Blême le gardent. */
  const carte = { constructions: [], feuxAllumes: [], brume: null, version: 0 };
  let regles = null, T = null;                 // la carte des règles que l'on suit ; les coins de cette zone que la Blême peut lâcher
  let groupes = [], coins = [], mots = [];     // chantiers et coins qui attendent, du plus ancien au plus récent ; mots : les « construit » du changement en cours
  let marche = null, vx = 0, vz = 0;           // où était le héros, et vers où il marche (0, 0 : il ne marche pas)
  let ouverts = new Set(), numero = 0, calme = 0, pause = 0, heure = 0, couleur = false, dites = [];

  // ───────── le camp ─────────
  const toutes = (map) => { const Z = ZONES[map.zone?.id], evs = (Z?.evolutions || []).filter((e) => e.allume && map.evolutions?.includes(e.id)); return [...(map.constructions || []), ...evs.flatMap((e) => e.allume.map((f) => feu(f, e.id)))]; };
  const montrees = () => [...carte.constructions, ...carte.feuxAllumes.map((f) => feu(f))];

  /** Les règles ont changé le camp : ce qui manque à l'image se range en groupes de pièces voisines. Ce qui attendait et n'est plus vrai est oublié. */
  function compare() {
    const veut = parCle(toutes(regles)), voulues = new Set(veut.keys()), la = parCle(montrees());
    for (const g of groupes) {
      g.entrent = g.entrent.filter((p) => veut.has(cleDe(p))); g.sortent = g.sortent.filter((p) => !veut.has(cleDe(p)));
      for (const p of g.entrent) veut.delete(cleDe(p));
      for (const p of g.sortent) la.delete(cleDe(p));
    }
    groupes = groupes.filter((g) => g.entrent.length || g.sortent.length);
    const reste = [...[...veut].filter(([c]) => !la.has(c)).map(([, p]) => ({ p, vient: true })), ...[...la].filter(([c]) => !voulues.has(c)).map(([, p]) => ({ p, vient: false }))];
    const lot = ++numero;
    while (reste.length) {
      const l = [reste.shift()];
      for (let i = 0; i < l.length; i++) for (let k = reste.length - 1; k >= 0; k--) if (hypot(reste[k].p.x - l[i].p.x, reste[k].p.z - l[i].p.z) < REGIE.ecart) l.push(...reste.splice(k, 1));
      groupes.push({ lot, mots: [], entrent: l.filter((o) => o.vient).map((o) => o.p), sortent: l.filter((o) => !o.vient).map((o) => o.p), attend: 0, vu: 0, tarde: 0 });
    }
    // chaque mot va avec le plus gros de ce qu'il raconte : la cuisine de Perrine, c'est son étal, pas sa marmite. Cinq portes se valent : la première qu'on voit le dit.
    // S'il n'y a rien à bâtir, il se dit au prochain moment calme.
    const seul = { lot, mots: [], entrent: [], sortent: [], attend: 0, vu: 0, tarde: 0 }, neufs = groupes.filter((g) => g.lot === lot);
    for (const e of mots) {
      const poids = neufs.map((g) => g.entrent.reduce((n, p) => n + (p.evolution === e.id ? gros(p) : 0), 0)), plus = max(0, ...poids);
      if (plus) neufs.forEach((g, i) => { if (poids[i] > plus * 0.6) g.mots.push(e); }); else if (e.texte) seul.mots.push(e);
    }
    mots = [];
    if (seul.mots.length) groupes.push(seul);
    const vite = groupes.filter((g) => [...g.entrent, ...g.sortent].some((p) => direct(p.type)));
    if (vite.length) joue(vite);
  }

  /** Est-ce le moment pour ce groupe ? On voit une bonne part de ce qui arrive, ou l'on est tout près, ou l'on tourne autour depuis un bon moment. Ce qui ne fait que partir n'attend personne. */
  function pret(g, dt, h, vue) {
    g.cote = '';
    if (!g.entrent.length) return !h.inCombat;
    let vus = 0, d = Infinity, droit = false, X = 0, Z = 0;
    const large = g.tarde > REGIE.large, carte = !large && g.mots.some((e) => e.texte);
    for (const p of g.entrent) {
      const e = hypot(p.x - h.x, p.z - h.z), haut = (ACCESSOIRES[p.type]?.h || 0.6) * (p.s || 1);
      d = min(d, e); X += (p.x - h.x) / g.entrent.length; Z += (p.z - h.z) / g.entrent.length; droit ||= e < REGIE.pres && vx * (p.x - h.x) + vz * (p.z - h.z) > e * 0.75;
      if (e < min(REGIE.loin, REGIE.petit + REGIE.haut * haut) && vue.projette(p.x, regles.height(p.x, p.z) + haut / 2, p.z, carte)) vus++;
    }
    if (!vus) g.cote = cote(X, Z, vue.cap);
    if ((g.contre = d < REGIE.contre)) return true;
    if (h.inCombat) return false;
    if ((g.vu = vus >= (large ? 1 : ceil(g.entrent.length / 2)) ? g.vu + dt : 0) > REGIE.coup) return true;
    if (d >= REGIE.pres) g.attend = 0; else if (droit || (g.attend += dt) > REGIE.patience) return true;
    if (d >= REGIE.voisin || (g.tarde += dt) < REGIE.tard) return false;
    if (g.mots.some((e) => e.texte)) { const l = g.mots; for (const o of groupes) { o.mots = o.mots.filter((e) => !l.includes(e)); if (o.lot === g.lot) o.appel = o.tarde; } annonce(l, g.cote); }
    return g.tarde > (g.appel ?? -9) + REGIE.tourne;
  }

  /** Ces groupes se bâtissent maintenant, d'un seul chantier, et on le dit. */
  function joue(l) {
    const entrent = l.flatMap((g) => g.entrent), partent = new Set(l.flatMap((g) => g.sortent.map(cleDe))), feux = new Set(regles.feuxAllumes || []);
    carte.constructions = [...carte.constructions.filter((p) => !partent.has(cleDe(p))), ...entrent.filter((p) => p.type !== 'feu')];
    carte.feuxAllumes = [...feux].filter((f) => carte.feuxAllumes.includes(f) || entrent.some((p) => p.type === 'feu' && p.x === f[0] && p.z === f[1]));
    carte.version++;
    groupes = groupes.filter((g) => !l.includes(g));
    camp(true);
    const mot = new Map(l.flatMap((g) => g.mots.map((e) => [e, g.contre ? '' : g.cote]))); for (const g of groupes) g.mots = g.mots.filter((e) => !mot.has(e));
    mot.forEach((ou, e) => annonce([e], ou));
  }
  const annonce = (l, ou) => l.forEach((e) => dis(ou ? { ...e, cote: ou } : e));
  /** Une ligne « Au camp ». Trop d'un coup : ce qui se bâtit se passe de légende. */
  function dis(e) {
    dites = dites.filter((t) => heure - t < REGIE.rafale);
    if (e.texte && dites.length >= REGIE.lignes) e = { ...e, texte: '' };
    if (e.texte) dites.push(heure);
    dit(e);
  }

  // ───────── la Blême ─────────
  /** Les points du bord qui reculera si ce coin s'ouvre (tous, s'il n'y a plus de Blême du tout) : de cinq mètres en cinq mètres. */
  function bordDe(coin) {
    const { grille, cote, maille, demi } = carte.brume, l = [];
    for (let j = 0, q = 0; j < cote; j++) for (let i = 0; i < cote; i++, q++) {
      if (abs(grille[q]) > 1.5) continue;
      const x = i * maille - demi, z = j * maille - demi;
      if (hypot(x, z) > regles.radius || (coin.t && distFormes(coin.t.formes, x, z) > -1.5) || l.some((p) => hypot(p.x - x, p.z - z) < 5)) continue;
      l.push({ x, z });
    }
    return l;
  }
  /** Est-ce le moment pour ce coin ? Son bord est sous nos yeux, ou droit devant, ou déjà sous nos pieds. */
  function lache(coin, dt, h, vue) {
    if (coin.t && coins.some((o) => o.t && o.t.id === coin.t.par)) return false;      // on n'y va que par un autre coin, qui attend encore
    if (coin.de !== carte.brume) { coin.de = carte.brume; coin.bord = bordDe(coin); }
    if (!coin.bord.length) return true;
    let vus = 0;
    for (const { x, z } of coin.bord) {
      const dx = x - h.x, dz = z - h.z, d = hypot(dx, dz);
      if (d < REGIE.touche) return true;
      if (h.inCombat) continue;
      if (d < REGIE.bord && dx * sin(vue.cap) + dz * cos(vue.cap) > d / 2) return true;
      if (d < REGIE.loin && vue.projette(x, regles.height(x, z) + 1.6, z)) vus++;
    }
    return (coin.vu = vus >= min(3, ceil(coin.bord.length / 2)) ? coin.vu + dt : 0) > REGIE.coup || (!coin.t && !h.inCombat && (coin.attend += dt) > REGIE.leve);
  }
  function ouvre(l) {
    coins = coins.filter((c) => !l.includes(c));
    for (const c of l) if (c.t) ouverts.add(c.t.id);
    carte.brume = coins.length ? creeBrume(T.filter((t) => ouverts.has(t.id)).flatMap((t) => t.formes), [...ouverts].join(), carte.brume) : regles.brume;
    carte.version++;
    bleme(true);
    for (const c of l) dit(c.e);
  }
  /** Déjà là où l'image montre encore la Blême (on s'est relevé ailleurs) : ce coin s'ouvre, et ceux par où l'on y va. */
  function dedans(h) {
    if (!carte.brume || carte.brume.dist(h.x, h.z) < -1 || (regles.brume && regles.brume.dist(h.x, h.z) > -1)) return [];
    const l = coins.filter((c) => !c.t || distFormes(c.t.formes, h.x, h.z) < 0);
    for (let i = 0; i < l.length; i++) { const par = l[i].t && coins.find((c) => c.t && c.t.id === l[i].t.par); if (par && !l.includes(par)) l.push(par); }
    return l;
  }

  return {
    carte,
    /** Reste-t-il quelque chose à montrer ? */
    get attend() { return groupes.length + coins.length > 0; },
    /** Quoi, pour les essais : une liste de pièces par chantier, le nom de chaque coin de la Blême. */
    get restes() { return [...groupes.map((g) => [...g.entrent, ...g.sortent].map(cleDe)), ...coins.map((c) => c.e.id || c.e.type)]; },
    neuf(state) {
      regles = state.map; T = ZONES[state.zone].territoires || null;
      Object.assign(carte, { constructions: regles.constructions || [], feuxAllumes: regles.feuxAllumes || [], brume: regles.brume || null }); carte.version++;
      ouverts = new Set(state.camp?.ouverts); groupes = []; coins = []; mots = []; dites = []; calme = pause = 0; couleur = false;
    },
    note(e, state) {
      if (state.map !== regles) return false;                    // une autre zone : son image n'est pas encore là
      switch (e.type) {
        case 'construit': mots.push(e); return true;
        case 'camp_change': compare(); return false;
        case 'camp_choix': couleur = true; return false;
        case 'territoire': coins.push({ e, t: T.find((t) => t.id === e.id), attend: 0, vu: 0 }); return true;
        case 'brume_levee': coins = [{ e, t: null, attend: 0, vu: 0 }]; return true;
        default: return false;
      }
    },
    /**
     * calme : on joue (ni page, ni conversation) ; occupe : un chantier n'est pas fini ; debout : l'écran est plus haut que large ;
     * cap : où regarde la caméra ; projette(x, y, z) : ce point du monde tombe-t-il dans l'image utile ?
     */
    update(dt, state, vue) {
      heure += dt; pause = vue.occupe ? REGIE.entre : pause - dt;
      const h = state.hero, l = marche ? hypot(h.x - marche.x, h.z - marche.z) : 0, va = l > 0.5 * dt && l < 20 * dt;      // plus vite : on l'a posé ailleurs
      vx = va ? (h.x - marche.x) / l : 0; vz = va ? (h.z - marche.z) / l : 0; marche = { x: h.x, z: h.z };
      calme = vue.calme && h.alive ? calme + dt : 0;
      if (calme < REGIE.souffle || state.map !== regles) return;
      if (couleur) { couleur = false; camp(true); }
      if (coins.length) { const l = new Set([...dedans(h), ...coins.filter((c) => lache(c, dt, h, vue))]); if (l.size) ouvre([...l]); }
      if (!groupes.length) return;
      const prets = groupes.filter((g) => pret(g, dt, h, vue));
      if (prets.length && pause <= 0) joue(prets.filter((g) => g.lot === prets[0].lot || g.contre));      // dans l'ordre, le plus ancien changement d'abord ; mais ce qu'on vient de bâtir de ses mains n'attend pas son tour
    },
  };
}
