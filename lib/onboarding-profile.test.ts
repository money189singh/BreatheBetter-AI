import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOnboardingSummary,
  sanitizeAndBuildProfile,
  sanitizeCityInput,
} from './onboarding-profile';

test('sanitizeCityInput strips control/HTML chars and trims excessive whitespace', () => {
  assert.equal(sanitizeCityInput('  New   Delhi <script> '), 'New Delhi script');
  assert.equal(sanitizeCityInput('   London  '), 'London');
});

test('sanitizeAndBuildProfile syncs household members into concerns and preserves budget & outdoor frequency', () => {
  const profile = sanitizeAndBuildProfile({
    city: 'London',
    householdType: 'family',
    householdMembers: ['adults', 'young_children', 'elderly', 'sensitive_lungs'],
    dailyRoutine: 'office',
    travelMethod: 'public_transport',
    outdoorActivity: 'daily_exercise',
    facilities: ['air_purifier', 'exhaust_fan'],
    monthlyBudget: 'zero_low_cost',
  });

  assert.equal(profile.city, 'London');
  assert.equal(profile.onboardingCompleted, true);
  assert.equal(profile.outdoorActivity, 'daily_exercise');
  assert.equal(profile.monthlyBudget, 'zero_low_cost');
  assert.ok(profile.concerns.includes('children'));
  assert.ok(profile.concerns.includes('elderly_members'));
  assert.ok(profile.concerns.includes('allergies'));
});

test('buildOnboardingSummary accurately tracks skipped optional steps and builds budget-aware highlights', () => {
  const minimalProfile = sanitizeAndBuildProfile({
    city: 'Tokyo',
    householdMembers: [],
    facilities: [],
    monthlyBudget: 'zero_low_cost',
  });

  const summary = buildOnboardingSummary(minimalProfile);
  assert.equal(summary.city, 'Tokyo');
  assert.equal(summary.totalQuestions, 8);
  assert.equal(summary.answeredCount, 2); // City + Monthly budget
  assert.equal(summary.rows[1].skipped, true);
  assert.ok(summary.highlights.some((h) => /budget-conscious|zero-cost/i.test(h)));
});
