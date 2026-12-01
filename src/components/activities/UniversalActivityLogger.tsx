import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { TrainingTemplate, TemplateField, UniversalExerciseSet } from '@/types/trainingTemplates';
import { addExerciseLog } from '@/services/firebase/exerciseLogs';
import { UnifiedExerciseData } from '@/utils/unifiedExerciseUtils';
import { ExerciseSet } from '@/types/sets';
import toast from 'react-hot-toast';

interface UniversalActivityLoggerProps {
  template: TrainingTemplate;
  activityName: string;
  onClose: () => void;
  onBack: () => void;
  onActivityLogged: () => void;
  selectedDate?: Date;
  editingExercise?: UnifiedExerciseData | null; // Add editing exercise prop
}

const UniversalActivityLogger: React.FC<UniversalActivityLoggerProps> = ({
  template,
  activityName,
  onClose,
  onBack,
  onActivityLogged,
  selectedDate = new Date(),
  editingExercise = null
}) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [sessions, setSessions] = useState<UniversalExerciseSet[]>([]);
  const [currentSession, setCurrentSession] = useState<UniversalExerciseSet>({});
  const [loading, setLoading] = useState(false);
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const isNonResistanceTemplate = template.type !== 'strength';

  const primaryFieldIds = React.useMemo(() => {
    switch (template.type) {
      case 'endurance':
        return ['duration', 'distance', 'rpe'];
      case 'teamSports':
        return ['duration', 'distance', 'intensity'];
      case 'flexibility':
        return ['reps', 'holdTime', 'intensity', 'stretchType'];
      case 'speedAgility':
        return ['reps', 'distance', 'restTime', 'rpe'];
      case 'other':
        return ['duration', 'intensity'];
      default:
        return template.fields.map((field) => field.fieldId);
    }
  }, [template.type, template.fields]);

  const isFullWidthField = (field: TemplateField) =>
    field.type === 'string' || field.type === 'boolean' || field.type === 'intensity' || field.fieldId === 'notes';

  // Initialize current session with default values and editing data
  React.useEffect(() => {
    if (editingExercise && editingExercise.sets && editingExercise.sets.length > 0) {
      // If editing, populate with existing data
      console.log('🎯 UniversalActivityLogger: Editing exercise data:', editingExercise);
      
      const existingSessions = editingExercise.sets.map((set: any, index: number) => {
        const session = {
          ...set,
          setNumber: set.setNumber || index + 1
        };
        
        // For endurance activities, handle field name mapping
        if (template.type === 'endurance') {
          // Map the field names to match the template
          session.averageHR = session.averageHeartRate || session.averageHR;
          session.maxHR = session.maxHeartRate || session.maxHR;
        }
        
        console.log('🎯 Mapped session for editing:', session);
        return session;
      });
      
      setSessions(existingSessions);
      console.log('🎯 Set existing sessions for editing:', existingSessions);
    }
    
    // Initialize current session with default values based on template
    const initialSession: UniversalExerciseSet = {};
    template.fields.forEach(field => {
      switch (field.type) {
        case 'number':
        case 'duration':
        case 'distance':
        case 'intensity':
        case 'heartRate':
        case 'rpe':
          initialSession[field.fieldId] = field.min || 0;
          break;
        case 'boolean':
          initialSession[field.fieldId] = false;
          break;
        case 'select':
          initialSession[field.fieldId] = field.options?.[0] || '';
          break;
        default:
          initialSession[field.fieldId] = '';
      }
    });
    setCurrentSession(initialSession);
    setShowAdvancedFields(false);
  }, [template, editingExercise]);

  const handleAddSession = () => {
    if (Object.keys(currentSession).length === 0) return;
    setSessions(prev => [...prev, { ...currentSession, setNumber: prev.length + 1 }]);
    
    // Reset current session
    const resetSession: UniversalExerciseSet = {};
    template.fields.forEach(field => {
      switch (field.type) {
        case 'number':
        case 'duration':
        case 'distance':
        case 'intensity':
        case 'heartRate':
        case 'rpe':
          resetSession[field.fieldId] = field.min || 0;
          break;
        case 'boolean':
          resetSession[field.fieldId] = false;
          break;
        case 'select':
          resetSession[field.fieldId] = field.options?.[0] || '';
          break;
        default:
          resetSession[field.fieldId] = '';
      }
    });
    setCurrentSession(resetSession);
  };

  const handleRemoveSession = (index: number) => {
    setSessions(prev => prev.filter((_, i) => i !== index).map((session, i) => ({
      ...session,
      setNumber: i + 1
    })));
  };

  const handleSaveActivity = async () => {
    if (!user?.id) {
      toast.error('User not authenticated');
      return;
    }

    if (sessions.length === 0) {
      toast.error('Add at least one set before saving');
      return;
    }

    setLoading(true);
    try {      
      console.log('🎯 UniversalActivityLogger: Saving activity', {
        activityType: template.type,
        activityName,
        sessions,
        sessionCount: sessions.length
      });

      // Convert sessions to ExerciseSet format
      const sets: ExerciseSet[] = sessions.map((session) => {
        const exerciseSet: ExerciseSet = {
          weight: 0, // Non-resistance exercises don't use weight
          reps: 1, // Use 1 rep to represent one session/set
          difficulty: session.difficulty || 'easy' as any,
          notes: session.notes
        };

        // Add type-specific fields
        if (template.type === 'endurance') {
          exerciseSet.duration = session.duration;
          exerciseSet.distance = session.distance;
          exerciseSet.averageHeartRate = session.averageHR || session.averageHeartRate;
          exerciseSet.maxHeartRate = session.maxHR || session.maxHeartRate;
          exerciseSet.calories = session.calories;
          exerciseSet.elevation = session.elevation;
          exerciseSet.rpe = session.rpe;
          exerciseSet.hrZone1 = session.hrZone1;
          exerciseSet.hrZone2 = session.hrZone2;
          exerciseSet.hrZone3 = session.hrZone3;        } else if (template.type === 'teamSports') {
          exerciseSet.duration = session.duration;
          exerciseSet.distance = session.distance;
          exerciseSet.calories = session.calories;
          exerciseSet.intensity = session.intensity;
          exerciseSet.performance = session.performance;
        } else if (template.type === 'flexibility') {
          exerciseSet.reps = session.reps || 1;
          exerciseSet.holdTime = session.holdTime;
          exerciseSet.intensity = session.intensity;
          exerciseSet.flexibility = session.flexibility;
          exerciseSet.stretchType = session.stretchType;
          exerciseSet.bodyPart = session.bodyPart;
        } else if (template.type === 'speedAgility') {
          exerciseSet.reps = session.reps || 1;
          exerciseSet.distance = session.distance;
          exerciseSet.height = session.height;
          exerciseSet.restTime = session.restTime;
          exerciseSet.rpe = session.rpe;
        } else if (template.type === 'other') {
          exerciseSet.duration = session.duration;
          exerciseSet.distance = session.distance;
          exerciseSet.calories = session.calories;
          exerciseSet.rpe = session.rpe;
        }

        return exerciseSet;
      });

      console.log('💾 UniversalActivityLogger: Converted sessions to sets:', sets);

      const exerciseLogData = {
        exerciseName: activityName,
        userId: user.id,
        sets: sets,
      };

      console.log('💾 UniversalActivityLogger: Calling addExerciseLog with:', exerciseLogData);

      const docId = await addExerciseLog(
        exerciseLogData,
        selectedDate
      );

      console.log('✅ UniversalActivityLogger: Activity saved successfully with ID:', docId);

      onActivityLogged();
      toast.success(editingExercise ? 'Activity updated' : 'Activity saved');
    } catch (error) {
      console.error('❌ UniversalActivityLogger: Error saving activity:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save activity');
    } finally {
      setLoading(false);
    }
  };

  const renderField = (field: TemplateField) => {
    const value = currentSession[field.fieldId] || '';

    switch (field.type) {      case 'duration':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => {
                const inputValue = e.target.value;
                // Allow empty string or valid numeric input
                if (inputValue === '' || inputValue === '-' || inputValue === '.') {
                  setCurrentSession(prev => ({ 
                    ...prev, 
                    [field.fieldId]: inputValue
                  }));
                } else {
                  const numValue = Number(inputValue);
                  if (!isNaN(numValue)) {
                    setCurrentSession(prev => ({ 
                      ...prev, 
                      [field.fieldId]: numValue
                    }));
                  }
                }
              }}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent-primary"
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder}
              required={field.required}
            />
            {field.unit && <span className="text-sm text-text-tertiary mt-1 block">{field.unit}</span>}          </div>
        );

      case 'distance':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => {
                const inputValue = e.target.value;
                // Allow empty string or valid numeric input
                if (inputValue === '' || inputValue === '-' || inputValue === '.') {
                  setCurrentSession(prev => ({ 
                    ...prev, 
                    [field.fieldId]: inputValue
                  }));
                } else {
                  const numValue = Number(inputValue);
                  if (!isNaN(numValue)) {
                    setCurrentSession(prev => ({ 
                      ...prev, 
                      [field.fieldId]: numValue
                    }));
                  }
                }
              }}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent-primary"
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder}
              required={field.required}
            />
            {field.unit && <span className="text-sm text-text-tertiary mt-1 block">{field.unit}</span>}
          </div>
        );

      case 'number':
      case 'heartRate':
      case 'rpe':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => {
                const inputValue = e.target.value;
                // Allow empty string or valid numeric input
                if (inputValue === '' || inputValue === '-' || inputValue === '.') {
                  setCurrentSession(prev => ({ 
                    ...prev, 
                    [field.fieldId]: inputValue
                  }));
                } else {
                  const numValue = Number(inputValue);
                  if (!isNaN(numValue)) {
                    setCurrentSession(prev => ({ 
                      ...prev, 
                      [field.fieldId]: numValue
                    }));
                  }
                }
              }}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent-primary"
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder}
              required={field.required}
            />
            {field.unit && <span className="text-sm text-text-tertiary mt-1 block">{field.unit}</span>}
          </div>
        );

      case 'intensity':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <input
              type="range"
              min={field.min || 1}
              max={field.max || 10}
              step={field.step || 0.5}
              value={value}
              onChange={(e) => setCurrentSession(prev => ({ 
                ...prev, 
                [field.fieldId]: Number(e.target.value) 
              }))}
              className="w-full"
            />
            <div className="text-center text-text-primary mt-1">{value}/{field.max || 10}</div>
          </div>
        );

      case 'select':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <select
              value={value}
              onChange={(e) => setCurrentSession(prev => ({ 
                ...prev, 
                [field.fieldId]: e.target.value 
              }))}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent-primary"
              required={field.required}
            >
              {field.options?.map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
        );

      case 'string':
        return (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
            <textarea
              value={value}
              onChange={(e) => setCurrentSession(prev => ({ 
                ...prev, 
                [field.fieldId]: e.target.value 
              }))}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent-primary min-h-[100px]"
              placeholder={field.placeholder}
              required={field.required}
            />
          </div>
        );

      case 'boolean':
        return (
          <div className="flex items-center">
            <input
              type="checkbox"
              checked={value}
              onChange={(e) => setCurrentSession(prev => ({ 
                ...prev, 
                [field.fieldId]: e.target.checked 
              }))}
              className="mr-2"
            />
            <label className="text-sm font-medium text-text-secondary">
              {field.label} {field.required && <span className="text-error-text">*</span>}
            </label>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-bg-primary/90 flex items-center justify-center p-4 z-50">
      <div className="bg-bg-secondary rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-text-primary">{activityName}</h2>
              <p className="text-text-tertiary">{template.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onBack}
                className="px-4 py-2 bg-bg-tertiary hover:bg-bg-tertiary hover:opacity-90 text-text-primary rounded-lg transition-colors"
              >
                Change Activity
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-hover-overlay rounded-lg transition-colors"
              >
                <span className="text-text-primary text-xl">×</span>
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Log Session #{sessions.length + 1}</h3>

            <div className="space-y-3">
              <div className={isNonResistanceTemplate ? 'grid grid-cols-2 gap-2 sm:gap-3' : 'space-y-4'}>
                {template.fields
                  .filter((field) => primaryFieldIds.includes(field.fieldId))
                  .map((field) => (
                    <div key={field.fieldId} className={isNonResistanceTemplate && isFullWidthField(field) ? 'col-span-2' : ''}>
                      {renderField(field)}
                    </div>
                  ))}
              </div>

              {isNonResistanceTemplate && template.fields.some((field) => !primaryFieldIds.includes(field.fieldId)) && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFields((current) => !current)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-border bg-bg-tertiary/60 text-sm text-text-secondary hover:text-text-primary transition-colors"
                  >
                    {showAdvancedFields ? 'Hide extra metrics' : 'Show extra metrics'}
                  </button>

                  {showAdvancedFields && (
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
                      {template.fields
                        .filter((field) => !primaryFieldIds.includes(field.fieldId))
                        .map((field) => (
                          <div key={field.fieldId} className={isFullWidthField(field) ? 'col-span-2' : ''}>
                            {renderField(field)}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {!isNonResistanceTemplate &&
                template.fields
                  .filter((field) => !primaryFieldIds.includes(field.fieldId))
                  .map((field) => (
                    <div key={field.fieldId}>
                      {renderField(field)}
                    </div>
                  ))}
            </div>

            <button
              onClick={handleAddSession}
              disabled={!currentSession.duration || (template.fields.some(f => f.required && !currentSession[f.fieldId]))}
              className="w-full mt-6 py-3 bg-accent-primary hover:bg-accent-hover disabled:bg-bg-tertiary disabled:cursor-not-allowed text-text-on-accent rounded-lg font-medium transition-colors"
            >
              Add Session
            </button>
          </div>

          {/* Sessions List */}
          {sessions.length > 0 && (
            <div className="mb-6">
              <h4 className="text-md font-medium text-text-primary mb-3">Logged Sessions ({sessions.length})</h4>
              <div className="space-y-2">
                {sessions.map((session, index) => (
                  <div key={index} className="p-3 bg-bg-tertiary rounded-lg flex justify-between items-center">
                    <div className="text-text-primary">
                      <span className="font-medium">Session {session.setNumber}: </span>
                      {session.duration}min
                      {session.distance && ` • ${session.distance}m`}
                      {session.calories && ` • ${session.calories} kcal`}
                      {session.heartRate && ` • ${session.heartRate} bpm`}
                      {session.intensity && ` • Intensity: ${session.intensity}/10`}
                    </div>
                    <button
                      onClick={() => handleRemoveSession(index)}
                      className="text-error-text hover:text-error-text p-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border flex gap-3">
          <button
            onClick={onBack}
            className="flex-1 py-3 bg-bg-tertiary hover:bg-bg-tertiary hover:opacity-90 text-text-primary rounded-lg font-medium transition-colors"
          >
            Back to Activities
          </button>
          <button
            onClick={handleSaveActivity}
            disabled={loading || sessions.length === 0}
            className="flex-1 py-3 bg-success hover:opacity-90 disabled:bg-bg-tertiary disabled:cursor-not-allowed text-on-solid rounded-lg font-medium transition-colors"
          >
            {loading ? 'Saving...' : `Save Activity (${sessions.length} sessions)`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UniversalActivityLogger;
