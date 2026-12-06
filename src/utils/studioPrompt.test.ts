import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSystemInstruction,
  DEFAULT_STUDIO_CONFIG,
  EVALUATION_JSON_SCHEMA_PREVIEW,
  QUESTION_JSON_SCHEMA_PREVIEW,
} from './studioPrompt';

test('buildSystemInstruction embeds persona, strictness, active role, and custom addendum', () => {
  const prompt = buildSystemInstruction(
    {
      ...DEFAULT_STUDIO_CONFIG,
      interviewerName: 'Dr. Elena Rostova',
      interviewerTitle: 'Staff Distributed Systems Engineer',
      strictness: 'Bar Raiser',
      customAddendum: 'Focus follow-ups on lock-free concurrency.',
    },
    'Backend Systems',
  );

  assert.match(prompt, /Dr\. Elena Rostova/);
  assert.match(prompt, /Staff Distributed Systems Engineer/);
  assert.match(prompt, /senior bar-raiser standards/i);
  assert.match(prompt, /Active Interview Track:\*\* Backend Systems/);
  assert.match(prompt, /CUSTOM STUDIO ADDENDUM/);
  assert.match(prompt, /lock-free concurrency/);
});

test('structured JSON schemas declare required evaluation and question fields', () => {
  assert.ok(EVALUATION_JSON_SCHEMA_PREVIEW.required.includes('overallScore'));
  assert.ok(EVALUATION_JSON_SCHEMA_PREVIEW.required.includes('rubricBreakdown'));
  assert.ok(QUESTION_JSON_SCHEMA_PREVIEW.required.includes('starterCode'));
  assert.ok(QUESTION_JSON_SCHEMA_PREVIEW.required.includes('socraticHints'));
});
