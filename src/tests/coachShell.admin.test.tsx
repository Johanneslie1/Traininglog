import React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('@/context/ProgramsContext', () => ({
  usePrograms: () => ({ programs: [], isLoading: false }),
}));

jest.mock('@/services/teamService', () => ({
  getCoachTeams: jest.fn(async () => []),
  getSpectatorTeams: jest.fn(async () => []),
  getTeamMembers: jest.fn(async () => []),
  listTeamEmailInvites: jest.fn(async () => []),
  createTeamEmailInvite: jest.fn(),
  revokeTeamEmailInvite: jest.fn(),
  buildEmailInviteMailto: jest.fn(() => 'mailto:test@example.com'),
  deleteTeam: jest.fn(async () => undefined),
  removeTeamMember: jest.fn(async () => undefined),
  updateTeam: jest.fn(async () => undefined),
  isAthleteMember: (member: { role?: string; status?: string }) =>
    member.status !== 'inactive' && (member.role ?? 'athlete') !== 'spectator',
  createTeam: jest.fn(async () => ({
    id: 'team-new',
    name: 'New Team',
    description: '',
    coachId: 'test-coach',
    coachName: 'Test coach',
    inviteCode: 'ABC123',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isActive: true,
  })),
}));

jest.mock('@/services/coachPlacementService', () => ({
  listCoachPlacements: jest.fn(async () => []),
  listPlacementsForAthletes: jest.fn(async () => []),
  placeSessionOnDate: jest.fn(async () => undefined),
  placeSessionOnDates: jest.fn(async () => 0),
  clearPlannedDate: jest.fn(async () => undefined),
}));

jest.mock('@/features/coach-shell/CoachPrograms', () => ({
  __esModule: true,
  default: () => <div>Programs</div>,
}));

jest.mock('@/features/coach-shell/CoachCalendar', () => ({
  __esModule: true,
  default: () => <div>Calendar</div>,
}));

jest.mock('@/features/coach-shell/CoachSquadStrip', () => ({
  __esModule: true,
  default: () => <div>Squad</div>,
}));

jest.mock('@/features/coach-shell/CoachAthleteExport', () => ({
  __esModule: true,
  default: () => <div>Export</div>,
}));

jest.mock('@/features/coach-shell/SessionOverview', () => ({
  __esModule: true,
  default: () => <div>Session overview</div>,
}));

import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AuthenticatedShell from '@/features/coach-shell/AuthenticatedShell';
import { setCoachShellEnabled } from '@/features/coach-shell/coachShellPreference';
import type { User } from '@/services/firebase/auth';
import * as teamService from '@/services/teamService';

const getCoachTeams = teamService.getCoachTeams as jest.MockedFunction<typeof teamService.getCoachTeams>;
const getTeamMembers = teamService.getTeamMembers as jest.MockedFunction<typeof teamService.getTeamMembers>;
const removeTeamMember = teamService.removeTeamMember as jest.MockedFunction<typeof teamService.removeTeamMember>;

const coachUser: User = {
  id: 'test-coach',
  email: 'coach@example.com',
  firstName: 'Test',
  lastName: 'coach',
  role: 'coach',
  createdAt: new Date(),
  updatedAt: new Date(),
};

function renderCoachWorkspace() {
  const store = configureStore({
    reducer: {
      auth: () => ({
        user: coachUser,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      }),
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <AuthenticatedShell phoneShell={<div>Phone shell</div>} />
      </MemoryRouter>
    </Provider>
  );
}

describe('coach workspace admin', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setCoachShellEnabled(true);
    getCoachTeams.mockReset();
    getTeamMembers.mockReset();
    removeTeamMember.mockReset();
    getCoachTeams.mockResolvedValue([]);
    getTeamMembers.mockResolvedValue([]);
    removeTeamMember.mockResolvedValue(undefined);
  });

  it('shows Admin in the desk nav and empty-team create path', async () => {
    const user = userEvent.setup();
    renderCoachWorkspace();

    expect(await screen.findByRole('heading', { name: 'Coach workspace' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Admin' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Admin' }));

    const admin = await screen.findByTestId('coach-admin');
    expect(within(admin).getByRole('heading', { name: 'Admin' })).toBeInTheDocument();
    expect(within(admin).getByText(/^no team$/i)).toBeInTheDocument();
    expect(within(admin).getAllByRole('button', { name: /new team/i }).length).toBeGreaterThan(0);
  });

  it('shows invite controls and can remove a roster member', async () => {
    getCoachTeams.mockResolvedValue([
      {
        id: 'team-1',
        name: 'U19',
        description: 'Main squad',
        coachId: 'test-coach',
        coachName: 'Test coach',
        inviteCode: 'JOIN99',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        isActive: true,
      },
    ]);
    getTeamMembers.mockResolvedValue([
      {
        id: 'athlete-1',
        teamId: 'team-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        joinedAt: '2026-02-01T00:00:00.000Z',
        status: 'active',
      },
    ]);

    const user = userEvent.setup();
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    renderCoachWorkspace();

    await user.click(await screen.findByRole('button', { name: 'Admin' }));

    const admin = await screen.findByTestId('coach-admin');
    expect(within(admin).getByRole('heading', { name: 'U19' })).toBeInTheDocument();
    expect(within(admin).getByText('JOIN99')).toBeInTheDocument();
    expect(within(admin).getByRole('button', { name: /^code$/i })).toBeInTheDocument();
    expect(within(admin).getByRole('button', { name: /^link$/i })).toBeInTheDocument();
    expect(within(admin).getByText('Ada Lovelace')).toBeInTheDocument();

    await user.click(within(admin).getByRole('button', { name: /remove ada lovelace from team/i }));

    await waitFor(() => {
      expect(removeTeamMember).toHaveBeenCalledWith('team-1', 'athlete-1');
    });

    confirmSpy.mockRestore();
  });
});
