import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuth } from 'firebase/auth';
import { usePrograms } from '@/context/ProgramsContext';
import CreateNewProgram from './CreateNewProgram';
import { Program } from '@/types/program';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { TrashIcon, PlusIcon, DuplicateIcon } from '@heroicons/react/outline';
import { Button, ConfirmDialog, EmptyState, ViewToggle } from '@/components/ui';
import { formatRelativeDate } from '@/utils/displayFormatters';
import {
  createHelesTrainingProgram,
  createSpeedStrengthBlock1Program,
  findHelesTrainingProgram,
  findSpeedStrengthBlock1Program,
} from '@/services/starterProgramService';
import { useWorkspace } from '@/features/coach-shell/useWorkspace';
import { uniqueProgramsByName } from '@/utils/programListUtils';

type ProgramViewMode = 'compact' | 'detailed';

const ProgramListContent: React.FC<{
  onSelect?: (id: string) => void;
  onCreated?: (id: string) => void;
}> = ({ onSelect, onCreated }) => {
  const navigate = useNavigate();
  const workspace = useWorkspace();
  const athleteMode = workspace === 'athlete';
  const { programs, addProgram: create, refresh, deleteProgram, duplicateProgram } = usePrograms();
  const [showCreateNew, setShowCreateNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingProgramId, setDeletingProgramId] = useState<string | null>(null);
  const [duplicatingProgramId, setDuplicatingProgramId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [viewMode, setViewMode] = useState<ProgramViewMode>('compact');
  const [creatingStarter, setCreatingStarter] = useState<'speed' | 'heles' | null>(null);

  const visiblePrograms = useMemo(
    () => (athleteMode ? uniqueProgramsByName(programs) : programs),
    [athleteMode, programs]
  );
  const existingSpeedStrengthProgram = findSpeedStrengthBlock1Program(programs);
  const existingHelesProgram = findHelesTrainingProgram(programs);

  // No need for useEffect to refresh - ProgramsContext handles this automatically

  const openProgram = (programId: string, created = false) => {
    if (created && onCreated) {
      onCreated(programId);
      return;
    }
    if (onSelect) {
      onSelect(programId);
      return;
    }
    navigate(`/programs/${programId}`);
  };

  const getProgramSummary = (program: Program) => {
    const sessions = program.sessions || [];
    const exerciseCount = sessions.reduce((total, session) => total + (session.exercises?.length || 0), 0);

    return {
      sessionCount: sessions.length,
      exerciseCount,
    };
  };

  const handleCreateNewSave = async (program: Omit<Program, 'id' | 'userId'>) => {
    try {
      console.log('[ProgramList] Creating new program:', program);
      const programId = await create(program);
      setShowCreateNew(false);
      openProgram(programId, true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create program';
      console.error('Error creating program:', err);
      setError(errorMessage);
    }
  };

  const handleCreateStarterProgram = async (
    kind: 'speed' | 'heles',
    existing: Program | undefined,
    createProgram: (userId: string) => Promise<string>
  ) => {
    if (existing) {
      openProgram(existing.id);
      return;
    }

    const user = getAuth().currentUser;
    if (!user) {
      setError('You must be logged in to create a program');
      return;
    }

    setCreatingStarter(kind);
    setError(null);

    try {
      const programId = await createProgram(user.uid);
      await refresh();
      openProgram(programId, true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create program';
      console.error('[ProgramList] Error creating starter program:', err);
      setError(errorMessage);
    } finally {
      setCreatingStarter(null);
    }
  };

  const handleDeleteProgram = async (programId: string, programName: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent card click navigation
    setPendingDelete({ id: programId, name: programName });
  };

  const confirmDeleteProgram = async () => {
    if (!pendingDelete) {
      return;
    }

    setDeletingProgramId(pendingDelete.id);
    setError(null);

    try {
      console.log('[ProgramList] Deleting program:', pendingDelete.id);
      await deleteProgram(pendingDelete.id);
      console.log('[ProgramList] Program deleted successfully');
      setPendingDelete(null);
      await refresh();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete program';
      console.error('[ProgramList] Error deleting program:', err);
      setError(errorMessage);
    } finally {
      setDeletingProgramId(null);
    }
  };

  const handleDuplicateProgram = async (programId: string, _programName: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent card click navigation
    
    setDuplicatingProgramId(programId);
    setError(null);
    
    try {
      console.log('[ProgramList] Duplicating program:', programId);
      const duplicatedProgram = await duplicateProgram(programId);
      console.log('[ProgramList] Program duplicated successfully:', duplicatedProgram.id);
      openProgram(duplicatedProgram.id, true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to duplicate program';
      console.error('[ProgramList] Error duplicating program:', err);
      setError(errorMessage);
    } finally {
      setDuplicatingProgramId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Programs</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visiblePrograms.length > 0 && (
            <ViewToggle<ProgramViewMode>
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'detailed', label: 'Detailed' },
              ]}
            />
          )}
          {!onSelect && (
            <Button variant="secondary" onClick={() => navigate('/teams?tab=programs')}>
              Assigned
            </Button>
          )}
          {!athleteMode && !existingHelesProgram && (
            <Button
              variant="secondary"
              onClick={() => {
                void handleCreateStarterProgram('heles', existingHelesProgram, createHelesTrainingProgram);
              }}
              disabled={creatingStarter !== null}
            >
              {creatingStarter === 'heles' ? 'Adding program…' : "Add Hele's Training Program"}
            </Button>
          )}
          {!athleteMode && !existingSpeedStrengthProgram && (
            <Button
              variant="secondary"
              onClick={() => {
                void handleCreateStarterProgram('speed', existingSpeedStrengthProgram, createSpeedStrengthBlock1Program);
              }}
              disabled={creatingStarter !== null}
            >
              {creatingStarter === 'speed' ? 'Adding block…' : 'Add Speed + Strength Block 1'}
            </Button>
          )}
          {!athleteMode && (
            <Button
              leftIcon={<PlusIcon className="h-4 w-4" />}
              onClick={() => setShowCreateNew(true)}
            >
              Create Program
            </Button>
          )}
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-error-border bg-error-bg p-4 text-error-text">
          {error}
        </div>
      )}

      {visiblePrograms.length === 0 ? (
        <div className="rounded-2xl border border-border bg-bg-secondary">
          <EmptyState
            illustration="workout"
            title="No programs yet"
            primaryAction={athleteMode ? {
              label: 'View assigned programs',
              onClick: () => navigate('/teams?tab=programs')
            } : {
              label: 'Create Program',
              onClick: () => setShowCreateNew(true)
            }}
            secondaryAction={athleteMode ? undefined : {
              label: creatingStarter === 'heles' ? 'Adding program…' : "Add Hele's Training Program",
              onClick: () => {
                void handleCreateStarterProgram('heles', existingHelesProgram, createHelesTrainingProgram);
              }
            }}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-bg-secondary">
          {visiblePrograms.map((program: Program, index) => {
            const summary = getProgramSummary(program);

            return (
              <div
                key={program.id}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openProgram(program.id);
                  }
                }}
                className={`group flex cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-bg-tertiary/60 active:bg-active-overlay focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${
                  index > 0 ? 'border-t border-border' : ''
                }`}
                onClick={() => openProgram(program.id)}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[15px] font-semibold text-text-primary">{program.name}</h3>

                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary">
                    <span>{summary.sessionCount} sessions</span>
                    <span aria-hidden="true">·</span>
                    <span>{summary.exerciseCount} exercises</span>
                    {viewMode === 'detailed' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Updated {formatRelativeDate(program.updatedAt || program.createdAt)}</span>
                      </>
                    )}
                    {program.tags?.slice(0, viewMode === 'detailed' ? 3 : 1).map(tag => (
                      <span key={tag} className="rounded-md bg-bg-tertiary px-1.5 py-0.5 text-xs text-text-tertiary">
                        {tag}
                      </span>
                    ))}
                  </div>

                  {program.description && viewMode === 'detailed' && (
                    <p className="mt-1 line-clamp-2 text-sm text-text-secondary">
                      {program.description}
                    </p>
                  )}
                </div>

                {!athleteMode ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={(e) => handleDuplicateProgram(program.id, program.name, e)}
                      disabled={duplicatingProgramId === program.id}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-tertiary transition-colors hover:bg-bg-tertiary hover:text-accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                      title="Duplicate program"
                      aria-label={`Duplicate program ${program.name}`}
                    >
                      {duplicatingProgramId === program.id ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <DuplicateIcon className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={(e) => handleDeleteProgram(program.id, program.name, e)}
                      disabled={deletingProgramId === program.id}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-tertiary transition-colors hover:bg-error-bg hover:text-error-text disabled:cursor-not-allowed disabled:opacity-50"
                      title="Delete program"
                      aria-label={`Delete program ${program.name}`}
                    >
                      {deletingProgramId === program.id ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <TrashIcon className="h-4 w-4" />
                      )}
                    </button>
                    <span className="px-1 text-text-tertiary" aria-hidden>
                      ···
                    </span>
                  </div>
                ) : (
                  <span className="shrink-0 text-sm font-medium text-accent-primary">Open</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      
      {showCreateNew && (
        <CreateNewProgram
          onClose={() => setShowCreateNew(false)}
          onSave={handleCreateNewSave}
        />
      )}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Delete program?"
        description={`This will permanently delete "${pendingDelete?.name ?? 'this program'}". This action cannot be undone.`}
        confirmLabel="Delete program"
        isConfirming={deletingProgramId === pendingDelete?.id}
        onCancel={() => {
          if (!deletingProgramId) {
            setPendingDelete(null);
          }
        }}
        onConfirm={() => {
          void confirmDeleteProgram();
        }}
      />
    </div>
  );
};

const ProgramList: React.FC<{
  onSelect?: (id: string) => void;
  onCreated?: (id: string) => void;
}> = (props) => {
  return (
    <ErrorBoundary fallback={<div className="text-text-primary p-4">Error loading programs. Please try again.</div>}>
      <ProgramListContent {...props} />
    </ErrorBoundary>
  );
};

export default ProgramList;

