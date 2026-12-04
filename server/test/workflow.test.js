import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, ASSET_STATUS_FOR_ISSUE } from '../src/utils/workflow.js';

test('valid transitions are allowed', () => {
  assert.ok(canTransition('reported', 'assigned'));
  assert.ok(canTransition('maintenance_in_progress', 'resolved'));
  assert.ok(canTransition('resolved', 'reopened'));
});

test('invalid transitions are rejected', () => {
  assert.equal(canTransition('reported', 'resolved'), false);
  assert.equal(canTransition('closed', 'resolved'), false);
  assert.equal(canTransition('assigned', 'closed'), false);
});

test('resolving returns the asset to operational', () => {
  assert.equal(ASSET_STATUS_FOR_ISSUE.resolved, 'operational');
  assert.equal(ASSET_STATUS_FOR_ISSUE.inspection_started, 'under_inspection');
});
