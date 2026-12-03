import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProgramDetail from '@/features/programs/ProgramDetail';
import { ActivityType } from '@/types/activityTypes';
import { Program } from '@/types/program';
import { isShoulderRehabProgram, isShoulderSlingRehabProgram } from '@/utils/shoulderRehab';

jest.mock('@/features/programs/SessionBuilder', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/features/programs/ShareProgramDialog', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/features/programs/ShareSessionDialog', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/components/SideMenu', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/services/programService', () => ({
  createSession: jest.fn(),
  deleteSession: jest.fn(),
}));

jest.mock('@/services/programSessionImport', () => ({
  importProgramSessionToDate: jest.fn(),
}));

jest.mock('@/features/programs/rehab/useRehabProgress', () => ({
  useRehabProgress: () => ({
    progress: null,
    loading: false,
    error: null,
    addPainLog: jest.fn(),
    setNextMorningPain: jest.fn(),
    addSymmetryTest: jest.fn(),
  }),
}));

jest.mock('@/features/programs/rehab/ShoulderRehabPanels', () => ({
  RehabRulesNotice: () => null,
  RehabSessionExtras: () => null,
  SymmetryPanel: () => null,
}));

jest.mock('@/context/ProgramsContext', () => ({
  usePrograms: () => ({
    updateSessionInProgram: jest.fn(),
    deleteProgram: jest.fn(),
    updateProgram: jest.fn(),
    duplicateSession: jest.fn(),
  }),
}));

jest.mock('@/features/coach-shell/useWorkspace', () => ({
  useWorkspace: () => 'coach',
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const longText = (lead: string): string => `${lead} ${'Keep the same load and tempo across the block. '.repeat(5)}`;

const program: Program = {
  id: 'program-1',
  name: 'Lower-body strength block',
  description: longText('The squat target stays at 75% of 1RM.'),
  createdBy: 'user-1',
  userId: 'user-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  sessions: [
    {
      id: 'session-warmup',
      name: 'Warm-up',
      userId: 'user-1',
      order: 0,
      isWarmupSession: true,
      exercises: [
        { id: 'easy-run', name: 'Easy Run', activityType: ActivityType.ENDURANCE },
      ],
    },
    {
      id: 'session-1',
      name: 'Session 1',
      userId: 'user-1',
      order: 1,
      notes: 'Start with Warm-up, then the jumps and front squat.',
      exercises: [
        {
          id: 'front-squat',
          name: 'Barbell front squat',
          activityType: ActivityType.RESISTANCE,
          notes: longText('If the adjustment rep is fast, add load.'),
        },
      ],
    },
  ],
};

const renderDetail = () =>
  render(
    <MemoryRouter>
      <ProgramDetail program={program} onBack={jest.fn()} onUpdate={jest.fn()} />
    </MemoryRouter>
  );

describe('ProgramDetail notes', () => {
  it('keeps long program and exercise notes behind Show details', () => {
    renderDetail();

    expect(screen.queryByText(/75% of 1RM/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/75% of 1RM/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Session 1/ }));
    expect(screen.getByText(/Start with Warm-up, then the jumps/)).toBeInTheDocument();
    expect(screen.queryByText(/If the adjustment rep is fast/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/If the adjustment rep is fast/)).toBeInTheDocument();
    expect(screen.queryByText('Easy Run')).not.toBeInTheDocument();
  });

  it('marks the warm-up session and keeps its exercises behind the session header', () => {
    renderDetail();

    fireEvent.click(screen.getByRole('button', { name: /Warm-up \d+ exercises/ }));
    expect(screen.getByText('Easy Run')).toBeInTheDocument();
  });
});

describe('shoulder rehab detection', () => {
  it('recognises renamed rehab programs by their stored tag', () => {
    expect(isShoulderRehabProgram({ name: 'My shoulder plan', tags: ['shoulder-rehab-3-week'] })).toBe(true);
    expect(isShoulderSlingRehabProgram({ name: 'Sling work', tags: ['shoulder-sling-rehab'] })).toBe(true);
    expect(isShoulderRehabProgram({ name: 'Lower-body strength block', tags: ['strength'] })).toBe(false);
  });
});
