import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SharedSessionAssignment } from '@/types/program';
import {
  getSharedSessionsForAthlete,
  dismissSharedSession,
} from '@/services/sessionService';
import { normalizeActivityType } from '@/types/activityLog';
import { formatPrescription } from '@/utils/prescriptionUtils';
import { toLocalDateString } from '@/utils/dateUtils';
import { splitAssignmentsByProgress } from '@/utils/assignmentProgress';
import { ClockIcon, UserIcon, XIcon } from '@heroicons/react/outline';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ActivityBadge,
  EmptyState,
  MetricChip,
  SectionDivider,
  Skeleton,
  StatusBadge,
  ViewToggle,
} from '@/components/ui';
import { formatRelativeDate, formatRelativeWithAbsolute } from '@/utils/displayFormatters';

interface SharedSessionsListProps {
  embedded?: boolean;
}

const SharedSessionsList: React.FC<SharedSessionsListProps> = ({ embedded = false }) => {
  const [assignments, setAssignments] = useState<SharedSessionAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<'compact' | 'detailed'>('compact');
  const [logDateByAssignment, setLogDateByAssignment] = useState<Record<string, string>>({});
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [doneExpanded, setDoneExpanded] = useState(false);
  const navigate = useNavigate();

  const todayKey = toLocalDateString(new Date());

  const loadSharedSessions = useCallback(async () => {
    try {
      setLoading(true);
      const sessions = await getSharedSessionsForAthlete();
      sessions.sort((a, b) => new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime());
      setAssignments(sessions);
    } catch (err) {
      console.error('Error loading shared sessions:', err);
      toast.error('Failed to load shared sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSharedSessions();
  }, [loadSharedSessions]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadSharedSessions();
      }
    };

    const handleFocus = () => {
      loadSharedSessions();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadSharedSessions]);

  const { active: activeAssignments, done: doneAssignments } = useMemo(
    () => splitAssignmentsByProgress(assignments),
    [assignments]
  );

  const toggleExpand = (assignmentId: string) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(assignmentId)) {
        next.delete(assignmentId);
      } else {
        next.add(assignmentId);
      }
      return next;
    });
  };

  const getLogDateKey = (assignmentId: string) => logDateByAssignment[assignmentId] || todayKey;

  const handleLogSession = (assignment: SharedSessionAssignment) => {
    const logDateKey = getLogDateKey(assignment.id);
    const sharedSessionImportRequestId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${assignment.id}-${Date.now()}`;

    navigate('/', {
      state: {
        sharedSessionAssignment: assignment,
        sharedSessionImportRequestId,
        logDateKey,
        exercises: assignment.sessionData.exercises,
      },
    });
  };

  const handleDismiss = async (assignment: SharedSessionAssignment) => {
    if (!window.confirm(`Dismiss "${assignment.sessionData.name}"? You can still find it under Done.`)) {
      return;
    }

    try {
      setDismissingId(assignment.id);
      await dismissSharedSession(assignment.id);
      setAssignments((prev) =>
        prev.map((item) =>
          item.id === assignment.id
            ? { ...item, dismissedAt: new Date().toISOString() }
            : item
        )
      );
      toast.success('Session dismissed');
    } catch (err) {
      console.error('Error dismissing session:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to dismiss session');
    } finally {
      setDismissingId(null);
    }
  };

  const getGuidedExerciseCount = (assignment: SharedSessionAssignment) => {
    return assignment.sessionData.exercises.filter((exercise) => {
      const hasStructured = !!exercise.prescription && exercise.instructionMode === 'structured';
      const hasFreeform = !!exercise.instructions && exercise.instructionMode === 'freeform';
      return hasStructured || hasFreeform;
    }).length;
  };

  const getCoachDisplayName = (assignment: SharedSessionAssignment) => {
    const rawName = assignment.sharedByName?.trim();
    if (!rawName) {
      return 'Your Coach';
    }

    if (assignment.sharedBy && rawName === assignment.sharedBy) {
      return 'Your Coach';
    }

    return rawName;
  };

  const renderSessionCard = (assignment: SharedSessionAssignment, options?: { isDone?: boolean }) => {
    const session = assignment.sessionData;
    const isExpanded = expandedSessions.has(assignment.id);
    const guidedExerciseCount = getGuidedExerciseCount(assignment);
    const isDone = options?.isDone === true;

    return (
      <div
        key={assignment.id}
        className="overflow-hidden rounded-2xl border border-border bg-bg-secondary transition-colors hover:border-accent-primary"
      >
        <div className="p-4 border-b border-border">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-text-primary mb-1">{session.name}</h3>
              <div className="flex items-center gap-2 text-sm text-text-secondary flex-wrap">
                {session.isWarmupSession && (
                  <span className="px-2 py-0.5 rounded-full bg-info-bg text-info-text text-xs font-medium">
                    Warm-up session
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <ClockIcon className="w-4 h-4" />
                  {viewMode === 'detailed'
                    ? formatRelativeWithAbsolute(assignment.assignedAt)
                    : formatRelativeDate(assignment.assignedAt)}
                </span>
                <MetricChip label="Exercises" value={session.exercises.length} />
                {viewMode === 'detailed' && (
                  <MetricChip label="Coach" value={getCoachDisplayName(assignment)} />
                )}
                {guidedExerciseCount > 0 && (
                  <MetricChip label="Guided" value={guidedExerciseCount} tone="accent" />
                )}
              </div>
            </div>
            <StatusBadge status={assignment.status} className="flex-shrink-0" />
          </div>

          {assignment.coachMessage && (
            <div className="bg-info-bg border border-info-border rounded-lg p-3 mb-3">
              <p className="text-sm text-info-text italic">"{assignment.coachMessage}"</p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
            {!isDone && (
              <label className="flex flex-col gap-1 text-xs font-medium text-text-tertiary">
                Log on
                <input
                  type="date"
                  value={getLogDateKey(assignment.id)}
                  onChange={(event) =>
                    setLogDateByAssignment((prev) => ({
                      ...prev,
                      [assignment.id]: event.target.value,
                    }))
                  }
                  className="min-h-[44px] rounded-xl border border-border bg-bg-tertiary px-3 py-2 text-sm font-semibold text-text-primary"
                />
              </label>
            )}
            <button
              onClick={() => handleLogSession(assignment)}
              className="min-h-[44px] flex-1 min-w-[140px] rounded-xl bg-accent-primary px-4 py-2 font-semibold text-text-on-accent transition-colors hover:bg-accent-hover"
            >
              {isDone
                ? 'Log again'
                : guidedExerciseCount > 0
                  ? 'Log with Guide'
                  : 'Log session'}
            </button>
            <button
              onClick={() => toggleExpand(assignment.id)}
              className="min-h-[44px] flex-1 min-w-[140px] rounded-xl border border-border bg-bg-tertiary px-4 py-2 font-semibold text-text-primary transition-colors hover:bg-bg-quaternary"
            >
              {isExpanded ? 'Hide' : 'View'} Details
            </button>
            {!isDone && (
              <button
                onClick={() => handleDismiss(assignment)}
                disabled={dismissingId === assignment.id}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 font-semibold text-text-tertiary transition-colors hover:bg-bg-tertiary disabled:opacity-50"
              >
                <XIcon className="h-4 w-4" />
                {dismissingId === assignment.id ? 'Dismissing...' : 'Dismiss'}
              </button>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="p-4 bg-bg-primary">
            <div className="space-y-2">
              {session.exercises.map((exercise, idx) => (
                <div
                  key={exercise.id}
                  className="bg-bg-tertiary rounded-lg p-3 hover:bg-bg-quaternary transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-text-tertiary text-sm font-medium w-6">
                          {idx + 1}.
                        </span>
                        <h5 className="text-text-primary font-medium">{exercise.name}</h5>
                        <ActivityBadge activityType={exercise.activityType} />
                      </div>
                      {exercise.prescription && exercise.instructionMode === 'structured' && (
                        <div className="text-sm text-info-text ml-8">
                          📋{' '}
                          {formatPrescription(
                            exercise.prescription,
                            normalizeActivityType(exercise.activityType)
                          )}
                        </div>
                      )}
                      {exercise.instructions && exercise.instructionMode === 'freeform' && (
                        <div className="text-sm text-accent-primary italic ml-8">
                          {exercise.instructions}
                        </div>
                      )}
                      {exercise.notes && (
                        <div className="text-sm text-text-tertiary ml-8 mt-1">
                          Note: {exercise.notes}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className={`${embedded ? 'py-4' : 'min-h-screen bg-bg-primary p-4'}`}>
        <div className="mx-auto max-w-4xl space-y-4">
          <Skeleton variant="rectangular" height="90px" className="rounded-2xl" />
          <Skeleton variant="card" count={3} />
        </div>
      </div>
    );
  }

  return (
    <div className={`${embedded ? '' : 'min-h-screen bg-bg-primary text-text-primary'}`}>
      {embedded ? (
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-text-primary">Assigned Sessions</h2>
          {activeAssignments.length > 0 && (
            <ViewToggle
              value={viewMode}
              onChange={setViewMode}
              className="mt-4"
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'detailed', label: 'Detailed' },
              ]}
            />
          )}
        </div>
      ) : (
        <header className="bg-bg-secondary border-b border-border p-4 sticky top-0 z-10">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold text-text-primary">Shared Sessions</h1>
            {activeAssignments.length > 0 && (
              <ViewToggle
                value={viewMode}
                onChange={setViewMode}
                className="mt-4"
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'detailed', label: 'Detailed' },
                ]}
              />
            )}
          </div>
        </header>
      )}

      <main className={`max-w-4xl mx-auto ${embedded ? '' : 'p-4 pb-20'}`}>
        {activeAssignments.length === 0 && doneAssignments.length === 0 ? (
          <div className="rounded-2xl border border-border bg-bg-secondary">
            <EmptyState
              icon={<UserIcon className="h-8 w-8" />}
              title="No shared sessions yet"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {activeAssignments.length === 0 ? (
              <div className="rounded-2xl border border-border bg-bg-secondary">
                <EmptyState
                  icon={<UserIcon className="h-8 w-8" />}
                  title="You're caught up"
                />
              </div>
            ) : (
              activeAssignments.map((assignment) => renderSessionCard(assignment))
            )}

            {doneAssignments.length > 0 && (
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDoneExpanded((prev) => !prev)}
                  className="w-full text-left"
                >
                  <SectionDivider
                    label={doneExpanded ? 'Done' : 'Done (tap to show)'}
                    count={doneAssignments.length}
                  />
                </button>
                {doneExpanded &&
                  doneAssignments.map((assignment) =>
                    renderSessionCard(assignment, { isDone: true })
                  )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default SharedSessionsList;
