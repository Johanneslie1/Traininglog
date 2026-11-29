import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProgramDetail from '@/features/programs/ProgramDetail';
import { buildCaseStudy8WeekProgram } from '@/data/programs/caseStudy8Week';
import { Program } from '@/types/program';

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

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const program: Program = {
  ...buildCaseStudy8WeekProgram('user-1'),
  id: 'program-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Kasusstudie session notes', () => {
  it('shows the leg-session note after the session is expanded', () => {
    render(
      <MemoryRouter>
        <ProgramDetail program={program} onBack={jest.fn()} onUpdate={jest.fn()} />
      </MemoryRouter>
    );

    expect(screen.queryByText(/75% of that variant's 1RM/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/75% of that variant's 1RM/)).toBeInTheDocument();
    expect(screen.queryByText(/Start with Warm-up, then Sprint 20 min/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Session 1/ }));

    expect(screen.getByText(/Start with Warm-up, then Sprint 20 min/)).toBeInTheDocument();
    expect(screen.getByText(/session RPE 10 minutes after/)).toBeInTheDocument();
    expect(screen.queryByText(/If the adjustment rep is within/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/If the adjustment rep is within/)).toBeInTheDocument();
    expect(screen.getAllByText('Barbell front squat').length).toBeGreaterThan(0);
    expect(screen.queryByText('Easy Run')).not.toBeInTheDocument();
  });

  it('marks the warm-up session and keeps its drills behind the session header', () => {
    render(
      <MemoryRouter>
        <ProgramDetail program={program} onBack={jest.fn()} onUpdate={jest.fn()} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Warm-up \d+ exercises/ }));
    expect(screen.getByText(/If jump 3 is done, start Sprint 20 min/)).toBeInTheDocument();
    expect(screen.getByText('Easy Run')).toBeInTheDocument();
    expect(screen.getByText('Standing Long Jump')).toBeInTheDocument();
  });
});
