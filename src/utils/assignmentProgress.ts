export interface AssignmentProgressFields {
  status?: string;
  loggedAt?: string;
  copiedAt?: string;
  dismissedAt?: string;
}

/** Logged, copied, completed or dismissed assignments leave the athlete's active team view. */
export const isAssignmentDone = (assignment: AssignmentProgressFields): boolean => {
  if (assignment.loggedAt || assignment.copiedAt || assignment.dismissedAt) {
    return true;
  }
  return assignment.status === 'completed' || assignment.status === 'copied';
};

export const isAssignmentDismissed = (assignment: AssignmentProgressFields): boolean =>
  Boolean(assignment.dismissedAt);

export const splitAssignmentsByProgress = <T extends AssignmentProgressFields>(
  assignments: T[]
): { active: T[]; done: T[] } => {
  const active: T[] = [];
  const done: T[] = [];
  assignments.forEach((assignment) => {
    (isAssignmentDone(assignment) ? done : active).push(assignment);
  });
  return { active, done };
};
