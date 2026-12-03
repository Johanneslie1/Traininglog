import React, { useState } from 'react';
import { ActivityType } from '@/types/activityTypes';
import { Prescription } from '@/types/program';
import { formatPrescriptionBadge } from '@/utils/prescriptionUtils';
import {
  ExerciseHistoryData,
  formatResistanceHighlight,
} from '@/hooks/useExerciseHistory';

interface SetLoggerMetaStripProps {
  activityType: ActivityType;
  prescription?: Prescription;
  instructionMode?: 'structured' | 'freeform';
  instructionsText?: string | null;
  historyData: ExerciseHistoryData;
  onCopyLast?: () => void;
  className?: string;
}

const resolveLastLabel = (historyData: ExerciseHistoryData): string | null => {
  if (historyData.isLoading) return null;

  if (historyData.lastHighlight) {
    const text = formatResistanceHighlight({
      ...historyData.lastHighlight,
      rpe: undefined,
      difficulty: undefined,
    });
    return text || null;
  }

  const summary = historyData.lastPerformed?.summary?.trim();
  return summary || null;
};

const SetLoggerMetaStrip: React.FC<SetLoggerMetaStripProps> = ({
  activityType,
  prescription,
  instructionMode,
  instructionsText,
  historyData,
  onCopyLast,
  className,
}) => {
  const [showPlan, setShowPlan] = useState(false);

  const hasStructuredPlan =
    !!prescription && (instructionMode === 'structured' || !instructionMode);
  const planLine = hasStructuredPlan
    ? formatPrescriptionBadge(prescription, activityType)
    : '';
  const coachNote = instructionsText?.trim() || '';
  const hasPlanContent = Boolean(planLine || coachNote);
  const lastLabel = resolveLastLabel(historyData);
  const canCopyLast =
    Boolean(onCopyLast) &&
    !historyData.isLoading &&
    (historyData.lastWorkingSets.length > 0 || Boolean(historyData.lastPerformed));
  const showLast = Boolean(lastLabel) || historyData.isLoading;

  if (!hasPlanContent && !showLast) {
    return null;
  }

  return (
    <div className={`pb-2 mb-0.5 border-b border-border/60 ${className || ''}`}>
      <div className="flex items-center min-h-[1.5rem]">
        {hasPlanContent ? (
          <button
            type="button"
            onClick={() => setShowPlan((open) => !open)}
            className={`flex-1 text-left text-[11px] transition-colors ${
              showPlan
                ? 'text-accent-300'
                : 'text-text-tertiary hover:text-text-secondary'
            }`}
            aria-expanded={showPlan}
            aria-controls="set-logger-plan-section"
          >
            Plan
          </button>
        ) : (
          <span className="flex-1" />
        )}

        {hasPlanContent && showLast && (
          <span
            className="w-px h-3 bg-border shrink-0 mx-2"
            aria-hidden
          />
        )}

        {showLast ? (
          canCopyLast ? (
            <button
              type="button"
              onClick={onCopyLast}
              className="flex-1 text-right text-[11px] text-text-tertiary hover:text-text-secondary transition-colors truncate"
              title="Copy last values"
            >
              Last {lastLabel}
            </button>
          ) : (
            <span className="flex-1 text-right text-[11px] text-text-tertiary truncate">
              {lastLabel ? `Last ${lastLabel}` : 'Last …'}
            </span>
          )
        ) : (
          <span className="flex-1" />
        )}
      </div>

      {showPlan && hasPlanContent && (
        <div id="set-logger-plan-section" className="mt-1.5">
          {planLine && (
            <p className="text-xs text-text-secondary leading-snug">{planLine}</p>
          )}
          {coachNote && (
            <p
              className={`text-[11px] text-text-tertiary leading-snug line-clamp-2 ${
                planLine ? 'mt-1' : ''
              }`}
            >
              {coachNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default SetLoggerMetaStrip;
