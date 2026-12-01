import React from 'react';
import { TrainingType } from '@/types/exercise';
import { TRAINING_TYPE_CONFIG } from '@/config/trainingTypeConfig';

interface Props {
  onSelect: (trainingType: TrainingType) => void;
}

export const TrainingTypeSelector: React.FC<Props> = ({ onSelect }) => {
  const trainingTypes = Object.values(TrainingType);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {trainingTypes.map((type: string) => {
        const config = TRAINING_TYPE_CONFIG[type as TrainingType];
        return (
          <button
            key={type}
            onClick={() => onSelect(type as TrainingType)}
            className="p-4 bg-bg-tertiary border border-border rounded-lg hover:border-info-border hover:bg-bg-quaternary transition"
          >
            <div className="text-3xl mb-2">{config.icon}</div>
            <h3 className="text-text-primary font-semibold text-sm mb-1">{config.label}</h3>
            <p className="text-xs text-text-tertiary">{config.description}</p>
          </button>
        );
      })}
    </div>
  );
};
