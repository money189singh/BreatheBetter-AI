import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMultiPollutantSummary,
  classifyNo2,
  classifyOzone,
  classifyPollen,
  classifyUvIndex,
} from './pollutants-pollen';

test('classifyOzone handles null and high thresholds accurately', () => {
  const missing = classifyOzone(null);
  assert.equal(missing.level, 'unavailable');
  assert.equal(missing.valueLabel, 'Unavailable');

  const high = classifyOzone(178);
  assert.equal(high.level, 'high');
  assert.equal(high.valueLabel, '178 µg/m³');
});

test('classifyNo2 and classifyUvIndex classify traffic exhaust and strong sun properly', () => {
  assert.equal(classifyNo2(28).level, 'low');
  assert.equal(classifyNo2(110).level, 'elevated');
  assert.equal(classifyUvIndex(9.4, 10.2).level, 'high');
  assert.equal(classifyUvIndex(null, 4.1).level, 'moderate');
});

test('classifyPollen reports Regional N/A cleanly when coverage is unavailable', () => {
  const res = classifyPollen({
    ozoneUgM3: 60,
    no2UgM3: 25,
    so2UgM3: 10,
    uvIndex: 3,
    uvIndexMax: 5,
    pollen: {
      available: false,
      grass: null,
      birch: null,
      alder: null,
      mugwort: null,
      olive: null,
      ragweed: null,
    },
  });
  assert.equal(res.level, 'unavailable');
  assert.equal(res.valueLabel, 'Regional N/A');
});

test('buildMultiPollutantSummary identifies dominant pollen when covered', () => {
  const cards = buildMultiPollutantSummary({
    ozoneUgM3: 95,
    no2UgM3: 45,
    so2UgM3: 18,
    uvIndex: 6.5,
    uvIndexMax: 7.2,
    pollen: {
      available: true,
      grass: 68,
      birch: 12,
      alder: 0,
      mugwort: 4,
      olive: null,
      ragweed: 2,
    },
  });
  assert.equal(cards.length, 5);
  const pollenCard = cards.find((c) => c.id === 'pollen');
  assert.ok(pollenCard);
  assert.equal(pollenCard.level, 'elevated');
  assert.match(pollenCard.levelLabel, /Grass/);
});
