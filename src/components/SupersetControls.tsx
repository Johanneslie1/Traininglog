import React from 'react';
import { useSupersets } from '../context/SupersetContext';
import { buildSupersetDisplayTitle, buildSupersetLabels } from '@/utils/supersetUtils';

interface SupersetControlsProps {
  className?: string;
}

const SupersetControls: React.FC<SupersetControlsProps> = ({ className = '' }) => {
  const { 
    state, 
    startCreating, 
    cancelCreating, 
    createSuperset, 
    breakSuperset 
  } = useSupersets();

  const labelsByExerciseId = React.useMemo(() => {
    const flattenedExerciseOrder = state.supersets.flatMap((superset) => superset.exerciseIds);
    return buildSupersetLabels(state.supersets, flattenedExerciseOrder);
  }, [state.supersets]);

  const handleCreateSuperset = () => {
    if (state.selectedExercises.length < 2) {
      alert('Please select at least 2 exercises to create a superset');
      return;
    }

    createSuperset();
  };

  if (!state.isCreating && state.supersets.length === 0) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <button
          onClick={startCreating}
          className="flex items-center gap-2 px-4 py-2 bg-accent-primary text-text-on-accent rounded-lg hover:bg-accent-secondary transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.1a3 3 0 004.24-4.24l-1.1-1.102z" />
          </svg>
          Create Superset
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Superset Creation Controls */}
      {state.isCreating && (
        <div className="bg-bg-secondary border border-accent-primary rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-medium text-text-primary">Create Superset</h3>
            <span className="text-sm text-text-tertiary">
              {state.selectedExercises.length} exercise{state.selectedExercises.length !== 1 ? 's' : ''} selected
            </span>
          </div>
          
          <p className="text-sm text-text-tertiary mb-4">
            Select 2 or more exercises to group them as a superset. 
            You'll perform them back-to-back with minimal rest.
          </p>

          <div className="flex gap-2">
            <button
              onClick={handleCreateSuperset}
              disabled={state.selectedExercises.length < 2}
              className="flex items-center gap-2 px-4 py-2 bg-accent-primary text-text-on-accent rounded-lg hover:bg-accent-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create
            </button>
            <button
              onClick={cancelCreating}
              className="px-4 py-2 bg-bg-quaternary text-text-primary rounded-lg hover:bg-bg-tertiary transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Existing Supersets */}
      {state.supersets.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-medium text-text-primary">Active Supersets</h3>
          {state.supersets.map((superset) => (
            <div key={superset.id} className="bg-bg-secondary border border-[var(--color-superset)] rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-superset rounded-full"></div>
                  <span className="text-text-primary font-medium">{buildSupersetDisplayTitle(superset, labelsByExerciseId)}</span>
                </div>
                <button
                  onClick={() => breakSuperset(superset.id)}
                  className="text-error-text hover:text-error-text transition-colors"
                  title="Break superset"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="text-sm text-text-tertiary">
                {superset.exerciseIds.length} exercises grouped
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add more supersets button */}
      {!state.isCreating && state.supersets.length > 0 && (
        <button
          onClick={startCreating}
          className="flex items-center gap-2 px-4 py-2 bg-accent-primary text-text-on-accent rounded-lg hover:bg-accent-secondary transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Another Superset
        </button>
      )}
    </div>
  );
};

export default SupersetControls;
