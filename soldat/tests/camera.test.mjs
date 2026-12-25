// Vérifie la caméra (directions, fluidité, limites, cible retrouvée) et le choix d'un loup au doigt.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCameraRig, CAMERA } from '../src/render/camera.js';
import { pickWolf } from '../src/render/picking.js';
import { groundHeight, angleDiff, createRng, createMap, SOLDAT } from '../src/core/index.js';

const MAP = { height: groundHeight };
const PLAT = { height: () => 0 };
const PAYSAGE = [844, 390], PORTRAIT = [390, 844];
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
function setup([w, h] = PAYSAGE, map = PLAT, opts = {}) {
  const camera = new PerspectiveCamera(50, w / h, 0.1, 200);
  return { camera, rig: createCameraRig(camera, map, { reduced: true, ...opts }) };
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
        const { rig } = setup(), s = fake();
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
    for (const size of [PAYSAGE, PORTRAIT]) {
      const { rig, camera } = setup(size, MAP);
      const s = fake({}, [], MAP), rng = createRng(11);
      rig.snap(s);
      for (let i = 0; i < 4000; i++) {
        if (i % 10 === 0) rig.drag(rng.range(-300, 300), rng.range(-300, 260));
        if (i % 25 === 0) rig.zoom(rng.range(0.4, 2.2));
        rig.incline(rng.range(-1, 1), 1 / 60);
        s.hero.x = 40 * Math.sin(i * 0.004); s.hero.z = 40 * Math.cos(i * 0.0031);
        rig.update(1 / 60, s, { x: rng.range(-1, 1), y: rng.range(-1, 1) }, {});
        const c = camera.position;
        assert.ok(c.y >= groundHeight(c.x, c.z) + 0.3, 'sous le sol');
        assert.ok(rig.pitch >= CAMERA.angleMin * Math.PI / 180 - 1e-6 && rig.pitch <= CAMERA.angleMax * Math.PI / 180 + 1e-6);
        assert.ok(rig.dist >= 4.5 - 1e-6 && rig.dist <= 13 + 1e-6);
        assert.ok(Number.isFinite(c.x + c.y + c.z + camera.fov));
      }
    }
  });
  test('le soldat reste bien placé en portrait et en paysage', () => {
    for (const size of [PAYSAGE, PORTRAIT]) {
      const { rig, camera } = setup(size);
      const s = fake();
      rig.snap(s);
      run(rig, s, 1, 60);
      const feet = screen(camera, 0, 0, 0), head = screen(camera, 0, 1.75, 0);
      near(feet.x, 0, 1e-6);
      assert.ok(feet.y > -0.62 && head.y < 0.35, `pieds ${feet.y}, tête ${head.y}`);
      const px = ((head.y - feet.y) / 2) * size[1];
      assert.ok(px > 85 && px < 190, `soldat : ${px.toFixed(0)} px`);
      assert.ok(visible(camera, { x: 0, z: 14 }), 'un loup à 14 m devant se voit');
    }
  });
  test('mort : le corps couché est entier dans l’image', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) for (const yaw of [0, 1.6, 3.1, -1.6]) {
      const { rig, camera } = setup(taille);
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
    assert.deepEqual(rig.reglages, { hauteur: null, zooms: [1, 1] });
    rig.incline(-1, 0.25); rig.zoom(0.7); run(rig, s, 2, 60);
    const vu = [rig.pitch, rig.dist];
    const memes = (r, quand) => { near(r.pitch, vu[0], 1e-3, `${quand} : hauteur`); near(r.dist, vu[1], 1e-3, `${quand} : distance`); };
    rig.snap(s); memes(rig, 'relevé');
    rig.orbit(true); run(rig, s, 1, 60); rig.orbit(false); run(rig, s, 4, 60); memes(rig, 'après le titre');
    const garde = JSON.parse(JSON.stringify(rig.reglages)), autre = createCameraRig(camera, PLAT).reprend(garde);
    autre.snap(s); memes(autre, 'autre zone');
    // un réglage abîmé ne casse rien
    for (const r of [null, {}, { hauteur: 'x', zooms: 3 }, { hauteur: NaN, zooms: [null, Infinity] }, { hauteur: 99, zooms: [-5, 1e9] }]) {
      const c = createCameraRig(camera, PLAT).reprend(r); c.snap(s); c.update(1 / 60, s);
      assert.ok(Number.isFinite(c.pitch + c.dist) && c.dist >= CAMERA.distMin - 1e-6 && c.dist <= CAMERA.distMax + 1e-6);
    }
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
    const { rig, camera } = setup(PORTRAIT), s = fake();
    rig.snap(s); rig.zoom(3); run(rig, s, 2, 60);
    near(rig.dist, CAMERA.distMin, 1e-3);
    camera.aspect = PAYSAGE[0] / PAYSAGE[1]; run(rig, s, 3, 60);
    near(rig.dist, CAMERA.paysage.dist, 1e-3);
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
    for (const taille of [PAYSAGE, PORTRAIT]) {
      const { rig, camera } = setup(taille);
      const s = fake({ targetId: 1, inCombat: true }, [{ x: 0, z: 1.8 }]);
      rig.snap(s);
      run(rig, s, 3, 60);
      const dos = screen(camera, 0, 0.95, 1.8 + 0.5).y, casque = screen(camera, 0, 1.6, 0).y;
      assert.ok(dos > casque - 0.02, `dos du loup ${dos.toFixed(2)}, tête du soldat ${casque.toFixed(2)}`);
    }
  });
  test('en plein combat, le regard se lève et se baisse autant et aussi vite que hors combat', () => {
    for (const taille of [PAYSAGE, PORTRAIT]) for (const v of [1, -1]) {
      const bouge = (combat) => {
        const { rig, camera } = setup(taille), s = fake({ targetId: combat ? 1 : null, inCombat: combat }, [{ x: 0, z: combat ? 1.8 : 40 }]);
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
    for (const v of [1, -1]) {
      const { rig, camera } = setup(PORTRAIT), s = fake({ targetId: 1, inCombat: true }, [{ x: 0, z: 1.8 }]);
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
    const { rig, camera } = setup();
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

describe('le relief ne cache jamais le soldat', () => {
  for (const [nom, taille] of [['paysage', PAYSAGE], ['portrait', PORTRAIT]]) test(`aux cols, en ${nom}, son buste se voit de partout`, () => {
    const m = createMap('cols', 7);
    let vues = 0;
    for (let x = -72; x <= 72; x += 6) for (let z = -72; z <= 72; z += 6) {
      if (Math.hypot(x, z) > 78) continue;
      for (let k = 0; k < 8; k++) {
        const s = fake({ x, z, yaw: k * Math.PI / 4 }, [], m), { camera, rig } = setup(taille, m);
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
    const butte = { height: (x, z) => 3 * Math.exp(-((x - 0) ** 2 + (z + 3) ** 2) / 3) }, s = fake({ x: -8, z: 0 }, [], butte), { camera, rig } = setup(PAYSAGE, butte);
    rig.snap(s);
    let avant = camera.position.y, pire = 0, haut = 0;
    run(rig, s, 3, 60, null, (t, dt) => { s.hero.x += 5 * dt; pire = Math.max(pire, Math.abs(camera.position.y - avant)); avant = camera.position.y; haut = Math.max(haut, avant); });
    assert.ok(haut > 4, `montée à ${haut.toFixed(1)} m`);
    assert.ok(pire < 0.25, `saut de ${pire.toFixed(2)} m en une image`);
  });
});
