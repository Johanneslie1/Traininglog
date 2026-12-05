import { useCoachShellEnabled } from '@/features/coach-shell/useCoachShellEnabled';
import type { WorkspaceId } from '@/config/workspaces';
import { useCanAccessCoachWorkspace } from '@/hooks/useSpectatorAccess';
import { useUserRole } from '@/hooks/useUserRole';

/**
 * Coach or spectator with the desk toggled on → coach workspace.
 * Plain athletes stay in the athlete workspace.
 * Everyone else, including a signed-out visitor, stays in the personal app.
 */
export function useWorkspace(): WorkspaceId {
  const role = useUserRole();
  const coachShellEnabled = useCoachShellEnabled();
  const canAccessCoachWorkspace = useCanAccessCoachWorkspace();

  if (canAccessCoachWorkspace && coachShellEnabled) return 'coach';
  if (role === 'athlete') return 'athlete';
  return 'personal';
}
