import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { usePrograms } from '@/context/ProgramsContext';
import { Exercise } from '@/types/exercise';
import { ExerciseSet } from '@/types/sets';
import { Program } from '@/types/program';

// Lazy load components
const Login = lazy(() => import('@/features/auth/Login'));
const Register = lazy(() => import('@/features/auth/Register'));
const ForgotPassword = lazy(() => import('@/features/auth/ForgotPassword'));
const ExerciseLog = lazy(() => import('@/features/exercises/ExerciseLog'));
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const ProgramList = lazy(() => import('@/features/programs/ProgramList'));
const ProgramDetail = lazy(() => import('@/features/programs/ProgramDetail'));
const AthleteTeamsHub = lazy(() => import('@/features/teams/AthleteTeamsHub'));
const TeamDetail = lazy(() => import('@/features/teams/TeamDetail'));
const JoinTeam = lazy(() => import('@/features/teams/JoinTeam'));
const AcceptEmailInvite = lazy(() => import('@/features/teams/AcceptEmailInvite'));
const CoachDashboard = lazy(() => import('@/features/coach/CoachDashboard'));
const AthleteOverview = lazy(() => import('@/features/coach/AthleteOverview'));
const AthleteStatsPage = lazy(() => import('@/features/stats/AthleteStatsPage'));
const Debug = lazy(() => import('@/features/debug/Debug'));
const ExerciseOverview = lazy(() => import('@/pages/ExerciseOverview'));
const SpeedAgilityPlyoPage = lazy(() => import('@/pages/SpeedAgilityPlyoPage'));
const AnalyticsDashboard = lazy(() => import('@/pages/AnalyticsDashboard'));
const WellnessPage = lazy(() => import('@/features/wellness/WellnessPage'));
const GarminPage = lazy(() => import('@/features/garmin/GarminPage'));
const HabitsPage = lazy(() => import('@/features/habits/HabitsPage'));
const SportsLoadPage = lazy(() => import('@/features/srpe/SportsLoadPage'));
const TestsPage = lazy(() => import('@/features/tests/TestsPage'));

// Wrapper to fetch program by id and render ProgramDetail
const ProgramDetailWrapper: React.FC = () => {
  const { id } = useParams();
  const { programs, updateProgram, refresh, isLoading } = usePrograms();
  const navigate = useNavigate();
  const [hasRequestedRefresh, setHasRequestedRefresh] = React.useState(false);
  const program = programs.find((p: Program) => p.id === id);

  React.useEffect(() => {
    if (!program && !isLoading && !hasRequestedRefresh) {
      setHasRequestedRefresh(true);
      void refresh();
    }
  }, [program, isLoading, hasRequestedRefresh, refresh]);

  if (!program) {
    if (isLoading || !hasRequestedRefresh) {
      return <div className="text-text-primary p-4">Loading program...</div>;
    }

    return <div className="text-text-primary p-4">Program not found</div>;
  }

  return <ProgramDetail program={program} onBack={() => navigate('/programs')} onUpdate={updated => updateProgram(program.id, updated)} />;
};

// Wrapper for program selection mode
const ProgramSelectionWrapper: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { programs } = usePrograms();
  const state = location.state as { onSelect?: (exercises: { exercise: Exercise; sets: ExerciseSet[] }[]) => void } | null;

  if (!programs.length) {
    return <div className="text-text-primary p-4">No programs found</div>;
  }

  return (
    <ProgramDetail
      program={programs[0]} // Show first program by default
      selectionMode={true}
      onBack={() => navigate('/')}
      onUpdate={(updated) => {
        // In selection mode, if exercise selection is made, pass it back through location state
        if (state?.onSelect) {
          // Extract selected exercises from the updated program
          const selectedExercises = updated.sessions.flatMap(s => 
            s.exercises.map(e => ({
              exercise: {
                id: e.id,
                name: e.name,
                description: '', // Required by Exercise type
                type: 'strength',
                category: 'compound',
                primaryMuscles: [],
                secondaryMuscles: [],
                instructions: [],
                defaultUnit: 'kg',
                metrics: {
                  trackWeight: true,
                  trackReps: true
                }
              } as Exercise,
              sets: [] // Empty sets - will be logged during workout
            }))
          );
          state.onSelect(selectedExercises);
        }
        navigate('/');
      }}
    />
  );
};

interface ProtectedRouteProps {
  children: React.ReactNode;
}

interface RoleRouteProps {
  children: React.ReactNode;
  allowedRole: 'coach' | 'athlete';
  redirectTo: string;
}

const RouteLoading: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex min-h-[100dvh] items-center justify-center bg-bg-primary px-4 text-text-primary">
    <div className="rounded-2xl border border-border bg-bg-secondary px-5 py-4 shadow-lg">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-t-2 border-accent-primary" />
        <span className="text-sm font-medium text-text-secondary">{label}</span>
      </div>
    </div>
  </div>
);

// Protected Route wrapper
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);
  // Remove verbose logging - this component renders frequently
  
  if (isLoading) {
    return <RouteLoading label="Loading authentication..." />;
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

const RoleRoute: React.FC<RoleRouteProps> = ({ children, allowedRole, redirectTo }) => {
  const userRole = useSelector((state: RootState) => state.auth.user?.role);

  if (userRole !== allowedRole) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};

// App Routes
const AppRoutes: React.FC = () => {
  // Remove frequent rendering log
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/invite/:token" element={<AcceptEmailInvite />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ExerciseLog />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exercises"
          element={
            <ProtectedRoute>
              <ExerciseOverview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/speed-agility"
          element={
            <ProtectedRoute>
              <SpeedAgilityPlyoPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/stats"
          element={
            <ProtectedRoute>
              <AthleteStatsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <AnalyticsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/wellness"
          element={
            <ProtectedRoute>
              <WellnessPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/garmin"
          element={
            <ProtectedRoute>
              <GarminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tests"
          element={
            <ProtectedRoute>
              <TestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/habits"
          element={
            <ProtectedRoute>
              <HabitsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/srpe"
          element={<Navigate to="/sports" replace />}
        />
        <Route
          path="/sports"
          element={
            <ProtectedRoute>
              <SportsLoadPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/programs"
          element={
            <ProtectedRoute>
              <ProgramList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/coach-workspace" element={<Navigate to="/" replace />} />
        <Route
          path="/programs/:id"
          element={
            <ProtectedRoute>
              <ProgramDetailWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teams"
          element={
            <ProtectedRoute>
              <AthleteTeamsHub />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teams/:id"
          element={
            <ProtectedRoute>
              <TeamDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/join/:inviteCode"
          element={
            <ProtectedRoute>
              <JoinTeam />
            </ProtectedRoute>
          }
        />
        <Route
          path="/join"
          element={
            <ProtectedRoute>
              <JoinTeam />
            </ProtectedRoute>
          }
        />
        <Route
          path="/coach"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRole="coach" redirectTo="/">
                <CoachDashboard />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/coach/athlete/:athleteId"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRole="coach" redirectTo="/">
                <AthleteOverview />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/program-selection"
          element={
            <ProtectedRoute>
              <ProgramSelectionWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/debug"
          element={
            <ProtectedRoute>
              {import.meta.env.DEV ? <Debug /> : <Navigate to="/" replace />}
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
