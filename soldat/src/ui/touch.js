// Les doigts : chacun a UN rôle du toucher au lever (joystick, caméra, pincement), et un toucher bref vise un loup.
// Les boutons (sorts, menu) sont des éléments à part : ils marchent pendant que d'autres doigts sont posés.
// Aussi : clavier et souris pour essayer sur ordinateur.

/** Réglages du toucher. Distances en pixels, durées en millisecondes. */
export const TOUCHER = {
  course: 56,          // distance du pouce pour courir à fond
  zoneMorte: 0.12,     // part de la course sans effet
  plein: 0.94,         // vitesse max atteinte un peu avant le bord
  courbe: 1.25,        // 1 = linéaire ; plus grand = plus fin au centre
  suite: 1.4,          // au-delà de course × suite, la base suit le pouce
  tapMs: 300,
  tapPx: 12,
  glissePx: 7,         // avant ça, le doigt n'a pas encore fait tourner la caméra
  pincePx: 14,         // écart à partir duquel deux doigts deviennent un pincement
};

const TOUCHES = {
  KeyW: 'haut', ArrowUp: 'haut', KeyS: 'bas', ArrowDown: 'bas',
  KeyA: 'gauche', ArrowLeft: 'gauche', KeyD: 'droite', ArrowRight: 'droite',
};

/**
 * @param {HTMLElement} surface élément plein écran sous l'interface (le canvas)
 * @param {{
 *   inStickZone?: (x:number, y:number, pointerType:string) => boolean,
 *   onStick?: (s: {active:boolean, x0:number, y0:number, x:number, y:number}) => void,
 *   onMove?: (x:number, y:number) => void,
 *   onDrag?: (dx:number, dy:number) => void, onDragEnd?: () => void,
 *   onPinch?: (factor:number) => void, onTap?: (x:number, y:number) => void,
 *   onSpellKey?: (index:number) => void, onNextTarget?: () => void, onMenu?: () => void,
 * }} on
 *   onMove : joystick ou clavier, x vers la droite, y vers le HAUT, longueur 0 à 1.
 *   onStick : pour le dessin (base x0,y0 et bouton x,y, en pixels écran). Le même objet est réutilisé.
 *   onPinch : facteur > 1 quand les doigts s'écartent (ou molette vers l'avant).
 */
export function createTouch(surface, on = {}) {
  const T = TOUCHER;
  const doigts = new Map();            // pointerId → {id, type, role, x, y, sx, sy, t0, loin, glisse}
  const cams = [];                     // doigts « caméra », dans l'ordre d'arrivée
  const manche = { active: false, x0: 0, y0: 0, x: 0, y: 0 };
  const axes = { x: 0, y: 0 };
  const clavier = new Set();
  const stop = new AbortController();
  let doigtManche = null, pince = 0, ecart0 = 0, actif = true;

  const ecoute = (el, type, f, opts) => el.addEventListener(type, f, { signal: stop.signal, ...opts });
  const bloque = (e) => { if (e.cancelable) e.preventDefault(); };

  function bouge(x, y) {
    if (x === axes.x && y === axes.y) return;
    axes.x = x; axes.y = y;
    on.onMove?.(x, y);
  }
  function lisClavier() {
    let x = 0, y = 0;
    for (const c of clavier) {
      const s = TOUCHES[c];
      if (s === 'haut') y = 1; else if (s === 'bas') y = -1;
    }
    for (const c of clavier) {
      const s = TOUCHES[c];
      if (s === 'droite') x += 1; else if (s === 'gauche') x -= 1;
    }
    x = Math.max(-1, Math.min(1, x));
    const l = Math.hypot(x, y) || 1;
    bouge(x / l, y / l);
  }

  // ───────── joystick ─────────
  function lisManche() {
    let dx = manche.x - manche.x0, dy = manche.y - manche.y0;
    let d = Math.hypot(dx, dy);
    const max = T.course * T.suite;
    if (d > max) {                     // le pouce s'éloigne beaucoup : la base le suit
      manche.x0 = manche.x - (dx / d) * max;
      manche.y0 = manche.y - (dy / d) * max;
      dx = manche.x - manche.x0; dy = manche.y - manche.y0; d = max;
    }
    const k = Math.min(1, Math.max(0, (d / T.course - T.zoneMorte) / (T.plein - T.zoneMorte)));
    const v = Math.pow(k, T.courbe);
    bouge(d ? (dx / d) * v : 0, d ? (-dy / d) * v : 0);
    on.onStick?.(manche);
  }
  function lacheManche() {
    doigtManche = null;
    manche.active = false;
    on.onStick?.(manche);
    lisClavier();                      // retour à zéro, ou aux touches encore enfoncées
  }

  // ───────── caméra ─────────
  const ecart = () => Math.hypot(cams[0].x - cams[1].x, cams[0].y - cams[1].y);
  function retireCam(p) {
    const i = cams.indexOf(p);
    if (i < 0) return;
    cams.splice(i, 1);
    if (i < 2) { pince = 0; if (cams.length > 1) ecart0 = ecart(); }
    if (p.glisse && !cams.length) on.onDragEnd?.();
  }

  function pose(e) {
    if (!actif || doigts.has(e.pointerId)) return;
    if (e.pointerType === 'mouse' && e.button > 2) return;
    bloque(e);
    const p = { id: e.pointerId, type: e.pointerType, role: 'cam', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp, loin: 0, glisse: false };
    if (!doigtManche && e.button !== 2 && on.inStickZone?.(p.x, p.y, p.type)) {
      p.role = 'manche';
      doigtManche = p;
      manche.active = true;
      manche.x0 = manche.x = p.x; manche.y0 = manche.y = p.y;
      on.onStick?.(manche);
    } else {
      cams.push(p);
      if (cams.length === 2) { ecart0 = ecart(); pince = 0; }
    }
    doigts.set(p.id, p);
    try { surface.setPointerCapture(p.id); } catch { /* pointeur simulé */ }
  }

  function suit(e) {
    const p = doigts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dx && !dy) return;
    p.x = e.clientX; p.y = e.clientY;
    p.loin = Math.max(p.loin, Math.hypot(p.x - p.sx, p.y - p.sy));
    if (p.role === 'manche') { manche.x = p.x; manche.y = p.y; lisManche(); return; }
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
    on.onDrag?.(dx, dy);
  }

  /** Lève un doigt. `net` : vrai lever (peut compter comme un toucher bref), sinon interruption. */
  function leve(id, net, t) {
    const p = doigts.get(id);
    if (!p) return;
    doigts.delete(id);
    if (p.role === 'manche') lacheManche(); else retireCam(p);
    if (net && t - p.t0 < T.tapMs && p.loin < T.tapPx) on.onTap?.(p.x, p.y);
  }
  function lacheTout() {
    for (const id of [...doigts.keys()]) leve(id, false, 0);
    if (clavier.size) { clavier.clear(); lisClavier(); }
  }

  ecoute(surface, 'pointerdown', pose);
  ecoute(window, 'pointermove', suit);
  ecoute(window, 'pointerup', (e) => { suit(e); leve(e.pointerId, true, e.timeStamp); });
  ecoute(window, 'pointercancel', (e) => leve(e.pointerId, false, 0));
  ecoute(surface, 'lostpointercapture', (e) => leve(e.pointerId, false, 0));
  // Un premier doigt « principal » veut dire qu'aucun autre n'est posé : on oublie ceux qu'on aurait ratés
  ecoute(window, 'pointerdown', (e) => {
    if (!e.isPrimary || e.pointerType === 'mouse') return;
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
  ecoute(document, 'touchmove', (e) => { if (!e.target.closest?.('.menu')) bloque(e); }, { passive: false }); // le menu peut défiler sur un tout petit écran
  ecoute(surface, 'touchstart', bloque, { passive: false });
  for (const t of ['contextmenu', 'dblclick', 'selectstart', 'dragstart', 'gesturestart']) ecoute(document, t, bloque);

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
    if (!actif) return;
    if (TOUCHES[e.code]) { bloque(e); clavier.add(e.code); if (!doigtManche) lisClavier(); return; }
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (n) { bloque(e); if (!e.repeat) on.onSpellKey?.(Number(n[1]) - 1); return; }
    if (e.code === 'Tab' && !e.shiftKey) { bloque(e); if (!e.repeat) on.onNextTarget?.(); }
  });
  ecoute(window, 'keyup', (e) => { if (clavier.delete(e.code) && !doigtManche) lisClavier(); });

  return {
    /** Direction demandée en ce moment (x à droite, y en haut). */
    axes,
    /** Rôle de chaque doigt posé, pour les essais. */
    roles: () => [...doigts.values()].map((p) => p.role),
    releaseAll: lacheTout,
    /** Coupe ou rend la main (titre, menu, mort). Couper lâche tout. */
    setEnabled(v) { if (!v) lacheTout(); actif = !!v; },
    get enabled() { return actif; },
    dispose() { lacheTout(); stop.abort(); },
  };
}
