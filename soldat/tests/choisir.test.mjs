// Qui est sous le doigt, ennemi ou ami ? « node --test tests/choisir.test.mjs »
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { pickQui, pickWolf } from '../src/render/picking.js';

const W = 390, H = 844;
const camera = new PerspectiveCamera(60, W / H, 0.3, 200);
camera.position.set(0, 9, -9); camera.lookAt(0, 1, 5); camera.updateMatrixWorld();
const partie = (mobs, pnj) => ({ map: { height: () => 0 }, mobs: mobs.map((m, i) => ({ id: i + 1, espece: 'loup', mode: 'idle', ...m })), pnj });
const doigt = (x, z, haut = 0.8) => { const v = new Vector3(x, haut, z).project(camera); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
const qui = (s, [x, y], choisi) => pickQui(s, camera, x, y, W, H, choisi);

test('une personne se touche comme un monstre, avec une marge plus serrée', () => {
  const s = partie([{ x: 3, z: 9 }], [{ id: 'tancrede', x: -2, z: 5 }]), [x, y] = doigt(-2, 5);
  assert.equal(qui(s, [x, y]), 'tancrede');
  assert.equal(qui(s, [x - 38, y]), 'tancrede');
  assert.equal(qui(s, [x - 70, y]), null);
  assert.equal(qui(s, doigt(3, 9)), 1);
  assert.equal(pickWolf(s, camera, x, y, W, H), null, 'pickWolf ne voit que les monstres');
});
test('un ennemi qui nous attaque passe avant une personne ; un loup tranquille, non', () => {
  const gens = [{ id: 'brune', x: 0, z: 4 }];
  for (const [mode, attendu] of [['chase', 1], ['alert', 1], ['idle', 'brune'], ['dead', 'brune']]) assert.equal(qui(partie([{ x: 0.5, z: 5.2, mode }], gens), doigt(0, 4, 1)), attendu, mode);
});
test('celui qu’on a déjà choisi cède à un autre sous le doigt, mais reste choisi s’il est seul', () => {
  const s = partie([], [{ id: 'brune', x: 0, z: 4 }, { id: 'perrine', x: 0.1, z: 4.9 }]), d = doigt(0, 4.6, 1.2);
  const premier = qui(s, d), second = qui(s, d, premier);
  assert.notEqual(premier, second); assert.ok(second);
  assert.equal(qui(partie([], [{ id: 'brune', x: 0, z: 4 }]), doigt(0, 4), 'brune'), 'brune');
});
test('sans personne dans la partie, rien ne casse', () => { assert.equal(qui({ map: { height: () => 0 }, wolves: [] }, [100, 100]), null); });
