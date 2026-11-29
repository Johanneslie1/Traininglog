import React, { useState } from 'react';
import enduranceData from '@/data/exercises/endurance.json';
import { enrich, collectFacets, applyFilters, enduranceSportLabel } from '@/utils/enduranceFilters';
import { isEnduranceIntervalSession } from '@/utils/enduranceLogging';
import UniversalExercisePicker from './UniversalExercisePicker';
import { UniversalSetLogger } from '@/components/UniversalSetLogger';
import { EnduranceExercise } from '@/types/activityTypes';
import { addExerciseLog } from '@/services/firebase/exerciseLogs';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { ExerciseSet } from '@/types/sets';
import { Exercise } from '@/types/exercise';
import { ActivityType } from '@/types/activityTypes';
import toast from 'react-hot-toast';
import { SessionType } from '@/types/sessionType';

const textList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
};

const difficultyOf = (value: unknown): Exercise['difficulty'] =>
  value === 'beginner' || value === 'intermediate' || value === 'advanced' ? value : 'intermediate';

interface EnduranceActivityPickerProps {
  onClose: () => void;
  onBack: () => void;
  onActivityLogged: () => void;
  selectedDate?: Date;
  editingExercise?: any | null;
  isWarmupMode?: boolean;
  selectedSessionId?: string | null;
  selectedSessionType?: SessionType;
}

const EnduranceActivityPicker: React.FC<EnduranceActivityPickerProps> = ({ onClose, onBack, onActivityLogged, selectedDate = new Date(), editingExercise = null, isWarmupMode = false, selectedSessionId, selectedSessionType = 'main' }) => {
  const [selected, setSelected] = useState<EnduranceExercise | null>(null);
  const [view, setView] = useState<'list' | 'logging'>('list');
  const user = useSelector((state: RootState) => state.auth.user);

  function handleSelect(ex: EnduranceExercise) {
    setSelected(ex);
    setView('logging');
  }

  if (view === 'logging' && selected) {
    const catalog = selected as EnduranceExercise & {
      instructions?: unknown;
      tips?: unknown;
      difficulty?: unknown;
      metrics?: Exercise['metrics'];
      defaultUnit?: Exercise['defaultUnit'];
      intensityLevels?: string[];
    };
    const catalogInstructions = textList(catalog.instructions);
    const catalogTips = textList(catalog.tips).map((tip) => `Tip: ${tip}`);
    const coachNote = textList(editingExercise?.instructions);
    const instructionSteps = coachNote.length > 0
      ? [...coachNote, ...catalogInstructions, ...catalogTips]
      : [...catalogInstructions, ...catalogTips];
    const metrics = catalog.metrics || {};
    const difficulty = difficultyOf(catalog.difficulty);

    const exercise: Exercise = {
      id: selected.id,
      name: selected.name,
      description: selected.description || '',
      activityType: ActivityType.ENDURANCE,
      type: 'endurance',
      category: selected.category || 'cardio',
      equipment: Array.isArray(selected.equipment) ? selected.equipment : [selected.equipment || 'bodyweight'],
      difficulty,
      environment: selected.environment,
      defaultUnit: catalog.defaultUnit || 'time',
      interval: isEnduranceIntervalSession(selected),
      intensityLevels: catalog.intensityLevels,
      metrics: {
        trackTime: metrics.trackTime !== false,
        trackDuration: metrics.trackDuration !== false,
        trackDistance: metrics.trackDistance !== false,
        trackRPE: metrics.trackRPE !== false,
        trackHeartRate: metrics.trackHeartRate !== false,
        trackCalories: metrics.trackCalories !== false,
        trackPace: metrics.trackPace !== false && metrics.trackDistance !== false,
        trackElevation: metrics.trackElevation === true,
        trackPower: metrics.trackPower === true,
        trackCadence: metrics.trackCadence === true,
        trackIncline: metrics.trackIncline === true,
        trackFloors: metrics.trackFloors === true,
        trackIntensity: metrics.trackIntensity === true,
        trackHrZones: metrics.trackHrZones !== false,
        trackRest: metrics.trackRest === true,
      },
      prescription: editingExercise?.prescription,
      instructionMode: editingExercise?.instructionMode,
      instructions: instructionSteps.length > 0
        ? instructionSteps
        : (selected.description ? [selected.description] : [])
    };

    return (
      <UniversalSetLogger
        exercise={exercise}
        onCancel={() => setView('list')}
        onSave={async (sets: ExerciseSet[]) => {
          try {
            console.log('💾 EnduranceActivityPicker: Starting to save exercise sets:', {
              exercise,
              sets,
              user: user?.id,
              selectedDate
            });

            if (!user?.id) throw new Error('User not authenticated');

            const exerciseLogData = {
              exerciseName: selected.name,
              userId: user.id,
              sets: sets,
              activityType: ActivityType.ENDURANCE,
              isWarmup: isWarmupMode,
              sessionId: editingExercise?.sessionId || selectedSessionId || undefined,
              sessionType: editingExercise?.sessionType || selectedSessionType,
              prescription: exercise.prescription,
              instructionMode: exercise.instructionMode,
              instructions: typeof editingExercise?.instructions === 'string'
                ? editingExercise.instructions
                : undefined
            };

            console.log('💾 EnduranceActivityPicker: Calling addExerciseLog with:', exerciseLogData);

            const docId = await addExerciseLog(
              exerciseLogData,
              selectedDate || new Date()
            );

            console.log('✅ EnduranceActivityPicker: Exercise saved successfully with ID:', docId);

            onActivityLogged();
            setView('list');
            toast.success(editingExercise ? 'Activity updated' : 'Activity saved');
          } catch (error) {
            console.error('❌ EnduranceActivityPicker: Error saving exercise:', error);
            const message = error instanceof Error ? error.message : 'Failed to save activity';
            toast.error(message);
            throw error instanceof Error ? error : new Error(message);
          }
        }}
        initialSets={editingExercise?.sets || []}
        isEditing={!!editingExercise}
        prescription={exercise.prescription}
        instructionMode={exercise.instructionMode}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-bg-primary/90 flex items-center justify-center p-4 z-50">
      <div className="bg-bg-secondary rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="absolute top-4 left-4">
          <button onClick={onBack} className="px-3 py-1 rounded-md bg-bg-tertiary text-text-secondary hover:text-text-primary hover:bg-bg-quaternary text-sm">← Back</button>
        </div>
        <button onClick={onClose} className="absolute top-4 right-4 text-text-tertiary hover:text-text-primary">✕</button>
        <UniversalExercisePicker
          data={enduranceData as unknown as EnduranceExercise[]}
          enrich={enrich as any}
          collectFacets={collectFacets as any}
          applyFilters={applyFilters as any}
          onSelect={handleSelect}
          title="Endurance Training"
          subtitle="Browse by sport, then log the fields that exercise uses"
          activityType={ActivityType.ENDURANCE}
          renderCard={(exercise) => (
            <>
              <span className="h-5 w-0.5 shrink-0 rounded-full bg-accent-primary/70" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-medium text-text-primary">{exercise.name}</h3>
                <p className="mt-0.5 truncate text-xs text-text-tertiary">
                  {enduranceSportLabel(exercise.category)}
                  {exercise.difficulty ? ` · ${exercise.difficulty}` : ''}
                  {isEnduranceIntervalSession(exercise) ? ' · intervals' : ''}
                </p>
              </div>
            </>
          )}
        />
      </div>
    </div>
  );
};

export default EnduranceActivityPicker;
