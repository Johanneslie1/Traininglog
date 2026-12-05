import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '@/components/ui/Button';
import { usePrograms } from '@/context/ProgramsContext';
import {
  COACH_SHELL_PATH,
  readCoachShellTeamId,
  resolveCoachShellTeamId,
  setCoachShellEnabled,
  setCoachShellTeamId,
} from '@/features/coach-shell/coachShellPreference';
import { memberLabel } from '@/features/coach-shell/deskPlan';
import { useCanEditCoachWorkspace } from '@/hooks/useSpectatorAccess';
import {
  listCoachPlacements,
  listPlacementsForAthletes,
  type CoachPlacement,
} from '@/services/coachPlacementService';
import {
  getCoachTeams,
  getSpectatorTeams,
  getTeamMembers,
  isAthleteMember,
  type Team,
  type TeamMember,
} from '@/services/teamService';
import type { RootState } from '@/store/store';
import { toLocalDateString } from '@/utils/dateUtils';

const CoachAdmin = React.lazy(() => import('@/features/coach-shell/CoachAdmin'));
const CoachAthleteExport = React.lazy(() => import('@/features/coach-shell/CoachAthleteExport'));
const CoachCalendar = React.lazy(() => import('@/features/coach-shell/CoachCalendar'));
const CoachPrograms = React.lazy(() => import('@/features/coach-shell/CoachPrograms'));
const CoachSquadStrip = React.lazy(() => import('@/features/coach-shell/CoachSquadStrip'));
const SessionOverview = React.lazy(() => import('@/features/coach-shell/SessionOverview'));

type DeskScreen = 'calendar' | 'overview' | 'programs' | 'export' | 'garmin' | 'admin';

const ScreenFallback = () => (
  <p className="px-4 py-6 text-sm text-text-secondary">Loading…</p>
);

const CoachShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const coachId = useSelector((state: RootState) => state.auth.user?.id ?? '');
  const canEdit = useCanEditCoachWorkspace();
  const { programs } = usePrograms();
  const [screen, setScreen] = useState<DeskScreen>('calendar');
  const [linkedDate, setLinkedDate] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState<string | null>(() => readCoachShellTeamId());
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersReloadKey, setMembersReloadKey] = useState(0);
  const [placements, setPlacements] = useState<CoachPlacement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const today = toLocalDateString(new Date());
  const selectedTeam = teams.find((team) => team.id === teamId) ?? null;
  const athletes = useMemo(() => members.filter(isAthleteMember), [members]);

  useEffect(() => {
    if (location.pathname !== COACH_SHELL_PATH) {
      navigate(COACH_SHELL_PATH, { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (!canEdit && (screen === 'admin' || screen === 'programs' || screen === 'export')) {
      setScreen('calendar');
    }
  }, [canEdit, screen]);

  const loadPlacements = useCallback(
    async (nextAthletes: TeamMember[], ownerCoachId: string | null) => {
      if (canEdit && ownerCoachId) {
        return listCoachPlacements(ownerCoachId);
      }
      return listPlacementsForAthletes(nextAthletes.map((member) => member.id));
    },
    [canEdit]
  );

  const reloadTeamsAndPlacements = useCallback(async (preferredTeamId?: string | null) => {
    setLoading(true);
    try {
      const nextTeams = canEdit ? await getCoachTeams() : await getSpectatorTeams();
      setTeams(nextTeams);
      const nextTeamId = resolveCoachShellTeamId(
        nextTeams,
        preferredTeamId === undefined ? undefined : preferredTeamId
      );
      setTeamId(nextTeamId);
      setCoachShellTeamId(nextTeamId);

      const team = nextTeams.find((item) => item.id === nextTeamId) ?? null;
      let nextAthletes: TeamMember[] = [];
      if (nextTeamId) {
        const nextMembers = await getTeamMembers(nextTeamId);
        nextAthletes = nextMembers.filter(isAthleteMember);
      }
      const ownerId = canEdit ? coachId : team?.coachId ?? null;
      const nextPlacements = await loadPlacements(nextAthletes, ownerId);
      setPlacements(nextPlacements);
      setLoadError(null);
    } catch {
      setLoadError('Could not load the team. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [canEdit, coachId, loadPlacements]);

  useEffect(() => {
    void reloadTeamsAndPlacements();
  }, [reloadTeamsAndPlacements]);

  useEffect(() => {
    if (!teamId) {
      setMembers([]);
      setMembersLoading(false);
      return;
    }
    let cancelled = false;
    setMembersLoading(true);
    getTeamMembers(teamId)
      .then((nextMembers) => {
        if (cancelled) return;
        const seen = new Set<string>();
        setMembers(nextMembers.filter((member) => {
          if (!member.id || member.status === 'inactive' || seen.has(member.id)) return false;
          seen.add(member.id);
          return true;
        }).sort((a, b) => memberLabel(a).localeCompare(memberLabel(b))));
        setLoadError(null);
      })
      .catch(() => {
        if (!cancelled) setLoadError('Could not load athletes on this team.');
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teamId, membersReloadKey]);

  const reloadPlacements = useCallback(async () => {
    const ownerId = canEdit ? coachId : selectedTeam?.coachId ?? null;
    const next = await loadPlacements(athletes, ownerId);
    setPlacements(next);
  }, [athletes, canEdit, coachId, loadPlacements, selectedTeam?.coachId]);

  const reloadMembers = useCallback(async () => {
    setMembersReloadKey((key) => key + 1);
  }, []);

  const selectTeam = (nextTeamId: string) => {
    setTeamId(nextTeamId);
    setCoachShellTeamId(nextTeamId);
  };

  const teamPlacements = athletes.length === 0
    ? []
    : placements.filter((placement) => athletes.some((member) => member.id === placement.athleteId));

  const openOverview = (date: string) => {
    setLinkedDate(date);
    setScreen('overview');
  };

  const navButton = (id: DeskScreen, label: string) => (
    <button
      type="button"
      aria-current={screen === id ? 'page' : undefined}
      className={`rounded-lg px-3 py-2 text-left text-sm ${screen === id ? 'bg-bg-tertiary font-semibold text-text-primary' : 'text-text-secondary hover:bg-bg-tertiary'}`}
      onClick={() => {
        if (id === 'overview') setLinkedDate(null);
        setScreen(id);
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex min-h-[100dvh] flex-col bg-bg-primary text-text-primary md:h-[100dvh] md:flex-row md:overflow-hidden">
      <aside className="flex w-full shrink-0 flex-row flex-wrap items-center gap-2 border-b border-border bg-bg-secondary px-4 py-3 md:h-full md:w-56 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-4 md:py-6">
        <div className="mr-auto md:mr-0">
          <p className="text-xs font-medium text-text-tertiary">TrainingLog</p>
          <h1 className="text-lg font-semibold">Coach workspace</h1>
          {!canEdit ? (
            <p className="text-xs text-text-tertiary">View only</p>
          ) : null}
        </div>
        <label className="w-full min-w-40 text-sm text-text-secondary md:mt-6">
          Team
          {teams.length === 0 ? (
            <p className="mt-1 text-sm text-text-tertiary">No team yet</p>
          ) : teams.length === 1 ? (
            <p className="mt-1 font-medium text-text-primary">{teams[0].name}</p>
          ) : (
            <select
              className="mt-1 w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary"
              value={teamId ?? ''}
              onChange={(event) => selectTeam(event.target.value)}
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>{team.name}</option>
              ))}
            </select>
          )}
        </label>
        <nav className="flex gap-1 md:mt-4 md:flex-col" aria-label="Coach workspace">
          {navButton('calendar', 'Calendar')}
          {navButton('overview', 'Session overview')}
          {canEdit ? navButton('programs', 'Programs') : null}
          {canEdit ? navButton('export', 'Export') : null}
          {navButton('garmin', 'Squad')}
          {canEdit ? navButton('admin', 'Admin') : null}
        </nav>
        <div className="md:mt-auto">
          <Button type="button" variant="secondary" size="sm" onClick={() => setCoachShellEnabled(false)}>
            Personal training
          </Button>
        </div>
      </aside>
      <Suspense fallback={<ScreenFallback />}>
        <div className={screen === 'calendar' ? 'contents' : 'hidden'}>
          <CoachCalendar
            teamName={selectedTeam?.name ?? null}
            members={athletes}
            placements={teamPlacements}
            programs={programs}
            today={today}
            loading={loading || membersLoading}
            loadError={loadError}
            readOnly={!canEdit}
            onChanged={reloadPlacements}
            onOpenOverview={openOverview}
          />
        </div>
        {screen === 'export' && canEdit ? <CoachAthleteExport /> : null}
        {screen === 'garmin' && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8">
            <CoachSquadStrip
              members={athletes}
              membersLoading={loading || membersLoading}
              loadError={loadError}
            />
          </div>
        )}
        {screen === 'programs' && canEdit ? <CoachPrograms /> : null}
        {screen === 'admin' && canEdit ? (
          <CoachAdmin
            teams={teams}
            selectedTeam={selectedTeam}
            members={members}
            membersLoading={loading || membersLoading}
            loadError={loadError}
            onSelectTeam={selectTeam}
            onTeamsChanged={reloadTeamsAndPlacements}
            onMembersChanged={reloadMembers}
          />
        ) : null}
        {screen === 'overview' && (
          <SessionOverview
            teamName={selectedTeam?.name ?? null}
            members={athletes}
            placements={teamPlacements}
            today={today}
            linkedDate={linkedDate}
            loading={loading || membersLoading}
            loadError={loadError}
          />
        )}
      </Suspense>
    </div>
  );
};

export default CoachShell;
