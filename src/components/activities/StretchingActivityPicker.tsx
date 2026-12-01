import React, { useState } from 'react';
import localFlexibility from '@/data/exercises/flexibility.json';
import { enrich, collectFacets, applyFilters } from '@/utils/stretchingFilters';
import UniversalExercisePicker from './UniversalExercisePicker';
import { UniversalSetLogger } from '@/components/UniversalSetLogger';
import { StretchingExercise } from '@/types/activityTypes';
import { addExerciseLog } from '@/services/firebase/exerciseLogs';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { ExerciseSet } from '@/types/sets';
import { Exercise } from '@/types/exercise';
import { ActivityType } from '@/types/activityTypes';
import toast from 'react-hot-toast';
import { SessionType } from '@/types/sessionType';

interface StretchingActivityPickerProps {
	onClose: () => void;
	onBack: () => void;
	onActivityLogged: () => void;
	selectedDate?: Date;
	editingExercise?: any | null;
	isWarmupMode?: boolean;
	selectedSessionId?: string | null;
	selectedSessionType?: SessionType;
}

const StretchingActivityPicker: React.FC<StretchingActivityPickerProps> = ({
	onClose,
	onBack,
	onActivityLogged,
	selectedDate = new Date(),
	editingExercise = null,
	isWarmupMode = false,
	selectedSessionId,
	selectedSessionType = 'main'
}) => {
	const [selected, setSelected] = useState<StretchingExercise | null>(null);
	const [view, setView] = useState<'list' | 'logging'>('list');
	const user = useSelector((state: RootState) => state.auth.user);

	function handleSelect(ex: StretchingExercise) {
		setSelected(ex);
		setView('logging');
	}

	if (view === 'logging' && selected) {
		// Convert StretchingExercise to Exercise format for UniversalSetLogger
		const exercise: Exercise = {
			id: selected.id,
			name: selected.name,
			description: selected.description || '',
			activityType: ActivityType.STRETCHING,
			type: 'flexibility',
			category: selected.category || 'flexibility',
			equipment: ['bodyweight'],
			difficulty: 'beginner',
			defaultUnit: 'time',
			metrics: {
				trackReps: true,
				trackIntensity: true
			},
			prescription: editingExercise?.prescription,
			instructionMode: editingExercise?.instructionMode,
			instructions: editingExercise?.instructions
				? [editingExercise.instructions]
				: [selected.description || '']
		};

		return (
			<UniversalSetLogger
				exercise={exercise}
				onCancel={() => setView('list')}
				onSave={async (sets: ExerciseSet[]) => {
					try {
						console.log('💾 StretchingActivityPicker: Starting to save exercise sets:', {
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
							activityType: ActivityType.STRETCHING,
							isWarmup: isWarmupMode,
							sessionId: editingExercise?.sessionId || selectedSessionId || undefined,
							sessionType: editingExercise?.sessionType || selectedSessionType,
							prescription: exercise.prescription,
							instructionMode: exercise.instructionMode,
							instructions: Array.isArray(exercise.instructions)
								? exercise.instructions[0]
								: undefined
						};

						console.log('💾 StretchingActivityPicker: Calling addExerciseLog with:', exerciseLogData);

						const docId = await addExerciseLog(
							exerciseLogData,
							selectedDate || new Date()
						);

						console.log('✅ StretchingActivityPicker: Exercise saved successfully with ID:', docId);

						onActivityLogged();
						setView('list');
						toast.success(editingExercise ? 'Activity updated' : 'Activity saved');
					} catch (error) {
						console.error('❌ StretchingActivityPicker: Error saving exercise:', error);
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
		<div className="fixed inset-0 bg-overlay-scrim flex items-center justify-center p-4 z-50">
			<div className="bg-bg-secondary rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
				<div className="absolute top-4 left-4">
					<button
						onClick={onBack}
						className="px-3 py-1 rounded-md bg-bg-tertiary text-text-secondary hover:text-text-primary hover:bg-bg-tertiary hover:opacity-90 text-sm"
					>
						← Back
					</button>
				</div>
				<button
					onClick={onClose}
					className="absolute top-4 right-4 text-text-tertiary hover:text-text-primary"
				>
					✕
				</button>
				<UniversalExercisePicker
					data={localFlexibility as any[]}
					enrich={enrich as any}
					collectFacets={collectFacets as any}
					applyFilters={applyFilters as any}
					onSelect={handleSelect}
					title="Stretching & Flexibility"
					subtitle="Browse and filter mobility and flexibility exercises"
					activityType={ActivityType.STRETCHING}
				/>
			</div>
		</div>
	);
};

export default StretchingActivityPicker;
