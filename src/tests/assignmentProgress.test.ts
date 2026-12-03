import { describe, expect, it } from '@jest/globals';
import {
  isAssignmentDismissed,
  isAssignmentDone,
  splitAssignmentsByProgress,
} from '@/utils/assignmentProgress';

describe('assignmentProgress', () => {
  it('treats logged, copied, completed, and dismissed assignments as done', () => {
    expect(isAssignmentDone({ status: 'not-started', loggedAt: '2026-03-26T10:00:00.000Z' })).toBe(true);
    expect(isAssignmentDone({ status: 'not-started', copiedAt: '2026-03-26T10:00:00.000Z' })).toBe(true);
    expect(isAssignmentDone({ status: 'completed' })).toBe(true);
    expect(isAssignmentDone({ status: 'copied' })).toBe(true);
    expect(isAssignmentDone({ status: 'not-started', dismissedAt: '2026-03-26T10:00:00.000Z' })).toBe(true);
    expect(isAssignmentDone({ status: 'in-progress' })).toBe(false);
    expect(isAssignmentDone({ status: 'not-started' })).toBe(false);
  });

  it('detects dismissed assignments', () => {
    expect(isAssignmentDismissed({ dismissedAt: '2026-03-26T10:00:00.000Z' })).toBe(true);
    expect(isAssignmentDismissed({ status: 'completed' })).toBe(false);
  });

  it('splits active and done assignments', () => {
    const result = splitAssignmentsByProgress([
      { id: 'a', status: 'not-started' },
      { id: 'b', status: 'in-progress', loggedAt: '2026-03-26T10:00:00.000Z' },
      { id: 'c', status: 'copied' },
      { id: 'd', status: 'not-started', dismissedAt: '2026-03-26T10:00:00.000Z' },
    ]);

    expect(result.active.map((item) => item.id)).toEqual(['a']);
    expect(result.done.map((item) => item.id)).toEqual(['b', 'c', 'd']);
  });
});
