import { describe, it, expect, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { UniversalSetLogger } from '@/components/UniversalSetLogger';
import { ActivityType } from '@/types/activityTypes';
import { SettingsProvider } from '@/context/SettingsContext';
import { DifficultyCategory } from '@/types/difficulty';
import type { Exercise } from '@/types/exercise';

jest.mock('react-redux', () => ({
  useSelector: (selector: any) => selector({ auth: { user: { id: 'user-1' } } }),
}));

jest.mock('@/hooks/useExerciseHistory', () => ({
  useExerciseHistory: () => ({
    history: [],
    lastWorkingSets: [],
    lastHighlight: {
      weight: 70,
      reps: 8,
      timestamp: new Date('2026-03-01T10:00:00'),
    },
    lastPerformed: {
      id: 'log-1',
      exerciseName: 'Bench Press',
      sets: [{ weight: 70, reps: 8 }],
      timestamp: new Date('2026-03-01T10:00:00'),
      summary: '70kg × 8',
      activityType: 'resistance',
    },
    isLoading: false,
    error: null,
    copyLastValues: () => [{ weight: 70, reps: 8, difficulty: 'NORMAL' }],
    trend: 'none',
  }),
  formatResistanceHighlight: ({ weight, reps }: { weight: number; reps: number }) =>
    `${weight}kg × ${reps}`,
}));

jest.mock('@/services/exercisePrescriptionAssistantService', () => ({
  generateExercisePrescriptionAssistant: jest.fn(),
}));

const createExercise = (): Exercise => ({
  id: 'exercise-1',
  name: 'Bench Press',
  description: 'Bench press',
  activityType: ActivityType.RESISTANCE,
  type: 'strength',
  category: 'general',
  instructions: [],
  metrics: {
    trackWeight: true,
    trackReps: true,
    trackRPE: true,
  },
  prescription: {
    sets: 3,
    reps: 8,
    weight: {
      type: 'absolute',
      value: 70,
    },
  },
  instructionMode: 'structured',
});

describe('UniversalSetLogger meta strip', () => {
  it('keeps plan collapsed by default and reveals a compact guideline on Show', () => {
    render(
      <SettingsProvider>
        <UniversalSetLogger
          exercise={createExercise()}
          initialSets={[
            {
              weight: 0,
              reps: 8,
              difficulty: DifficultyCategory.NORMAL,
            },
          ]}
          onCancel={jest.fn()}
          onSave={jest.fn()}
        />
      </SettingsProvider>
    );

    const planButton = screen.getByRole('button', { name: 'Plan' });
    expect(planButton).toBeTruthy();
    expect(screen.getByRole('button', { name: /Last 70kg × 8/i })).toBeTruthy();
    expect(screen.queryByText('3×8 @ 70kg')).toBeNull();
    expect(planButton.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(planButton);

    expect(planButton.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('3×8 @ 70kg')).toBeTruthy();
    expect(screen.queryByText(/Prescription Guide/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Show details/i })).toBeNull();

    fireEvent.click(planButton);
    expect(screen.queryByText('3×8 @ 70kg')).toBeNull();
  });

  it('saves a typed mean velocity and drops it when the field is cleared', () => {
    const onSave = jest.fn();
    render(
      <SettingsProvider>
        <UniversalSetLogger
          exercise={createExercise()}
          initialSets={[
            {
              weight: 70,
              reps: 8,
              difficulty: DifficultyCategory.NORMAL,
            },
          ]}
          onCancel={jest.fn()}
          onSave={onSave}
        />
      </SettingsProvider>
    );

    // First set starts expanded; clicking the header would collapse it.
    const velocity = screen.getByLabelText('Mean velocity (m/s)');
    fireEvent.change(velocity, { target: { value: '0.625' } });
    fireEvent.blur(velocity);
    fireEvent.click(screen.getByRole('button', { name: /Save Set/i }));

    const saved = onSave.mock.calls[0][0] as Array<{ meanVelocity?: number; velocitySource?: string }>;
    expect(saved[0].meanVelocity).toBe(0.63);
    expect(saved[0].velocitySource).toBe('manual');

    fireEvent.change(velocity, { target: { value: '' } });
    fireEvent.blur(velocity);
    fireEvent.click(screen.getByRole('button', { name: /Save Set/i }));
    const cleared = onSave.mock.calls[1][0] as Array<Record<string, unknown>>;
    expect(cleared[0].meanVelocity).toBeUndefined();
    expect(cleared[0].velocitySource).toBeUndefined();
  });
});
