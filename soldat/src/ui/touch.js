// Les doigts : chacun a UN rôle du toucher au lever (joystick gauche, joystick droit, regarder autour, pincement),
// et un toucher bref vise un loup.
// Les boutons (sorts, menu) sont des éléments à part : ils marchent pendant que d'autres doigts sont posés.
// Aussi : clavier et souris pour essayer sur ordinateur.

/** Réglages du toucher. Distances en pixels, durées en millisecondes. */
export const TOUCHER = {
  course: 56,          // distance du pouce pour pousser à fond
  courseMin: 20,       // au ras de l'écran, la course raccourcit, mais pas plus que ça
  zoneMorte: 0.12,     // part de la course sans effet
  plein: 0.94,         // vitesse max atteinte un peu avant le bord
  courbe: 1.25,        // 1 = linéaire ; plus grand = plus fin au centre
  suite: 1.4,          // au-delà de course × suite, la base suit le pouce
  tapMs: 300,
  tapPx: 12,
  glissePx: 7,         // hors des joysticks : avant ça, le doigt n'a pas encore fait tourner la caméra
  pincePx: 14,         // écart à partir duquel deux doigts deviennent un pincement
};

// Au clavier : ZQSD pour le joystick gauche, les flèches pour le droit. [joystick, x, y]
const TOUCHES = {
  KeyW: ['gauche', 0, 1], KeyS: ['gauche', 0, -1], KeyA: ['gauche', -1, 0], KeyD: ['gauche', 1, 0],
  ArrowUp: ['droite', 0, 1], ArrowDown: ['droite', 0, -1], ArrowLeft: ['droite', -1, 0], ArrowRight: ['droite', 1, 0],
};
/** Les pages du menu, par la lettre écrite sur la touche. */
const PAGES = { i: 'sac', j: 'journal', m: 'carte', t: 'talents' };
/** Ce qui peut défiler sous le doigt. */
const DEFILE = '.menu, .defile, .pe, .carte-legende, .talent-detail, .journal-corps';

/**
 * Un bouton marqué `data-traverse` (une quête suivie) répond lui-même au toucher bref ; un doigt qui glisse dessus compte comme sur la surface.
 * @param {HTMLElement} surface élément plein écran sous l'interface (le canvas)
 * @param {{
 *   stickZone?: (x:number, y:number, pointerType:string) => 'gauche'|'droite'|null,
 *   onStick?: (cote:'gauche'|'droite', s: {active:boolean, x0:number, y0:number, x:number, y:number}) => void,
 *   onMove?: (x:number, y:number) => void, onLook?: (x:number, y:number) => void,
 *   onDrag?: (dx:number, dy:number) => void, onDragEnd?: () => void,
 *   onPinch?: (factor:number) => void, onPress?: (x:number, y:number) => any, onTap?: (x:number, y:number, press:any) => void,
 *   onSpellKey?: (index:number) => void, onNextTarget?: () => void, onMenu?: () => void,
 *   onAction?: () => void, onPageKey?: (page:'sac'|'journal'|'carte'|'talents') => void,
 *   onAttackKey?: () => void, onEatKey?: () => void, onViewKey?: () => void,      barre d'espace, F, V
 * }} on
 *   onMove : joystick gauche (ou ZQSD), onLook : joystick droit (ou flèches) ; x vers la droite, y vers le HAUT, longueur 0 à 1.
 *   onStick : pour le dessin (base x0,y0 et bouton x,y, en pixels écran). Le même objet est réutilisé.
 *   onDrag : un doigt glisse ailleurs que sur un joystick.
 *   onPress : un doigt se pose ; ce qu'il renvoie est rendu à onTap si le toucher est bref. On sait ainsi ce qui
 *     était sous le doigt quand il s'est posé, même si la caméra a tourné depuis.
 *   onPinch : facteur > 1 quand les doigts s'écartent (ou molette vers l'avant).
 */
export function createTouch(surface, on = {}) {
  const T = TOUCHER;
  const doigts = new Map();            // pointerId → {id, type, role, x, y, sx, sy, t0, loin, glisse}
  const cams = [];                     // doigts « caméra », dans l'ordre d'arrivée
  const manche = (cote, dit) => ({ cote, dit, doigt: null, axes: { x: 0, y: 0 }, vue: { active: false, x0: 0, y0: 0, x: 0, y: 0 }, place: [0, 0, 0, 0] });
  const manches = { gauche: manche('gauche', (x, y) => on.onMove?.(x, y)), droite: manche('droite', (x, y) => on.onLook?.(x, y)) };
  const clavier = new Set();
  const attentes = new Map();          // pouces restés sur un joystick pendant un menu : pointerId → {cote, type, x0, y0}
  const stop = new AbortController();
  let pince = 0, ecart0 = 0, actif = true, regarde = false;   // regarde : la caméra a bougé depuis qu'un doigt est posé hors des joysticks

  const ecoute = (el, type, f, opts) => el.addEventListener(type, f, { signal: stop.signal, ...opts });
  const bloque = (e) => { if (e.cancelable) e.preventDefault(); };

  function bouge(m, x, y) {
    if (x === m.axes.x && y === m.axes.y) return;
    m.axes.x = x; m.axes.y = y;
    m.dit(x, y);
  }
  function lisClavier() {
    for (const cote in manches) {
      if (manches[cote].doigt) continue;                    // le doigt passe avant
      let x = 0, y = 0;
      for (const c of clavier) if (TOUCHES[c][0] === cote) { x += TOUCHES[c][1]; y += TOUCHES[c][2]; }
      const l = Math.hypot(x, y) || 1;
      bouge(manches[cote], x / l, y / l);
    }
  }

  // ───────── joysticks ─────────
  /** Place libre autour de la base : près d'un bord de l'écran, la course est plus courte de ce côté-là. */
  function mesurePlace(m) {
    const { x0, y0 } = m.vue, c = (v) => Math.max(T.courseMin, Math.min(T.course, v - 4));
    m.place = [c(x0), c(innerWidth - x0), c(y0), c(innerHeight - y0)];   // gauche, droite, haut, bas
  }
  function lisManche(m) {
    const s = m.vue;
    /** Poussée du pouce : 1 = à fond. */
    const lis = () => { const dx = s.x - s.x0, dy = s.y - s.y0; return [dx / m.place[dx < 0 ? 0 : 1], dy / m.place[dy < 0 ? 2 : 3]]; };
    let [px, py] = lis(), d = Math.hypot(px, py);
    if (d > T.suite) {                 // le pouce s'éloigne beaucoup : la base le suit
      const k = T.suite / d;
      s.x0 = s.x - (s.x - s.x0) * k; s.y0 = s.y - (s.y - s.y0) * k;
      mesurePlace(m);
      [px, py] = lis(); d = Math.hypot(px, py);
    }
    const k = Math.min(1, Math.max(0, (d - T.zoneMorte) / (T.plein - T.zoneMorte)));
    const v = Math.pow(k, T.courbe);
    // la course raccourcie près d'un bord ne compte que pour la force : la direction reste celle du pouce
    const dx = s.x - s.x0, dy = s.y - s.y0, l = Math.hypot(dx, dy);
    bouge(m, l ? (dx / l) * v : 0, l ? (-dy / l) * v : 0);
    on.onStick?.(m.cote, s);
  }
  function prendsManche(p, cote, x0, y0) {
    const m = manches[cote];
    p.role = cote;
    m.doigt = p;
    Object.assign(m.vue, { active: true, x0, y0, x: p.x, y: p.y });
    mesurePlace(m);
    on.onStick?.(cote, m.vue);
  }
  /** Le menu se ferme (ou le soldat se relève) et le pouce n'a pas quitté le joystick : il le reprend. */
  function reprends(e) {
    const a = attentes.get(e.pointerId);
    if (!a || !actif || manches[a.cote].doigt) return;
    const p = { id: e.pointerId, type: a.type, x: e.clientX, y: e.clientY, sx: 0, sy: 0, t0: -1e9, loin: Infinity, glisse: false };
    doigts.set(p.id, p);
    prendsManche(p, a.cote, a.x0, a.y0);
    attentes.delete(p.id);
    lisManche(manches[a.cote]);
  }
  function lacheManche(cote) {
    const m = manches[cote];
    m.doigt = null;
    m.vue.active = false;
    on.onStick?.(cote, m.vue);
    lisClavier();                      // retour à zéro, ou aux touches encore enfoncées
  }

  // ───────── regarder autour ─────────
  const ecart = () => Math.hypot(cams[0].x - cams[1].x, cams[0].y - cams[1].y);
  function retireCam(p) {
    const i = cams.indexOf(p);
    if (i < 0) return;
    cams.splice(i, 1);
    if (i < 2) { pince = 0; if (cams.length > 1) ecart0 = ecart(); }
    if (regarde && !cams.length) { regarde = false; on.onDragEnd?.(); }   // plus aucun doigt, quel que soit celui qui avait glissé
  }

  /** `bouton` : le doigt s'est posé sur un bouton qu'on traverse ; il ne vise personne. */
  function pose(e, bouton = false) {
    if (!actif || doigts.has(e.pointerId)) return;
    if (e.pointerType === 'mouse' && e.button > 2) return;
    bloque(e);
    if (!document.hasFocus()) window.focus();     // dans un cadre : sans ça, le clavier ne revient pas
    const p = { id: e.pointerId, type: e.pointerType, role: 'cam', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp, loin: 0, glisse: false, bouton };
    if (!bouton) p.vu = on.onPress?.(p.x, p.y);
    const cote = e.button === 2 ? null : on.stickZone?.(p.x, p.y, p.type);
    if (cote && !manches[cote].doigt) prendsManche(p, cote, p.x, p.y);
    else {
      cams.push(p);
      if (cams.length === 2) { ecart0 = ecart(); pince = 0; }
    }
    doigts.set(p.id, p);
    if (!bouton) try { surface.setPointerCapture(p.id); } catch { /* pointeur simulé */ }
  }

  function suit(e) {
    const p = doigts.get(e.pointerId);
    if (!p) { reprends(e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dx && !dy) return;
    p.x = e.clientX; p.y = e.clientY;
    p.loin = Math.max(p.loin, Math.hypot(p.x - p.sx, p.y - p.sy));
    if (p.role !== 'cam') { const m = manches[p.role]; m.vue.x = p.x; m.vue.y = p.y; lisManche(m); return; }
    const rang = cams.indexOf(p);
    if (cams.length > 1 && rang < 2) {
      const d = ecart();
      if (!pince && Math.abs(d - ecart0) > T.pincePx) {
        pince = d;
        cams[0].loin = cams[1].loin = Infinity;   // ce ne sont plus des touchers brefs
        return;
      }
      if (pince) {
        if (d > 1) { on.onPinch?.(d / pince); pince = d; }
        return;
      }
    }
    if (rang !== 0) return;                        // un seul doigt fait tourner la caméra
    if (!p.glisse) {
      if (p.loin < T.glissePx) return;
      p.glisse = true;                             // on part d'ici : pas de saut
      return;
    }
    regarde = true;
    on.onDrag?.(dx, dy);
  }

  /** Lève un doigt. `net` : vrai lever (peut compter comme un toucher bref), sinon interruption. */
  function leve(id, net, t) {
    const p = doigts.get(id);
    if (!p) return;
    doigts.delete(id);
    if (p.role === 'cam') retireCam(p); else lacheManche(p.role);
    if (net && !p.bouton && t - p.t0 < T.tapMs && p.loin < T.tapPx) on.onTap?.(p.x, p.y, p.vu);
  }
  function lacheTout() {
    attentes.clear();
    for (const id of [...doigts.keys()]) leve(id, false, 0);
    if (clavier.size) { clavier.clear(); lisClavier(); }
  }

  ecoute(surface, 'pointerdown', (e) => pose(e));
  ecoute(document, 'pointerdown', (e) => { if (e.pointerType !== 'mouse' && e.target.closest?.('[data-traverse]')) pose(e, true); });
  ecoute(window, 'pointermove', suit);
  ecoute(window, 'pointerup', (e) => { attentes.delete(e.pointerId); suit(e); leve(e.pointerId, true, e.timeStamp); });
  ecoute(window, 'pointercancel', (e) => { attentes.delete(e.pointerId); leve(e.pointerId, false, 0); });
  ecoute(surface, 'lostpointercapture', (e) => leve(e.pointerId, false, 0));
  // Un premier doigt « principal » veut dire qu'aucun autre n'est posé : on oublie ceux qu'on aurait ratés
  ecoute(window, 'pointerdown', (e) => {
    if (!e.isPrimary || e.pointerType === 'mouse') return;
    attentes.clear();
    for (const p of [...doigts.values()]) if (p.type === e.pointerType && p.id !== e.pointerId) leve(p.id, false, 0);
  }, { capture: true });

  ecoute(window, 'blur', lacheTout);
  ecoute(window, 'pagehide', lacheTout);
  ecoute(document, 'visibilitychange', () => { if (document.hidden) lacheTout(); });
  let couche = innerWidth > innerHeight;
  const tourne = () => { const c = innerWidth > innerHeight; if (c !== couche) { couche = c; lacheTout(); } };
  ecoute(window, 'resize', tourne);
  ecoute(window, 'orientationchange', lacheTout);

  // Le téléphone ne doit ni défiler, ni zoomer, ni sélectionner, ni ouvrir de menu
  surface.style.touchAction = 'none';
  ecoute(document, 'touchmove', (e) => { if (!e.target.closest?.(DEFILE)) bloque(e); }, { passive: false });
  ecoute(surface, 'touchstart', bloque, { passive: false });
  // sauf dans un cadre de texte : sans l'appui long, impossible d'y copier ou d'y coller sa partie
  for (const t of ['contextmenu', 'dblclick', 'selectstart', 'dragstart', 'gesturestart']) ecoute(document, t, (e) => { if (!e.target.closest?.('input, textarea')) bloque(e); });

  // ───────── ordinateur ─────────
  ecoute(surface, 'wheel', (e) => {
    bloque(e);
    if (!actif) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1);
    on.onPinch?.(Math.exp(-Math.max(-160, Math.min(160, px)) * (e.ctrlKey ? 0.01 : 0.0014)));
  }, { passive: false });
  ecoute(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { if (!e.repeat) on.onMenu?.(); return; }
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const page = PAGES[e.key?.toLowerCase()];
    if (page) { if (!e.repeat) on.onPageKey?.(page); return; }
    if (!actif) return;
    if (e.code === 'KeyE') { bloque(e); if (!e.repeat) on.onAction?.(); return; }
    if (e.code === 'Space') { bloque(e); if (!e.repeat) on.onAttackKey?.(); return; }
    if (e.code === 'KeyF') { bloque(e); if (!e.repeat) on.onEatKey?.(); return; }
    if (e.code === 'KeyV') { bloque(e); if (!e.repeat) on.onViewKey?.(); return; }
    if (TOUCHES[e.code]) { bloque(e); clavier.add(e.code); lisClavier(); return; }
    const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
    if (n) { bloque(e); if (!e.repeat) on.onSpellKey?.(Number(n[1]) - 1); return; }
    if (e.code === 'Tab' && !e.shiftKey) { bloque(e); if (!e.repeat) on.onNextTarget?.(); }
  });
  ecoute(window, 'keyup', (e) => { if (clavier.delete(e.code)) lisClavier(); });

  return {
    /** Ce que demandent les deux joysticks en ce moment (x à droite, y en haut). */
    gauche: manches.gauche.axes, droite: manches.droite.axes,
    /** Rôle de chaque doigt posé, pour les essais. */
    roles: () => [...doigts.values()].map((p) => p.role),
    releaseAll: lacheTout,
    /** Coupe ou rend la main (titre, menu, mort). Couper lâche tout, mais on se souvient des pouces posés sur les joysticks. */
    setEnabled(v) {
      if (!v && actif) {
        const garde = [...attentes, ...Object.values(manches).filter((m) => m.doigt && m.doigt.type !== 'mouse')
          .map((m) => [m.doigt.id, { cote: m.cote, type: m.doigt.type, x0: m.vue.x0, y0: m.vue.y0 }])];
        lacheTout();
        for (const [id, a] of garde) attentes.set(id, a);
      }
      actif = !!v;
    },
    get enabled() { return actif; },
    dispose() { lacheTout(); stop.abort(); },
  };
}
