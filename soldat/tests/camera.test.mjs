// Vérifie la caméra (directions, fluidité, limites, cible retrouvée) et le choix d'un loup au doigt.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCameraRig, CAMERA } from '../src/render/camera.js';
import { pickWolf } from '../src/render/picking.js';
import { groundHeight, angleDiff, createRng, SOLDAT } from '../src/core/index.js';

const MAP = { height: groundHeight };
const PLAT = { height: () => 0 };
const PAYSAGE = [844, 390], PORTRAIT = [390, 844];
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} ≠ ${b} (±${eps})`);
const clampAbs = (v, m) => Math.max(-m, Math.min(m, v));

/** État minimal, sans les règles : on place le soldat et les loups à la main. */
function fake(hero = {}, wolves = [], map = PLAT) {
  return {
    map, kills: 0,
    hero: { x: 0, z: 0, yaw: 0, hp: 160, maxHp: 160, alive: true, targetId: null, inCombat: false, charge: null, whirl: null, speed: SOLDAT.vitesse, ...hero },
    wolves: wolves.map((w, i) => ({ id: i + 1, mode: 'chase', size: 1, ...w })),
  };
}
function setup([w, h] = PAYSAGE, map = PLAT, opts = {}) {
  const camera = new PerspectiveCamera(50, w / h, 0.1, 200);
  return { camera, rig: createCameraRig(camera, map, { reduced: true, ...opts }) };
}
const run = (rig, state, sec, fps, move = { x: 0, y: 0 }, each) => {
  for (let i = 0; i < Math.round(sec * fps); i++) { each?.(i / fps, 1 / fps); rig.update(1 / fps, state, move, {}); }
};
const screen = (camera, x, y, z) => new Vector3(x, y, z).project(camera);
const visible = (camera, w) => {
  const v = new Vector3(w.x, 0.6, w.z).applyMatrix4(camera.matrixWorldInverse);
  const p = screen(camera, w.x, 0.6, w.z);
  return v.z < 0 && Math.abs(p.x) < 0.95 && p.y < 0.95 && p.y > (camera.aspect < 1 ? -0.58 : -0.85); // en portrait, la barre cache le bas
};

describe('joystick → monde', () => {
  test('caméra derrière un soldat qui regarde vers +z', () => {
    const { rig } = setup();
    rig.snap(fake());
    const out = {};
    rig.toWorld(0, 1, out); near(out.x, 0, 1e-9); near(out.z, 1, 1e-9);
    rig.toWorld(1, 0, out); near(out.x, -1, 1e-9); near(out.z, 0, 1e-9);   // la droite de l'image est vers -x
    rig.toWorld(0, -1, out); near(out.z, -1, 1e-9);
    assert.equal(rig.toWorld(0, 0, out), out);
    near(Math.hypot(out.x, out.z), 0, 1e-12);
  });
  test('pour tout angle : à droite du joystick = à droite de l’image, en haut = plus loin', () => {
    for (const yaw of [0, 0.7, 2.2, -1.9, 3.1]) {
      const { rig, camera } = setup();
      rig.snap(fake({ yaw }));
      const r = rig.toWorld(1, 0, {}), u = rig.toWorld(0, 1, {});
      assert.ok(screen(camera, r.x, 1, r.z).x > screen(camera, 0, 1, 0).x + 0.05);
      assert.ok(screen(camera, u.x, 0, u.z).y > screen(camera, 0, 0, 0).y + 0.02);
      near(Math.hypot(r.x, r.z), 1, 1e-9);
      near(r.x * u.x + r.z * u.z, 0, 1e-9);
    }
  });
});

describe('fluidité', () => {
  test('même trajet à 20, 60 et 120 images par seconde', () => {
    const at = (fps) => {
      const { rig, camera } = setup();
      const s = fake();
      rig.snap(s);
      // il court en cercle puis s'arrête, joystick de côté ; un glissement de doigt au milieu
      run(rig, s, 4, fps, { x: 0.8, y: 0.6 }, (t, dt) => { s.hero.x = 5 * Math.sin((t + dt) * 0.7); s.hero.z = 5 - 5 * Math.cos((t + dt) * 0.7); });
      rig.drag(120, 40);
      run(rig, s, 0.5, fps);
      return { yaw: rig.yaw, pitch: rig.pitch, x: camera.position.x, y: camera.position.y, z: camera.position.z };
    };
    const a = at(20), b = at(120), c = at(60);
    for (const k of ['yaw', 'pitch']) { near(a[k], b[k], 0.01, k); near(c[k], b[k], 0.01, k); }
    for (const k of ['x', 'y', 'z']) near(a[k], b[k], 0.12, k);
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
  test('un glissement tourne exactement de ce qu’on demande, sans rebond', () => {
    const { rig } = setup();
    const s = fake();
    rig.snap(s);
    rig.drag(-100, 0);
    let last = rig.yaw;
    run(rig, s, 1, 60, undefined, () => { assert.ok(rig.yaw >= last - 1e-9); last = rig.yaw; });
    near(rig.yaw, 100 * CAMERA.glisse, 1e-4);
  });
});

describe('rotation automatique', () => {
  test('de côté : environ 1,1 rad/s ; vers la caméra : rien', () => {
    const turn = (move) => {
      const { rig } = setup();
      const s = fake();
      rig.snap(s);
      run(rig, s, 1, 60, move);
      const y = rig.yaw;
      run(rig, s, 1, 60, move);
      return rig.yaw - y;
    };
    near(turn({ x: 1, y: 0 }), -CAMERA.tour, 0.02);
    near(turn({ x: -1, y: 0 }), CAMERA.tour, 0.02);
    near(turn({ x: 0, y: 1 }), 0, 1e-9);
    near(turn({ x: 0, y: -1 }), 0, 1e-9);
    near(turn({ x: 0.7, y: -0.7 }), 0, 0.02);
    near(turn({ x: 0.2, y: -0.95 }), 0, 1e-6);
  });
  test('s’arrête pendant et juste après un glissement du doigt', () => {
    const { rig } = setup();
    const s = fake();
    rig.snap(s);
    run(rig, s, 1, 60, { x: 1, y: 0 });
    rig.drag(0.001, 0);
    const y = rig.yaw;
    run(rig, s, 0.8, 60, { x: 1, y: 0 });
    near(rig.yaw, y, 0.07);
    run(rig, s, 3, 60, { x: 1, y: 0 });
    assert.ok(rig.yaw < y - 1, 'elle reprend ensuite');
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
        s.hero.x = 40 * Math.sin(i * 0.004); s.hero.z = 40 * Math.cos(i * 0.0031);
        rig.update(1 / 60, s, { x: rng.range(-1, 1), y: rng.range(-1, 1) }, {});
        const c = camera.position;
        assert.ok(c.y >= groundHeight(c.x, c.z) + 0.3, 'sous le sol');
        assert.ok(rig.pitch >= 4 * Math.PI / 180 - 1e-6 && rig.pitch <= 62 * Math.PI / 180 + 1e-6);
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

describe('la cible hors de l’image', () => {
  for (const size of [PAYSAGE, PORTRAIT]) {
    for (const [nom, w] of [['derrière la caméra', { x: 0.2, z: -11 }], ['derrière le soldat', { x: 1, z: -4 }], ['loin à droite', { x: -12, z: 1 }], ['loin à gauche', { x: 9, z: -3 }]]) {
      test(`${size[0]}x${size[1]} : ${nom}, elle finit dans l’image`, () => {
        const { rig, camera } = setup(size);
        const s = fake({ targetId: 1, inCombat: true }, [w]);
        rig.snap(s);
        run(rig, s, 0.05, 60);
        assert.ok(!visible(camera, w), 'au départ on ne la voit pas');
        let max = 0, last = rig.yaw;
        run(rig, s, 3.5, 60, undefined, () => { max = Math.max(max, Math.abs(rig.yaw - last) * 60); last = rig.yaw; });
        assert.ok(visible(camera, w), 'elle se voit');
        assert.ok(visible(camera, { x: 0, z: 0 }), 'le soldat aussi');
        assert.ok(max < 3, `rotation trop vive : ${max}`);
        const y = rig.yaw;
        run(rig, s, 5, 60);
        near(rig.yaw, y, 0.02, 'puis elle ne bouge plus');
      });
    }
  }
  // Le loup est-il derrière le dos du soldat, vu de la caméra ?
  const derriere = (camera, h, w) => {
    const a = screen(camera, h.x, 0.9, h.z), b = screen(camera, w.x, 0.6, w.z), haut = screen(camera, h.x, 1.75, h.z).y;
    const large = 0.4 * camera.projectionMatrix.elements[0] / camera.position.distanceTo(new Vector3(h.x, 1, h.z));
    return Math.abs(b.x - a.x) < large && b.y < haut;
  };
  for (const taille of [PAYSAGE, PORTRAIT]) {
    test(`${taille[0]}x${taille[1]} : en approchant tout droit, ou au bout d’une Charge, le loup n’est pas caché par le soldat`, () => {
      for (const [v, charge] of [[5.2, null], [21, { t: 0 }]]) {
        const { rig, camera } = setup(taille);
        const s = fake({ yaw: 0, targetId: 1 }, [{ x: 0, z: 14, mode: 'idle' }]), h = s.hero, w = s.wolves[0];
        rig.snap(s); run(rig, s, 0.4, 60);
        h.charge = charge;
        let cache = 0;
        run(rig, s, 4, 60, { x: 0, y: charge ? 0 : 1 }, (t, dt) => {
          if (w.z - h.z > 2) h.z += v * dt; else h.charge = null;
          if (w.z - h.z < 7 && derriere(camera, h, w)) cache += dt;
        });
        assert.ok(cache < 0.1, `${charge ? 'Charge' : 'approche'} : caché ${cache.toFixed(2)} s`);
      }
    });
  }
  test('hors combat, ou si le joueur vient de glisser, ou s’il fuit : elle ne s’en mêle pas', () => {
    const w = { x: 0, z: -6 };
    const a = setup(), sa = fake({ targetId: 1, inCombat: false }, [w]);
    a.rig.snap(sa); run(a.rig, sa, 3, 60); near(a.rig.yaw, 0, 1e-6);
    const b = setup(), sb = fake({ targetId: 1, inCombat: true }, [w]);
    b.rig.snap(sb); b.rig.drag(0.001, 0); run(b.rig, sb, 1.3, 60); near(b.rig.yaw, 0, 1e-3);
    const c = setup(), sc = fake({ targetId: 1, inCombat: true }, [w]);
    c.rig.snap(sc); run(c.rig, sc, 3, 60, { x: 0, y: 1 }); near(c.rig.yaw, 0, 1e-3);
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
