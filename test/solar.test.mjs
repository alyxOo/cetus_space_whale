// The solar system as it really is: checked against what everybody could see in the sky on known days
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSolar } from '../src/data/voyages/solar.js';
import { axisOf, placeOfMoon, planetOf } from '../src/data/voyages/solar/moons.js';
import { placeOfPlanet, PLANETS, wayOfPlanet } from '../src/data/voyages/solar/planets.js';
import { turningOf } from '../src/world/bodies/spin.js';

const day = (text) => new Date(text + 'Z');
const degrees = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a.dot(b) / a.length() / b.length()))) * 180) / Math.PI;
/** where something stands in the sky of Earth */
const seenFromEarth = (planet, date) => placeOfPlanet(planet, date).sub(placeOfPlanet('earth', date));
const sunSeenFromEarth = (date) => placeOfPlanet('earth', date).negate();

test('planets that met in the sky meet here', () => {
  for (const [a, b, when, apart] of [
    ['jupiter', 'saturn', '2020-12-21T18:20', 0.1], // the great conjunction
    ['venus', 'jupiter', '2023-03-02T05:00', 0.49],
    ['venus', 'jupiter', '2025-08-12T07:30', 0.86],
  ]) {
    const date = day(when);
    const found = degrees(seenFromEarth(a, date), seenFromEarth(b, date));
    assert.ok(Math.abs(found - apart) < 0.15, `${a} and ${b} on ${when}: ${found.toFixed(2)} degrees instead of ${apart}`);
  }
  // Venus passed before the Sun
  assert.ok(degrees(seenFromEarth('venus', day('2012-06-06T01:30')), sunSeenFromEarth(day('2012-06-06T01:30'))) < 0.3);
  // Mars stood opposite of it
  assert.ok(degrees(seenFromEarth('mars', day('2025-01-16T02:30')), sunSeenFromEarth(day('2025-01-16T02:30'))) > 175);
});

test('the distances are right', () => {
  for (const [planet, when, units] of [
    ['earth', '2026-01-03T17:00', 0.9833], // closest to the Sun
    ['earth', '2026-07-06T17:00', 1.0166],
    ['mars', '2020-08-03T09:00', 1.3814],
    ['neptune', '2026-12-24T12:00', 29.88],
    ['pluto', '1989-09-05T00:00', 29.66], // closer than Neptune in those years
  ]) {
    const found = placeOfPlanet(planet, day(when)).length();
    assert.ok(Math.abs(found - units) < units * 0.003, `${planet} on ${when}: ${found}`);
  }
});

test('seasons, new moons and full moons', () => {
  // on the longest day the north pole leans to the Sun as far as it can, on the first day of spring not at all
  const lean = (when) => 90 - degrees(axisOf('earth').axis, sunSeenFromEarth(day(when)));
  assert.ok(Math.abs(lean('2026-06-21T08:25') - 23.44) < 0.05, `summer ${lean('2026-06-21T08:25')}`);
  assert.ok(Math.abs(lean('2026-03-20T14:46')) < 0.2, `spring ${lean('2026-03-20T14:46')}`);
  const fromSun = (when) => degrees(placeOfMoon('moon', day(when)), sunSeenFromEarth(day(when)));
  for (const when of ['2024-04-08T18:18', '2026-08-12T17:46', '2027-08-02T10:07'])
    assert.ok(fromSun(when) < 2.5, `the eclipse of ${when}: ${fromSun(when)}`);
  for (const when of ['2025-03-14T06:55', '2026-12-24T01:28']) assert.ok(fromSun(when) > 173, `the full moon of ${when}: ${fromSun(when)}`);
});

test('axes and moons lean as they should', () => {
  const date = day('2026-12-24T12:00');
  const TILTS = { mercury: 0, venus: 2.6, earth: 23.4, mars: 25.2, jupiter: 3.1, saturn: 26.7, uranus: 82.2, neptune: 28.3, pluto: 119.6 };
  for (const planet of PLANETS) {
    const [a, b] = wayOfPlanet(planet, date, 8);
    const up = a.clone().cross(b);
    assert.ok(Math.abs(degrees(axisOf(planet).axis, up) - TILTS[planet]) < 0.8, `${planet} leans by ${degrees(axisOf(planet).axis, up)}`);
  }
  // in the plane of the rings and of the equator, only Triton leans against it
  for (const moon of ['io', 'europa', 'ganymede', 'callisto', 'enceladus', 'titan'])
    assert.ok(Math.abs(degrees(placeOfMoon(moon, date), axisOf(planetOf(moon)).axis) - 90) < 0.1, moon);
});

test('Io, Europa and Ganymede never stand on one side all three', () => {
  for (let i = 0; i < 400; i++) {
    const date = new Date(Date.UTC(2020, 0, 1) + i * 7.77 * 86400000);
    const [io, europa, ganymede] = ['io', 'europa', 'ganymede'].map((moon) => placeOfMoon(moon, date).normalize());
    const together = io.clone().add(europa).add(ganymede).length();
    assert.ok(together < 2.75, `${date.toISOString()}: ${together}`);
  }
});

test('in the game they keep their directions and their order, and the outer ones stand farther apart', () => {
  const date = day('2026-12-24T12:00');
  const { bodies } = createSolar(date);
  const at = Object.fromEntries(bodies.map((body) => [body.id, body.at]));
  for (const planet of PLANETS) assert.ok(degrees(at[planet], placeOfPlanet(planet, date)) < 1e-5, planet);
  const far = PLANETS.map((planet) => at[planet].length());
  assert.deepEqual(
    far,
    [...far].sort((a, b) => a - b),
  );
  assert.ok(far[7] - far[6] > 2 * (far[3] - far[2]), 'Uranus and Neptune are farther apart than Earth and Mars');
});

test('worlds turn in their true order, Jupiter first and Venus last, as long as their facts say, and never so fast that the ground runs away', () => {
  const { bodies } = createSolar(day('2026-12-24T12:00'));
  const find = (id) => bodies.find((body) => body.id === id);
  const speed = (id) => turningOf(find(id));
  const planets = ['jupiter', 'saturn', 'neptune', 'uranus', 'earth', 'mars', 'pluto', 'mercury', 'venus'];
  assert.deepEqual(
    [...planets].sort((a, b) => speed(b) - speed(a)),
    planets,
  );
  assert.deepEqual([...PLANETS].sort(), [...planets].sort());
  // a day on each of them compared with one on Earth, and what the logbook tells about it
  const hours = (id) => (23.9345 * speed('earth')) / speed(id);
  for (const [id, real] of Object.entries({
    jupiter: 9.925,
    saturn: 10.656,
    uranus: 17.24,
    neptune: 16.11,
    mars: 24.62,
    moon: 655.7,
    io: 42.46,
  }))
    assert.ok(Math.abs(hours(id) / real - 1) < 0.002, `${id}: ${hours(id)} hours`);
  assert.ok(find('jupiter').facts.some((fact) => fact.includes('once in less than ten hours')) && hours('jupiter') < 10);
  assert.ok(find('mars').facts.some((fact) => fact.includes('24.7 hours')) && Math.abs(hours('mars') - 24.7) < 0.1);
  assert.ok(find('venus').isBackwards && !find('jupiter').isBackwards);
  // units a second at the equator. The wind in the clouds of a giant is 5.5 units a second fast, and a humpback swims at 42 without any haste
  for (const { id, kind, radius } of bodies) {
    const pace = speed(id) * radius;
    assert.ok(pace > 0 && pace < (kind === 'giant' ? 5.5 : 1), `the ground of ${id} goes by at ${pace.toFixed(1)}`);
  }
});
