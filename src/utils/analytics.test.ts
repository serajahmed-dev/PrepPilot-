import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calibrateVerdict,
  computeAnalyticsSummary,
  computeWeightedScore,
  filterQuestions,
} from './analytics';
import { CURATED_QUESTIONS, SEED_SESSIONS } from '../data/seedData';

test('computeWeightedScore applies exact rubric weights and clamps bounds', () => {
  const score = computeWeightedScore({
    correctness: 90,
    timeSpaceComplexity: 80,
    codeQuality: 85,
    edgeCases: 70,
    communication: 100,
  });
  // 90*0.3 + 80*0.25 + 85*0.2 + 70*0.15 + 100*0.1 = 27 + 20 + 17 + 10.5 + 10 = 84.5 -> 85
  assert.equal(score, 85);

  const clampedMax = computeWeightedScore({
    correctness: 120,
    timeSpaceComplexity: 120,
    codeQuality: 120,
    edgeCases: 120,
    communication: 120,
  });
  assert.equal(clampedMax, 100);
});

test('calibrateVerdict enforces Strong Hire floor across all dimensions', () => {
  assert.equal(
    calibrateVerdict(88, {
      correctness: 90,
      timeSpaceComplexity: 88,
      codeQuality: 85,
      communication: 82,
      edgeCases: 75,
    }),
    'Strong Hire',
  );

  // Even with high overall score, a dimension below 70 caps at Hire
  assert.equal(
    calibrateVerdict(86, {
      correctness: 95,
      timeSpaceComplexity: 92,
      codeQuality: 90,
      communication: 80,
      edgeCases: 62,
    }),
    'Hire',
  );

  assert.equal(
    calibrateVerdict(64, {
      correctness: 65,
      timeSpaceComplexity: 60,
      codeQuality: 68,
      communication: 62,
      edgeCases: 65,
    }),
    'Borderline',
  );

  assert.equal(
    calibrateVerdict(48, {
      correctness: 45,
      timeSpaceComplexity: 50,
      codeQuality: 50,
      communication: 50,
      edgeCases: 45,
    }),
    'Needs Improvement',
  );
});

test('computeAnalyticsSummary aggregates seeded sessions accurately and handles empty input', () => {
  const summary = computeAnalyticsSummary(SEED_SESSIONS);
  assert.equal(summary.totalSessions, SEED_SESSIONS.length);
  assert.equal(summary.hireRatePercent, 100);
  assert.equal(summary.scoreDelta, 91 - 76);
  assert.equal(summary.trendPoints.length, SEED_SESSIONS.length);
  assert.ok(summary.readinessScore >= summary.averageScore);

  const empty = computeAnalyticsSummary([]);
  assert.equal(empty.totalSessions, 0);
  assert.equal(empty.readinessScore, 0);
  assert.equal(empty.trendPoints.length, 0);
});

test('filterQuestions filters cleanly by role, difficulty, and keyword search', () => {
  const hardOnly = filterQuestions(CURATED_QUESTIONS, {
    search: '',
    role: 'All',
    difficulty: 'Hard',
  });
  assert.ok(hardOnly.length >= 2);
  assert.ok(hardOnly.every((q) => q.difficulty === 'Hard'));

  const searchResult = filterQuestions(CURATED_QUESTIONS, {
    search: 'lru',
    role: 'Backend Systems',
    difficulty: 'Medium',
  });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].id, 'q-lru-cache');
});
