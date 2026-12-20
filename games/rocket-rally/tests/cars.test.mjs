import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../js/cars.mjs';
import { createCar, setPaint, updateCar } from '../js/car.mjs';

test('the garage offers distinct bodies with one free starter and rising unlock scores', () => {
  assert.equal(CARS[0].unlock, 0);
  assert.equal(new Set(CARS.map(car => car.id)).size, CARS.length);
  const bodies = CARS.map(({ id, unlock }, i) => {
    if (i) assert.ok(unlock > CARS[i - 1].unlock);
    const { body } = createCar(id).userData.rally;
    return body.geometry.attributes.position.array;
  });
  assert.ok(bodies.length >= 3);
  for (let i = 0; i < bodies.length; i++) {
    for (const other of bodies.slice(i + 1)) assert.notDeepEqual(bodies[i], other);
  }
  assert.deepEqual(createCar('unknown').userData.rally.body.geometry.attributes.position.array, bodies[0]);
});

for (const { id, name } of CARS) {
  test(name + ' keeps paint and grounded wheels when powers attach and detach', () => {
    const car = createCar(id);
    const { body, wheels, pods, magnet, shocks } = car.userData.rally;
    const colors = body.geometry.attributes.color.array;
    const original = colors.slice();
    setPaint(car, '#ff3658');
    assert.notDeepEqual(colors, original);
    const painted = colors.slice();

    updateCar(car, { time: 0.1, speed: 10, boost: true, magnet: true, spring: true });
    assert.ok(pods.visible && magnet.visible && shocks.visible);
    assert.ok(body.position.y > 0.6);
    assert.equal(wheels.length, 4);
    for (const wheel of wheels) {
      // One metre travelled, regardless of tyre size.
      assert.ok(Math.abs(wheel.rotation.x * wheel.position.y - 1) < 1e-6);
      assert.ok(Math.abs(wheel.position.y - 0.695 * wheel.scale.y) < 1e-6);
    }
    updateCar(car, { time: 1 });
    assert.ok(!pods.visible && !magnet.visible && !shocks.visible);
    assert.equal(body.position.y, 0);
    assert.deepEqual(colors, painted);
  });
}
