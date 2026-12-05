import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import type { Team } from '@/services/teamService';
import { useIsCoach } from '@/hooks/useUserRole';
import type { RootState } from '@/store/store';

/**
 * Spectators are athletes who were email-invited with view-only team access.
 * Coaches never use this path.
 */
export function useSpectatorAccess(): {
  isSpectator: boolean;
  teams: Team[];
  loading: boolean;
} {
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? null);
  const isCoach = useIsCoach();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(!isCoach && Boolean(userId));

  useEffect(() => {
    if (!userId || isCoach) {
      setTeams([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    import('@/services/teamService')
      .then(({ getSpectatorTeams }) => getSpectatorTeams())
      .then((next) => {
        if (!cancelled) setTeams(next);
      })
      .catch(() => {
        if (!cancelled) setTeams([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, isCoach]);

  return {
    isSpectator: !isCoach && teams.length > 0,
    teams,
    loading,
  };
}

export function useCanAccessCoachWorkspace(): boolean {
  const isCoach = useIsCoach();
  const { isSpectator } = useSpectatorAccess();
  return isCoach || isSpectator;
}

export function useCanEditCoachWorkspace(): boolean {
  return useIsCoach();
}
