import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import CoachShell from '@/features/coach-shell/CoachShell';
import { COACH_SHELL_PATH } from '@/features/coach-shell/coachShellPreference';
import { useCoachShellEnabled } from '@/features/coach-shell/useCoachShellEnabled';
import WorkspaceRouteGuard from '@/features/coach-shell/WorkspaceRouteGuard';
import { useCanAccessCoachWorkspace } from '@/hooks/useSpectatorAccess';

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
    return <CoachShell />;
  }

  return (
    <>
      <WorkspaceRouteGuard />
      {phoneShell}
    </>
  );
};

export default AuthenticatedShell;
