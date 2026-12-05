import React, { Suspense, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COACH_SHELL_PATH } from '@/features/coach-shell/coachShellPreference';
import { useCoachShellEnabled } from '@/features/coach-shell/useCoachShellEnabled';
import WorkspaceRouteGuard from '@/features/coach-shell/WorkspaceRouteGuard';
import { useCanAccessCoachWorkspace } from '@/hooks/useSpectatorAccess';

const CoachShell = React.lazy(() => import('@/features/coach-shell/CoachShell'));

interface AuthenticatedShellProps {
  phoneShell: React.ReactNode;
}

const AuthenticatedShell: React.FC<AuthenticatedShellProps> = ({ phoneShell }) => {
  const canAccessCoachWorkspace = useCanAccessCoachWorkspace();
  const coachShellEnabled = useCoachShellEnabled();
  const showCoachShell = canAccessCoachWorkspace && coachShellEnabled;
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!showCoachShell && location.pathname === COACH_SHELL_PATH) {
      navigate('/', { replace: true });
    }
  }, [showCoachShell, location.pathname, navigate]);

  if (showCoachShell) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-[100dvh] items-center justify-center bg-bg-primary text-sm text-text-secondary">
            Loading…
          </div>
        }
      >
        <CoachShell />
      </Suspense>
    );
  }

  return (
    <>
      <WorkspaceRouteGuard />
      {phoneShell}
    </>
  );
};

export default AuthenticatedShell;
