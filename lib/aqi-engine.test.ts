import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndoorGuidance,
  buildPersonalizedBaselineActions,
  buildSustainableAlternatives,
  classifyAqi,
  DEFAULT_PROFILE,
  DEMO_SCENARIOS,
  estimateExposureReduction,
  findBestOutdoorWindows,
  getVentilationDecision,
} from './aqi-engine';

test('classifyAqi maps all EPA bands accurately and handles null/invalid', () => {
  assert.equal(classifyAqi(null).key, 'unknown');
  assert.equal(classifyAqi(-5).key, 'unknown');
  assert.equal(classifyAqi(35).key, 'good');
  assert.equal(classifyAqi(80).key, 'moderate');
  assert.equal(classifyAqi(125).key, 'sensitive');
  assert.equal(classifyAqi(175).key, 'unhealthy');
  assert.equal(classifyAqi(260).key, 'very_unhealthy');
  assert.equal(classifyAqi(340).key, 'hazardous');
});

test('findBestOutdoorWindows identifies cleanest midday window and warns on severe smog', () => {
  const moderateRes = findBestOutdoorWindows(
    DEMO_SCENARIOS.moderate_urban.hourly,
    DEFAULT_PROFILE
  );
  assert.equal(moderateRes.hasSafeWindow, true);
  assert.equal(moderateRes.windows[0].startLabel, '12:00');
  assert.equal(moderateRes.windows[0].endLabel, '14:00');

  const severeRes = findBestOutdoorWindows(
    DEMO_SCENARIOS.severe_winter_smog.hourly,
    DEFAULT_PROFILE
  );
  assert.equal(severeRes.hasSafeWindow, false);
  assert.equal(severeRes.windows[0].startLabel, '14:00');
  assert.ok(severeRes.summary.includes('No truly low-pollution window'));
});

test('getVentilationDecision closes windows during severe smog and opens on good air', () => {
  assert.equal(getVentilationDecision(42, ['air_purifier']).status, 'open');
  assert.equal(getVentilationDecision(120, ['exhaust_fan']).status, 'brief');
  assert.equal(getVentilationDecision(265, ['air_purifier']).status, 'closed');
  assert.equal(getVentilationDecision(null, []).status, 'unknown');
});

test('estimateExposureReduction calculates conservative diminishing returns and caps at 65%', () => {
  const actions = buildPersonalizedBaselineActions(310, DEFAULT_PROFILE);
  const none = estimateExposureReduction(actions, []);
  assert.equal(none.estimatedReductionPct, 0);

  const allIds = actions.map((a) => a.id);
  const all = estimateExposureReduction(actions, allIds);
  assert.ok(all.estimatedReductionPct > 0);
  assert.ok(all.estimatedReductionPct <= 65);
  assert.ok(all.assumptions.length >= 3);
});

test('buildIndoorGuidance explicitly warns that plants do not replace air filtration', () => {
  const items = buildIndoorGuidance(280, DEFAULT_PROFILE);
  const plantItem = items.find((i) => i.id === 'plants-myth-clarification');
  assert.ok(plantItem, 'Plant clarification item must exist');
  assert.equal(plantItem.evidenceType, 'evidence_based');
  assert.ok(
    plantItem.highlightNote?.toLowerCase().includes('not replace'),
    'Must clearly state plants do not replace filtration'
  );
});

test('buildSustainableAlternatives pauses walking/cycling recommendation during severe smog', () => {
  const severeOptions = buildSustainableAlternatives(290, DEFAULT_PROFILE);
  const activeOption = severeOptions.find((o) => o.id === 'safe-walking-cycling');
  assert.ok(activeOption);
  assert.equal(activeOption.recommendedNow, false);

  const cleanOptions = buildSustainableAlternatives(48, DEFAULT_PROFILE);
  const activeClean = cleanOptions.find((o) => o.id === 'safe-walking-cycling');
  assert.ok(activeClean);
  assert.equal(activeClean.recommendedNow, true);
});
