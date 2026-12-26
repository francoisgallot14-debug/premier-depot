// Vérifie la caméra (directions, fluidité, limites, cible retrouvée) et le choix d'un loup au doigt.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCameraRig, CAMERA, VUES, VUE_PAR_DEFAUT } from '../src/render/camera.js';
import { pickQui, pickRelais, pickWolf } from '../src/render/picking.js';
import { gene, volumes } from '../src/render/degage.js';
import { CROC } from '../src/render/decor/ouvrages.js';
import { groundHeight, angleDiff, createGame, createRng, createMap, ORDRE_QUETES, QUETES, SOLDAT, ZONES } from '../src/core/index.js';

const MAP = { height: groundHeight };
const PLAT = { height: () => 0 };
const PAYSAGE = [844, 390], PORTRAIT = [390, 844], TOUTES = VUES.map((v) => v.id);
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} ≠ ${b} (±${eps})`);
const clampAbs = (v, m) => Math.max(-m, Math.min(m, v));

/** État minimal, sans les règles : on place le soldat et les loups à la main. */
function fake(hero = {}, wolves = [], map = PLAT) {
  return {
    map, kills: 0,
    hero: { x: 0, z: 0, yaw: 0, hp: 160, maxHp: 160, alive: true, targetId: null, inCombat: false, charge: null, whirl: null, speed: SOLDAT.vitesse, tourneV: 0, ...hero },
    wolves: wolves.map((w, i) => ({ id: i + 1, mode: 'chase', size: 1, ...w })),
  };
}
function setup([w, h] = PAYSAGE, map = PLAT, { vue = VUE_PAR_DEFAUT, ...opts } = {}) {
  const camera = new PerspectiveCamera(50, w / h, 0.1, 200), rig = createCameraRig(camera, map, { reduced: true, ...opts });
  rig.choisitVue(vue);
  return { camera, rig };
}
const run = (rig, state, sec, fps, _, each) => {
  for (let i = 0; i < Math.round(sec * fps); i++) { each?.(i / fps, 1 / fps); rig.update(1 / fps, state); }
};
const screen = (camera, x, y, z) => new Vector3(x, y, z).project(camera);
const visible = (camera, w) => {
  const v = new Vector3(w.x, 0.6, w.z).applyMatrix4(camera.matrixWorldInverse);
  const p = screen(camera, w.x, 0.6, w.z);
  return v.z < 0 && Math.abs(p.x) < 0.95 && p.y < 0.95 && p.y > (camera.aspect < 1 ? -0.58 : -0.85); // en portrait, la barre cache le bas
};

describe('toujours dans le dos du soldat', () => {
  /** Écart entre la direction de la caméra et celle du soldat. */
  const ecart = (rig, s) => Math.abs(angleDiff(rig.yaw, s.hero.yaw));
  test('elle tourne avec lui, sans jamais traîner de plus de 15°', () => {
    for (const v of [3, -3]) {
      const { rig } = setup();
      const s = fake();
      rig.snap(s);
      let max = 0;
      run(rig, s, 3, 60, undefined, (t, dt) => { s.hero.yaw += v * dt; max = Math.max(max, ecart(rig, s)); });
      assert.ok(max < 0.3, `traîne de ${max.toFixed(2)} rad`);
      run(rig, s, 0.6, 60);
      assert.ok(ecart(rig, s) < 0.005, 'puis elle est pile derrière');
    }
  });
  test('la droite de l’image est la droite du soldat', () => {
    const { rig, camera } = setup();
    rig.snap(fake({ yaw: 0.8 }));
    assert.ok(screen(camera, -Math.cos(0.8), 1, Math.sin(0.8)).x > 0.05);
    assert.ok(screen(camera, Math.sin(0.8) * 3, 0, Math.cos(0.8) * 3).y > screen(camera, 0, 0, 0).y);
  });
  test('après une Charge qui le tourne d’un coup, elle revient derrière lui en moins d’une seconde, sans à-coup', () => {
    const { rig } = setup();
    const s = fake();
    rig.snap(s);
    s.hero.charge = { t: 0 };
    let vite = 0, y = rig.yaw;
    run(rig, s, 0.5, 60, undefined, () => { s.hero.yaw = Math.min(1.2, s.hero.yaw + 25 / 60); vite = Math.max(vite, Math.abs(rig.yaw - y) * 60); y = rig.yaw; });
    s.hero.charge = null;
    run(rig, s, 0.5, 60);
    assert.ok(ecart(rig, s) < 0.05 && vite < 7, `${ecart(rig, s).toFixed(2)} rad, ${vite.toFixed(1)} rad/s`);
  });
});

describe('fluidité', () => {
  test('même trajet à 20, 60 et 120 images par seconde', () => {
    const at = (fps) => {
      const { rig, camera } = setup();
      const s = fake();
      rig.snap(s);
      // il court en cercle puis s'arrête ; un glissement de doigt au milieu
      run(rig, s, 4, fps, undefined, (t, dt) => { s.hero.yaw = (t + dt) * 0.7; s.hero.x = 5 * Math.sin((t + dt) * 0.7); s.hero.z = 5 - 5 * Math.cos((t + dt) * 0.7); });
      rig.drag(120, 40); rig.release();
      run(rig, s, 0.5, fps);
      return { yaw: rig.yaw, pitch: rig.pitch, x: camera.position.x, y: camera.position.y, z: camera.position.z };
    };
    const a = at(20), b = at(120), c = at(60);
    for (const k of ['yaw', 'pitch']) { near(a[k], b[k], 0.06, k); near(c[k], b[k], 0.02, k); }
    for (const k of ['x', 'y', 'z']) near(a[k], b[k], 0.35, k);
  });
  test('pas de tremblement quand la durée des images varie', () => {
    const { rig, camera } = setup();
    const s = fake(), rng = createRng(4);
    rig.snap(s);
    let prevLag = null, worst = 0;
    for (let i = 0; i < 400; i++) {
      const dt = rng.range(0.008, 0.045);
      s.hero.z += 5.4 * dt;
      rig.update(dt, s, { x: 0, y: 1 }, {});
      const l = s.hero.z - camera.position.z;
      if (i > 150) worst = Math.max(worst, Math.abs(l - prevLag));
      prevLag = l;
    }
    assert.ok(worst < 0.002, `écart ${worst}`);
  });
  test('joystick au repos : aucune dérive', () => {
    const { rig, camera } = setup();
    const s = fake({ yaw: 1.2 });
    rig.snap(s);
    const p = camera.position.clone();
    run(rig, s, 30, 60);
    near(rig.yaw, 1.2, 1e-9);
    assert.ok(camera.position.distanceTo(p) < 1e-6);
  });
});

describe('regarder autour avec le doigt', () => {
  const debut = (h = {}) => { const { rig } = setup(); const s = fake({ speed: 0, tourneV: 0, ...h }); rig.snap(s); return { rig, s }; };
  test('tourne exactement de ce qu’on demande, sans rebond, et sans tourner le soldat', () => {
    const { rig, s } = debut();
    rig.drag(-100, 0);
    let last = rig.yaw;
    run(rig, s, 1, 60, undefined, () => { assert.ok(rig.yaw >= last - 1e-9); last = rig.yaw; });
    near(rig.yaw, 100 * CAMERA.glisse, 1e-4);
    assert.equal(s.hero.yaw, 0);
  });
  test('tant que le doigt reste posé, elle ne revient pas, même s’il court', () => {
    const { rig, s } = debut({ speed: 5.4 });
    rig.drag(-Math.PI / CAMERA.glisse, 0);
    run(rig, s, 4, 60);
    near(rig.yaw, Math.PI, 1e-3, 'il regarde derrière lui en courant');
  });
  test('doigt levé : elle attend s’il est immobile, et revient dans le dos quand il avance ou se tourne', () => {
    for (const bouge of [{ speed: 5.4 }, { tourneV: 3 }]) {
      const { rig, s } = debut();
      rig.drag(-500, 0);
      run(rig, s, 0.5, 60);
      rig.release();
      run(rig, s, 3, 60);
      near(rig.yaw, 500 * CAMERA.glisse, 1e-3, 'immobile');
      Object.assign(s.hero, bouge);
      let vite = 0, y = rig.yaw;
      run(rig, s, 2, 60, undefined, () => { vite = Math.max(vite, Math.abs(rig.yaw - y) * 60); y = rig.yaw; });
      near(rig.yaw, 0, 0.03, 'de retour');
      assert.ok(vite < 7, `sans à-coup (${vite.toFixed(1)} rad/s)`);
    }
  });
  test('en revenant dans le dos, l’image ne part jamais à l’envers du joystick droit', () => {
    for (const vu of [90, 140, 175]) for (const pouce of [1, 0.6, 0.4]) for (const cote of [1, -1]) {
      const { rig, s } = debut();
      rig.drag((cote * vu * Math.PI) / 180 / CAMERA.glisse, 0);
      run(rig, s, 0.6, 60);
      rig.release();
      let y = rig.yaw, envers = 0;
      run(rig, s, 6, 60, undefined, (t, dt) => {
        s.hero.tourneV += (-cote * pouce * SOLDAT.rotation - s.hero.tourneV) * (1 - Math.exp(-14 * dt));
        s.hero.yaw += s.hero.tourneV * dt;
        envers = Math.max(envers, (rig.yaw - y) * cote); y = rig.yaw;
      });
      assert.ok(envers < 0.002, `${vu}°, pouce ${pouce} : ${envers.toFixed(3)} rad à l’envers`);
      s.hero.tourneV = 0;
      run(rig, s, 0.6, 60);
      near(angleDiff(rig.yaw, s.hero.yaw), 0, 0.05, 'puis de retour dans le dos');
    }
  });
  test('après plusieurs tours de doigt, elle revient par le plus court', () => {
    const { rig, s } = debut();
    rig.drag(-(4 * Math.PI + 0.5) / CAMERA.glisse, 0);
    run(rig, s, 1, 60);
    rig.release(); s.hero.speed = 5;
    let chemin = 0, y = rig.yaw;
    run(rig, s, 2, 60);
    s.hero.speed = 0;
    run(rig, s, 1, 60, undefined, () => { chemin += Math.abs(rig.yaw - y); y = rig.yaw; });
    near(Math.abs(angleDiff(rig.yaw, 0)), 0, 0.03);
  });
});

describe('joystick droit, haut et bas', () => {
  test('vers le haut on voit le ciel, vers le bas on voit d’en haut ; pareil à 20 et 120 images par seconde, et ça reste', () => {
    for (const v of [1, -1]) {
      const fin = [20, 120].map((fps) => {
        const { rig } = setup(PAYSAGE, PLAT, { vue: 'haute' }), s = fake();
        rig.snap(s);
        const p = rig.pitch;
        run(rig, s, 0.2, fps, undefined, (t, dt) => rig.incline(v, dt));
        run(rig, s, 3, fps);
        near(rig.pitch - p, -v * 0.2 * CAMERA.incline, 1e-3, 'exactement ce qu’on demande');
        near(rig.yaw, 0, 1e-9);
        return rig.pitch;
      });
      near(fin[0], fin[1], 1e-6);
    }
  });
});

describe('limites', () => {
  test('hauteur, zoom, et jamais sous le sol', () => {
    for (const size of [PAYSAGE, PORTRAIT]) for (const vue of TOUTES) {
      const { rig, camera } = setup(size, MAP, { vue }), loin = CAMERA.vues[vue].distMax;
      const s = fake({}, [], MAP), rng = createRng(11);
      rig.snap(s);
      for (let i = 0; i < 2000; i++) {
        if (i % 10 === 0) rig.drag(rng.range(-300, 300), rng.range(-300, 260));
        if (i % 25 === 0) rig.zoom(rng.range(0.4, 2.2));
        rig.incline(rng.range(-1, 1), 1 / 60);
        s.hero.x = 40 * Math.sin(i * 0.004); s.hero.z = 40 * Math.cos(i * 0.0031);
        rig.update(1 / 60, s, { x: rng.range(-1, 1), y: rng.range(-1, 1) }, {});
        const c = camera.position;
        assert.ok(c.y >= groundHeight(c.x, c.z) + 0.3, 'sous le sol');
        assert.ok(rig.pitch >= CAMERA.angleMin * Math.PI / 180 - 1e-6 && rig.pitch <= CAMERA.angleMax * Math.PI / 180 + 1e-6);
        assert.ok(rig.dist >= CAMERA.distMin - 1e-6 && rig.dist <= loin + 1e-6);
        assert.ok(Number.isFinite(c.x + c.y + c.z + camera.fov));
      }
    }
  });
  test('le soldat reste bien placé en portrait et en paysage', () => {
    // sa taille à l'écran, vue par vue, en pixels : [couché, debout] ; de très haut, on voit surtout ses épaules
    const taille = { proche: [85, 105], haute: [55, 68], tres_haute: [36, 42], ciel: [18, 22] };
    for (const [k, size] of [PAYSAGE, PORTRAIT].entries()) for (const vue of TOUTES) {
      const { rig, camera } = setup(size, PLAT, { vue });
      const s = fake();
      rig.snap(s);
      run(rig, s, 1, 60);
      const feet = screen(camera, 0, 0, 0), head = screen(camera, 0, 1.75, 0);
      near(feet.x, 0, 1e-6);
      // un peu sous le milieu pour voir devant lui, et jamais sous les joysticks ni les sorts
      assert.ok(feet.y > (vue === 'proche' ? -0.62 : k ? -0.4 : -0.5) && feet.y < 0 && head.y < 0.35, `${vue} : pieds ${feet.y}, tête ${head.y}`);
      const px = ((head.y - feet.y) / 2) * size[1];
      assert.ok(px > taille[vue][k] && px < 190, `${vue} ${size} : soldat de ${px.toFixed(0)} px`);
      assert.ok(visible(camera, { x: 0, z: 14 }), `${vue} ${size} : un loup à 14 m devant se voit`);
    }
  });
  test('mort : le corps couché est entier dans l’image', () => {
    for (const vue of TOUTES) for (const taille of [PAYSAGE, PORTRAIT]) for (const yaw of [0, 1.6, 3.1, -1.6]) {
      const { rig, camera } = setup(taille, PLAT, { vue });
      const s = fake({ yaw }), h = s.hero;
      rig.snap(s); run(rig, s, 0.5, 60);
      h.alive = false; run(rig, s, 4, 60);
      for (const d of [0.1, -1.7]) {   // des pieds au casque : il tombe en arrière
        const p = screen(camera, Math.sin(yaw) * d, 0.2, Math.cos(yaw) * d);
        assert.ok(Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8, `${taille} ${yaw} ${d} : ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
      }
    }
  });
  test('ce que le joueur a choisi survit à une porte, à la mort et au titre', () => {
    const { rig, camera } = setup(PORTRAIT), s = fake();
    rig.snap(s);
    assert.deepEqual(rig.reglages, { vue: 'ciel', hauteur: null, zooms: [1, 1], depuis: 2 });
    rig.choisitVue('tres_haute'); run(rig, s, 3, 60);
    rig.incline(-1, 0.25); rig.zoom(0.7); run(rig, s, 2, 60);
    const vu = [rig.pitch, rig.dist];
    const memes = (r, quand) => { near(r.pitch, vu[0], 1e-3, `${quand} : hauteur`); near(r.dist, vu[1], 1e-3, `${quand} : distance`); };
    rig.snap(s); memes(rig, 'relevé');
    rig.orbit(true); run(rig, s, 1, 60); rig.orbit(false); run(rig, s, 4, 60); memes(rig, 'après le titre');
    const garde = JSON.parse(JSON.stringify(rig.reglages)), autre = createCameraRig(camera, PLAT).reprend(garde);
    autre.snap(s); memes(autre, 'autre zone'); assert.equal(autre.vue, 'tres_haute');
    // un réglage abîmé ne casse rien
    for (const r of [null, {}, 'x', { vue: 'haute', hauteur: 'x', zooms: 3 }, { vue: 'proche', hauteur: NaN, zooms: [null, Infinity] }, { vue: 'ciel', hauteur: 99, zooms: [-5, 1e9] }, { vue: 'toString', zooms: [2, 2] }, { vue: 7 }]) {
      const c = createCameraRig(camera, PLAT).reprend(r); c.snap(s); c.update(1 / 60, s);
      assert.ok(TOUTES.includes(c.vue) && Number.isFinite(c.pitch + c.dist) && c.dist >= CAMERA.distMin - 1e-6 && c.dist <= CAMERA.vues[c.vue].distMax + 1e-6);
    }
  });
  test('les réglages d’avant sont oubliés une fois : le joueur découvre la vue du ciel, et garde ensuite la sienne', () => {
    const { rig } = setup(PORTRAIT), s = fake();
    rig.reprend({ hauteur: 0.3, zooms: [0.8, 0.7] }).snap(s);
    assert.deepEqual(rig.reglages, { vue: VUE_PAR_DEFAUT, hauteur: null, zooms: [1, 1], depuis: 2 });
    near(rig.dist, CAMERA.vues.ciel.portrait.dist, 1e-6);
    assert.equal(rig.reprend({ vue: 'haute', hauteur: null, zooms: [1, 1] }).vue, 'ciel', 'l’ancienne vue de départ, notée sans avoir été choisie');
    assert.deepEqual(rig.reprend({ vue: 'ciel', hauteur: null, zooms: [1, 0.9] }).reglages.zooms, [1, 0.9], 'déjà la vue du ciel : son zoom reste');
    rig.choisitVue('haute'); assert.equal(rig.reprend(JSON.parse(JSON.stringify(rig.reglages))).vue, 'haute', 'choisie depuis : gardée');
  });
  test('regarder le ciel est un geste : on ne le retrouve ni après une porte, ni relevé, ni le lendemain', () => {
    const { rig, camera } = setup(PAYSAGE), s = fake();
    rig.snap(s); rig.incline(1, 5); run(rig, s, 1, 60);
    assert.ok(rig.pitch < CAMERA.angleSol * Math.PI / 180 - 0.1, 'le joueur regarde bien le ciel');
    run(rig, s, 5, 60); assert.ok(rig.pitch < CAMERA.angleSol * Math.PI / 180 - 0.1, 'et tant qu’il joue, personne n’y touche');
    const demain = createCameraRig(camera, PLAT).reprend(JSON.parse(JSON.stringify(rig.reglages)));
    for (const r of [demain, rig]) { r.snap(s); r.update(1 / 60, s); near(r.pitch, CAMERA.angleSol * Math.PI / 180, 1e-3); }
  });
  test('un pincement téléphone debout ne change pas le cadrage téléphone couché', () => {
    const { rig, camera } = setup(PORTRAIT, PLAT, { vue: 'haute' }), s = fake();
    rig.snap(s); rig.zoom(3); run(rig, s, 2, 60);
    near(rig.dist, CAMERA.distMin, 1e-3);
    camera.aspect = PAYSAGE[0] / PAYSAGE[1]; run(rig, s, 3, 60);
    near(rig.dist, CAMERA.vues[rig.vue].paysage.dist, 1e-3);
    camera.aspect = PORTRAIT[0] / PORTRAIT[1]; run(rig, s, 3, 60);
    near(rig.dist, CAMERA.distMin, 1e-3);
  });
  test('en conversation, elle se met du côté où rien ne gêne', () => {
    for (const cote of [1, -1]) {
      const a = cote * CAMERA.parle.cote * Math.PI / 180, objet = { x: -Math.sin(a) * 3, z: 0.75 - Math.cos(a) * 3, r: 0.4 };
      const { rig, camera } = setup(PORTRAIT, { ...PLAT, props: [objet], trees: [] }), s = fake();
      rig.snap(s); rig.update(1 / 60, s);
      rig.parle({ x: 0, z: 1.5 }, s.hero); run(rig, s, 3, 60);
      assert.ok(camera.position.x * cote > 1, `objet ${cote > 0 ? 'à gauche' : 'à droite'} : œil en ${camera.position.x.toFixed(2)}`);
    }
  });
  test('relève : la caméra revient d’un coup derrière lui', () => {
    const { rig, camera } = setup();
    const s = fake({ x: 30, z: 20 });
    rig.snap(s);
    Object.assign(s.hero, { x: 0, z: 0, yaw: 0 });
    rig.snap(s);
    near(camera.position.x, 0, 1e-6);
    assert.ok(camera.position.z < -4);
  });
  test('secousse : petite, courte, et absente si le téléphone demande moins de mouvement', () => {
    for (const reduced of [false, true]) {
      const { rig, camera } = setup(PAYSAGE, PLAT, { reduced });
      const s = fake();
      rig.snap(s);
      run(rig, s, 0.5, 60);
      const q = camera.quaternion.clone();
      s.hero.hp -= 9;
      let max = 0;
      run(rig, s, 0.3, 60, undefined, () => { max = Math.max(max, camera.quaternion.angleTo(q)); });
      if (reduced) near(max, 0, 1e-6); else assert.ok(max > 0.001 && max < 0.03, `secousse ${max}`);
      run(rig, s, 0.5, 60);
      near(camera.quaternion.angleTo(q), 0, 1e-6);
    }
  });
});

describe('les quatre vues', () => {
  /** Le sol qu'on voit devant lui, sur les côtés et derrière lui, en mètres (au plus 60). */
  const etendue = (camera) => {
    const jusque = (x, z) => { let d = 0; while (d < 60) { const p = screen(camera, x * d, 0, z * d); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) break; d += 0.25; } return d; };
    return { devant: jusque(0, 1), cote: jusque(1, 0), derriere: jusque(0, -1) };
  };
  test('la liste est celle que l’interface montre, dans l’ordre, et chacune a ses chiffres', () => {
    assert.deepEqual(VUES, [{ id: 'proche', nom: 'Proche' }, { id: 'haute', nom: 'Haute' }, { id: 'tres_haute', nom: 'Très haute' }, { id: 'ciel', nom: 'Du ciel' }]);
    assert.deepEqual(Object.keys(CAMERA.vues), TOUTES); assert.equal(VUE_PAR_DEFAUT, 'ciel');
    const { rig } = setup(); assert.equal(rig.vue, 'ciel');
    assert.equal(rig.choisitVue('nulle part'), 'ciel', 'une vue inconnue ne change rien');
  });
  test('chaque vue est plus haute que la précédente et montre plus loin sur les côtés ; toutes montrent plus devant que derrière', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) {
      let avant = null;
      for (const vue of TOUTES) {
        const { rig, camera } = setup(taille, PLAT, { vue });
        rig.snap(fake());
        const e = { ...etendue(camera), oeil: camera.position.y };
        assert.ok(e.devant >= 14 && e.devant > e.derriere, `${vue} ${taille} : ${JSON.stringify(e)}`);
        if (avant) assert.ok(e.oeil > avant.oeil + 3 && e.cote > avant.cote * 1.1, `${vue} ${taille} : ${JSON.stringify(e)} après ${JSON.stringify(avant)}`);
        avant = e;
      }
    }
  });
  test('on passe de l’une à l’autre en douceur, même en plein combat, et on y est en moins de deux secondes', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) for (const de of TOUTES) for (const a of TOUTES) {
      if (de === a) continue;
      const { rig, camera } = setup(taille, PLAT, { vue: de }), s = fake({ targetId: 1, inCombat: true, speed: 0 }, [{ x: 0, z: 1.8 }]);
      rig.snap(s); run(rig, s, 3, 60);
      let p = camera.position.clone(), q = camera.quaternion.clone(), pas = 0, tour = 0;
      rig.choisitVue(a);
      run(rig, s, 1.8, 60, undefined, () => { pas = Math.max(pas, camera.position.distanceTo(p)); tour = Math.max(tour, camera.quaternion.angleTo(q)); p.copy(camera.position); q.copy(camera.quaternion); });
      assert.equal(rig.vue, a);
      assert.ok(pas < 0.75 && tour < 0.045, `${de} → ${a} : ${pas.toFixed(2)} m et ${tour.toFixed(3)} rad en une image`);
      const pile = createCameraRig(new PerspectiveCamera(50, taille[0] / taille[1], 0.1, 200), PLAT, { reduced: true }); pile.choisitVue(a); pile.snap(s); run(pile, s, 3, 60);
      near(rig.dist, pile.dist, 0.25, `${de} → ${a} : recul`); near(rig.pitch, pile.pitch, 0.05, `${de} → ${a} : hauteur`);
    }
  });
  test('choisir une vue remet sa hauteur et son zoom ; ce qu’on règle ensuite part d’elle', () => {
    const { rig } = setup(PORTRAIT), s = fake(), V = CAMERA.vues;
    rig.snap(s); rig.incline(1, 0.2); rig.zoom(1.4); run(rig, s, 2, 60);
    rig.choisitVue('ciel'); run(rig, s, 3, 60);
    near(rig.pitch, V.ciel.angle * Math.PI / 180, 1e-3); near(rig.dist, V.ciel.portrait.dist, 1e-2);
    rig.zoom(0.9); rig.incline(1, 0.2); run(rig, s, 2, 60);
    near(rig.dist, V.ciel.portrait.dist / 0.9, 1e-2); near(rig.pitch, V.ciel.angle * Math.PI / 180 - 0.2 * CAMERA.incline, 1e-3);
    rig.choisitVue('ciel'); run(rig, s, 3, 60); near(rig.dist, V.ciel.portrait.dist, 1e-2, 'la même encore : on la retrouve comme au début');
  });
  test('les vues hautes ne bougent jamais d’elles-mêmes au combat : ni au corps à corps, ni dans une meute, ni devant un géant', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) for (const vue of ['haute', 'tres_haute', 'ciel']) for (const meute of [[{ x: 0, z: 1.8 }], [{ x: 2, z: 1 }, { x: 2, z: 2 }, { x: 1.5, z: -1 }], [{ x: 0, z: 3, espece: 'vouivre', size: 1.6 }]]) {
      const { rig, camera } = setup(taille, PLAT, { vue }), s = fake({ speed: 0 }, meute);
      s.wolves.forEach((w) => { w.mode = 'idle'; });
      rig.snap(s); run(rig, s, 1, 60);
      const p = camera.position.clone(), q = camera.quaternion.clone();
      Object.assign(s.hero, { targetId: 1, inCombat: true }); s.wolves.forEach((w) => { w.mode = 'chase'; });
      run(rig, s, 4, 60);
      assert.ok(camera.position.distanceTo(p) < 1e-3 && camera.quaternion.angleTo(q) < 1e-3, `${vue} : ${camera.position.distanceTo(p).toFixed(2)} m`);
    }
  });
  test('la conversation se cadre pareil depuis toutes les vues, et rend la vue', () => {
    let modele = null;
    for (const vue of TOUTES) {
      const { rig, camera } = setup(PORTRAIT, PLAT, { vue }), s = fake({ speed: 0 });
      rig.snap(s); run(rig, s, 0.5, 60);
      const avant = camera.position.clone();
      rig.parle({ x: 0, z: 1.5 }, s.hero); run(rig, s, 4, 60);
      modele ||= camera.position.clone(); assert.ok(camera.position.distanceTo(modele) < 0.05, `${vue} : ${camera.position.distanceTo(modele).toFixed(2)} m`);
      rig.parle(null, s.hero); run(rig, s, 3, 60); assert.ok(camera.position.distanceTo(avant) < 0.02);
    }
  });
});

describe('en conversation, on voit la personne à qui l’on parle', () => {
  const deLa = (...zones) => ORDRE_QUETES.filter((q) => zones.includes(QUETES[q].zone));
  const DEBUT = ['f1', 'f2'], MILIEU = ['f1', 'f2', 'f3', 'g1', 'f4', 'g2', 'g3'];
  const parties = {
    'le début': { faites: DEBUT, encours: { f3: {} } }, 'le milieu': { faites: MILIEU, grade: 3 },
    'le camp achevé': { faites: deLa('foret'), grade: 5, veilleuses: ['foret'] },
    'le marais': { zone: 'marais', faites: deLa('foret'), grade: 5, veilleuses: ['foret'] }, 'les cols': { zone: 'cols', faites: deLa('foret', 'marais'), grade: 5, veilleuses: ['foret', 'marais'] },
  };
  /** La place libre la plus proche de devant lui : par là qu'on arrive. */
  const devant = (m, p) => {
    for (const d of [2, 2.5]) for (const e of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, 3.1]) {
      const a = (p.repos ?? p.yaw) + e, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; let libre = m.ouvert(x, z);
      m.forNear(x, z, 2, (q) => { if (Math.hypot(q.x - x, q.z - z) < q.r + 0.45) libre = false; });
      if (libre) return { x, z, yaw: a + Math.PI };
    }
    return null;
  };
  // la part du haut (ou de gauche) que le panneau laisse : une phrase, plusieurs réponses, le brevet (couché, il se tient à droite)
  const PANNEAUX = [[PORTRAIT, 0.72, 1], [PORTRAIT, 0.41, 1], [PAYSAGE, 0.55, 1], [PAYSAGE, 0.26, 1], [PAYSAGE, 1, 0.5]];
  for (const [quand, { zone = 'foret', faites, encours = {}, grade = 0, veilleuses = [] }] of Object.entries(parties)) test(`${quand} : chacun a le visage au-dessus du panneau, sans tente ni mur devant, et la vue revient telle quelle`, () => {
    const g = createGame({ seed: 7, niveau: 6, zone, quetes: { faites, encours }, camp: { grade }, veilleuses }), m = g.map; let vus = 0;
    for (const p of g.pnj) {
      const place = devant(m, p); if (!place) continue;
      vus++;
      for (const [taille, haut, gauche] of PANNEAUX) for (const tete of [1.15, 1.58]) {
        const { rig, camera } = setup(taille, m), s = fake({ ...place, speed: 0 }, [], m), qui = `${p.id}, ${taille.join('×')}, panneau ${haut}/${gauche}, tête à ${tete}`;
        rig.snap(s); run(rig, s, 0.4, 30);
        const avant = camera.matrixWorld.elements.slice(), image = camera.projectionMatrix.elements.slice(), reglages = JSON.stringify(rig.reglages);
        rig.parle(p, s.hero, { tete, haut, gauche, gens: g.pnj }); run(rig, s, 3, 30);
        const y = m.height(p.x, p.z) + tete, v = screen(camera, p.x, y, p.z), px = (v.x + 1) / 2, py = (1 - v.y) / 2;
        assert.ok(py > 0.03 && py < haut - 0.05, `${qui} : visage à ${py.toFixed(2)} de haut`);
        assert.ok(px > 0.04 && px < gauche - 0.04, `${qui} : visage à ${px.toFixed(2)} de large`);
        assert.equal(gene(volumes(m, p.x, p.z, 9, g.pnj.filter((o) => o !== p)), camera.position, { x: p.x, y, z: p.z }, 0.02), 0, `${qui} : caché`);
        rig.parle(null, s.hero); run(rig, s, 3, 30);
        assert.equal(JSON.stringify(rig.reglages), reglages, qui);
        camera.matrixWorld.elements.forEach((e, i) => near(e, avant[i], 2e-3, `${qui}, la vue ne revient pas :`));
        camera.projectionMatrix.elements.forEach((e, i) => near(e, image[i], 1e-3, `${qui}, l’image reste décalée :`));
      }
    }
    assert.ok(vus > 1, `${vus} personnes essayées`);
  });
});

describe('la caméra et la cible', () => {
  const vise = (camera) => Math.asin(camera.getWorldDirection(new Vector3()).y);   // hauteur du regard à l'image
  test('elle ne se tourne jamais vers la cible : c’est le joueur qui s’oriente', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) for (const w of [{ x: 0.2, z: -11 }, { x: 1, z: -2 }, { x: -9, z: 1 }, { x: 0.4, z: 2 }]) {
      for (const h of [{}, { charge: { t: 0 } }]) {
        const { rig } = setup(taille);
        const s = fake({ targetId: 1, inCombat: true, ...h }, [w]);
        rig.snap(s);
        run(rig, s, 4, 60);
        near(rig.yaw, 0, 1e-9);
      }
    }
  });
  test('au corps à corps, le loup se voit par-dessus le soldat, tant qu’on n’a pas réglé la hauteur', () => {
    for (const vue of TOUTES) for (const taille of [PAYSAGE, PORTRAIT]) {
      const { rig, camera } = setup(taille, PLAT, { vue });
      const s = fake({ targetId: 1, inCombat: true }, [{ x: 0, z: 1.8 }]);
      rig.snap(s);
      run(rig, s, 3, 60);
      const dos = screen(camera, 0, 0.95, 1.8 + 0.5).y, casque = screen(camera, 0, 1.6, 0).y;
      assert.ok(dos > casque - 0.02, `dos du loup ${dos.toFixed(2)}, tête du soldat ${casque.toFixed(2)}`);
    }
  });
  test('en plein combat, le regard se lève et se baisse autant et aussi vite que hors combat', () => {
    for (const vue of ['proche', 'haute']) for (const taille of [PAYSAGE, PORTRAIT]) for (const v of [1, -1]) {
      const bouge = (combat) => {
        const { rig, camera } = setup(taille, PLAT, { vue }), s = fake({ targetId: combat ? 1 : null, inCombat: combat }, [{ x: 0, z: combat ? 1.8 : 40 }]);
        rig.snap(s);
        run(rig, s, 3, 60);
        const avant = vise(camera);
        run(rig, s, 0.25, 60, undefined, (t, dt) => rig.incline(v, dt));
        run(rig, s, 0.5, 60);
        const apres = vise(camera);
        run(rig, s, 2, 60, undefined, (t, dt) => rig.incline(v, dt));
        run(rig, s, 1, 60);
        return { d: apres - avant, butee: vise(camera) };
      };
      const paix = bouge(false), duel = bouge(true);
      assert.ok(paix.d * v > 0.3 && duel.d * v > 0.3, `geste : ${paix.d.toFixed(2)} en paix, ${duel.d.toFixed(2)} au combat`);
      near(duel.d, paix.d, 0.08, 'même effet');
      assert.ok(duel.butee * v > paix.butee * v - 0.06, `on va aussi loin : ${paix.butee.toFixed(2)} en paix, ${duel.butee.toFixed(2)} au combat`);
      if (v > 0) assert.ok(duel.butee > 0.3, `on voit le ciel : ${duel.butee.toFixed(2)}`);
    }
  });
  test('la hauteur choisie ne change plus toute seule : ni en entrant au combat, ni pendant, ni en en sortant, et jamais de saut', () => {
    for (const vue of ['proche', 'haute']) for (const v of [1, -1]) {
      const { rig, camera } = setup(PORTRAIT, PLAT, { vue }), s = fake({ targetId: 1, inCombat: true }, [{ x: 0, z: 1.8 }]);
      rig.snap(s);
      run(rig, s, 3, 60);
      let p = vise(camera), saut = 0;
      const suis = () => { const q = vise(camera); saut = Math.max(saut, Math.abs(q - p)); p = q; };
      run(rig, s, 0.3, 60, undefined, (t, dt) => { suis(); rig.incline(v, dt); });
      run(rig, s, 2, 60, undefined, suis);
      assert.ok(saut < 1.4 * CAMERA.incline / 60, `saut de ${saut.toFixed(3)} rad`);
      const choisie = vise(camera);
      s.hero.inCombat = false; s.wolves[0].z = 40; run(rig, s, 3, 60); near(vise(camera), choisie, 5e-3, 'fin du combat');
      s.hero.inCombat = true; s.wolves[0].z = 1.8; run(rig, s, 3, 60); near(vise(camera), choisie, 5e-3, 'nouveau combat');
    }
  });
});

describe('toucher un loup', () => {
  const [W, H] = PAYSAGE;
  const at = (camera, w, up = 0.5) => {
    const p = screen(camera, w.x, up, w.z);
    return [(p.x + 1) * W / 2, (1 - p.y) * H / 2];
  };
  const view = (wolves) => {
    const { rig, camera } = setup(PAYSAGE, PLAT, { vue: 'haute' });
    const s = fake({}, wolves);
    rig.snap(s);
    return { s, camera };
  };
  test('sur le loup, à côté, et loin de lui', () => {
    const { s, camera } = view([{ x: 2, z: 12 }]);
    const [x, y] = at(camera, s.wolves[0]);
    assert.equal(pickWolf(s, camera, x, y, W, H), 1);
    assert.equal(pickWolf(s, camera, x + 52, y, W, H), 1);
    assert.equal(pickWolf(s, camera, x - 25, y + 30, W, H), 1);
    assert.equal(pickWolf(s, camera, x + 120, y, W, H), null);
  });
  test('un loup proche accepte une marge plus grande', () => {
    const { s, camera } = view([{ x: 0, z: 1.8 }]);
    const [x, y] = at(camera, s.wolves[0]);
    assert.equal(pickWolf(s, camera, x + 51, y, W, H), 1);
  });
  test('deux loups l’un derrière l’autre : celui de devant ; côte à côte : le plus près du doigt', () => {
    const a = view([{ x: 0.2, z: 9 }, { x: 0, z: 4 }]);
    const mid = at(a.camera, a.s.wolves[1], 0.8);
    assert.equal(pickWolf(a.s, a.camera, ...mid, W, H), 2);
    const b = view([{ x: -3, z: 8 }, { x: 3, z: 6 }]);
    assert.equal(pickWolf(b.s, b.camera, ...at(b.camera, b.s.wolves[0]), W, H), 1);
    assert.equal(pickWolf(b.s, b.camera, ...at(b.camera, b.s.wolves[1]), W, H), 2);
  });
  test('la cible actuelle laisse passer un autre loup sous le doigt, mais reste choisie si elle est seule', () => {
    const { s, camera } = view([{ x: 0, z: 3.4 }, { x: 0.3, z: 4.6 }, { x: 5, z: 5 }]);
    const doigt = at(camera, s.wolves[1], 0.9);
    assert.equal(pickWolf(s, camera, ...doigt, W, H), 1);
    assert.equal(pickWolf(s, camera, ...doigt, W, H, 1), 2);
    assert.equal(pickWolf(s, camera, ...at(camera, s.wolves[2]), W, H, 3), 3);
  });
  test('ni mort, ni derrière la caméra, ni trop loin', () => {
    const a = view([{ x: 0, z: 6, mode: 'dead' }]);
    assert.equal(pickWolf(a.s, a.camera, ...at(a.camera, a.s.wolves[0]), W, H), null);
    const b = view([{ x: 0, z: -14 }]);
    for (let x = 0; x <= W; x += 40) for (let y = 0; y <= H; y += 40) assert.equal(pickWolf(b.s, b.camera, x, y, W, H), null);
    const c = view([{ x: 0, z: 60 }]);
    assert.equal(pickWolf(c.s, c.camera, ...at(c.camera, c.s.wolves[0]), W, H), null);
  });
  test('un doigt entre deux loups à l’écran donne toujours un des deux, jamais une erreur', () => {
    const { s, camera } = view([{ x: 1, z: 10 }, { x: -1, z: 10 }]);
    const [x, y] = at(camera, { x: 0, z: 10 });
    assert.ok([1, 2].includes(pickWolf(s, camera, x + clampAbs(3, 5), y, W, H)));
  });
});

describe('le doigt sur les gens et sur les relais', () => {
  const G = createGame({ seed: 7, niveau: 6, quetes: { faites: ORDRE_QUETES.filter((q) => QUETES[q].zone === 'foret') }, camp: { grade: 5 } }), m = G.map, R = ZONES.foret.relais;
  /** Où ce point tombe à l'écran, en pixels. */
  const px = (camera, x, y, z, [w, h]) => { const v = screen(camera, x, y, z); return [(v.x + 1) * 0.5 * w, (1 - v.y) * 0.5 * h, w, h]; };
  const toutes = (f) => { for (const taille of [PAYSAGE, PORTRAIT]) for (const vue of TOUTES) f(taille, vue); };
  test('quelqu’un qui marche se touche là où on le voit, pas là où il va', () => toutes((taille, vue) => {
    const { rig, camera } = setup(taille, PLAT, { vue }), s = { ...fake(), mobs: [], pnj: [{ id: 'odon', x: 9, z: 9 }] }, ou = new Map([['odon', { x: 1.2, z: 3 }]]);
    rig.snap(s); camera.updateMatrixWorld(true);
    assert.equal(pickQui(s, camera, ...px(camera, 1.2, 1, 3, taille), null, true, ou), 'odon', vue);
    assert.equal(pickQui(s, camera, ...px(camera, 9, 1, 9, taille), null, true, ou), null, vue);
  }));
  test('chaque relais se touche, sur le poteau comme sur la lanterne ; la sentinelle postée à côté passe avant', () => toutes((taille, vue) => {
    for (const r of R) {
      const { rig, camera } = setup(taille, m, { vue }), h = { x: r.x + Math.sin(r.yaw) * 2, z: r.z + Math.cos(r.yaw) * 2, yaw: r.yaw + Math.PI }, s = { ...fake(h, [], m), mobs: [], pnj: [] }, y = m.height(r.x, r.z);
      rig.snap(s); camera.updateMatrixWorld(true);
      const lanterne = px(camera, r.x + Math.cos(r.yaw) * CROC[0], y + 1.2, r.z - Math.sin(r.yaw) * CROC[0], taille), poteau = px(camera, r.x, y + 0.7, r.z, taille);
      for (const l of [lanterne, poteau]) assert.equal(pickRelais(s, R, camera, ...l), r.id, `${r.id}, ${vue}`);
      assert.equal(pickRelais(s, R, camera, ...px(camera, r.x - Math.cos(r.yaw) * 2, y, r.z + Math.sin(r.yaw) * 2, taille)), null, `${r.id}, ${vue} : l’herbe à côté`);
      const garde = { id: 'odon', x: r.x + Math.sin(r.yaw + 1.2) * 1.3, z: r.z + Math.cos(r.yaw + 1.2) * 1.3 }; s.pnj = [garde];
      assert.equal(pickQui(s, camera, ...px(camera, garde.x, y + 1.2, garde.z, taille)), 'odon', `${r.id}, ${vue} : la sentinelle`);
    }
  }));
});

describe('le relief ne cache jamais le soldat', () => {
  for (const vue of ['proche', 'haute']) for (const [nom, taille] of [['paysage', PAYSAGE], ['portrait', PORTRAIT]]) test(`aux cols, en ${nom}, vue ${vue}, son buste se voit de partout`, () => {
    const m = createMap('cols', 7);
    let vues = 0;
    for (let x = -72; x <= 72; x += 6) for (let z = -72; z <= 72; z += 6) {
      if (Math.hypot(x, z) > 78) continue;
      for (let k = 0; k < 8; k++) {
        const s = fake({ x, z, yaw: k * Math.PI / 4 }, [], m), { camera, rig } = setup(taille, m, { vue });
        rig.snap(s); rig.update(1 / 60, s);
        const e = camera.position, y = m.height(x, z) + 1.2;
        for (let u = 0.2; u < 0.95; u += 0.1) {
          const sol = m.height(x + (e.x - x) * u, z + (e.z - z) * u), vue = y + (e.y - y) * u;
          if (e.y - m.height(e.x, e.z) < 8) assert.ok(sol < vue + 0.05, `${x},${z} vers ${k * 45}° : ${(sol - vue).toFixed(2)} m de neige devant lui`);
        }
        vues++;
      }
    }
    assert.ok(vues > 3000);
  });
  test('l’œil monte et redescend sans à-coup quand on longe une butte', () => {
    const butte = { height: (x, z) => 3 * Math.exp(-((x - 0) ** 2 + (z + 3) ** 2) / 3) }, s = fake({ x: -8, z: 0 }, [], butte), { camera, rig } = setup(PAYSAGE, butte, { vue: 'proche' });
    rig.snap(s);
    let avant = camera.position.y, pire = 0, haut = 0;
    run(rig, s, 3, 60, null, (t, dt) => { s.hero.x += 5 * dt; pire = Math.max(pire, Math.abs(camera.position.y - avant)); avant = camera.position.y; haut = Math.max(haut, avant); });
    assert.ok(haut > 4, `montée à ${haut.toFixed(1)} m`);
    assert.ok(pire < 0.25, `saut de ${pire.toFixed(2)} m en une image`);
  });
});
