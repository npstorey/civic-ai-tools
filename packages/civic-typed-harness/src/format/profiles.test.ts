// captureMethod vocabulary-surface tests: the harness's profile constants
// must be consistent with verify-core's Q32 fallback table — by construction
// (they ARE the table entry) and by assertion (this test locks the values).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE_CAPTURE_VOCAB } from '@typedstandards/verify-core';
import {
  AI_ASSISTED_ANALYSIS_PROFILE_TYPE,
  AI_ASSISTED_ANALYSIS_CAPTURE_METHODS,
} from './profiles.ts';
import { DATHERE_PRODUCER_PROFILE } from './dathere.ts';
// Namespace import: a name the module may not export yet is read through it.
import * as profilesModule from './profiles.ts';

test('hub ADR-0041: the civicaitools-v2 subtype constant sits beside v1\'s, under the profile type', () => {
  const v2 = (profilesModule as Record<string, unknown>).CIVICAITOOLS_V2_PRODUCER_PROFILE;
  assert.equal(v2, 'ai-assisted-analysis/civicaitools-v2');
  assert.equal(profilesModule.CIVICAITOOLS_V1_PRODUCER_PROFILE, 'ai-assisted-analysis/civicaitools-v1', 'v1 is unchanged');
  assert.equal((v2 as string).split('/')[0], AI_ASSISTED_ANALYSIS_PROFILE_TYPE);
});

test('profile type matches the compound producerProfile prefix', () => {
  assert.equal(AI_ASSISTED_ANALYSIS_PROFILE_TYPE, 'ai-assisted-analysis');
  assert.equal(
    DATHERE_PRODUCER_PROFILE.split('/')[0],
    AI_ASSISTED_ANALYSIS_PROFILE_TYPE,
  );
});

test('captureMethod vocabulary is verify-core\'s Q32 fallback-table entry (single-sourced)', () => {
  assert.equal(
    AI_ASSISTED_ANALYSIS_CAPTURE_METHODS,
    PROFILE_CAPTURE_VOCAB[AI_ASSISTED_ANALYSIS_PROFILE_TYPE],
    'must be the same array object — re-exported, not copied',
  );
  assert.deepEqual(AI_ASSISTED_ANALYSIS_CAPTURE_METHODS, [
    'chat-flow-stream',
    'claude-code-jsonl-readback',
    'claude-code-self-report',
  ]);
});
