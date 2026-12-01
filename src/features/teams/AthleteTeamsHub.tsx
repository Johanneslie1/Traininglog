import React, { useState, useEffect } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { UsersIcon, ClipboardListIcon, ClipboardCheckIcon, ChatAltIcon, LightningBoltIcon, UserAddIcon } from '@heroicons/react/outline';
import SharedProgramList from '@/features/programs/SharedProgramList';
import SharedSessionsList from '@/features/sessions/SharedSessionsList';
import AthleteTeamWorkspace from './AthleteTeamWorkspace';
import AthleteAnnouncements from './AthleteAnnouncements';
import AthleteActivityFeed from './AthleteActivityFeed';
import { useCanUseAthleteFeatures } from '@/hooks/useUserRole';
import { getAthleteTeams } from '@/services/teamService';

type TabType = 'todo' | 'teams' | 'programs' | 'sessions' | 'announcements' | 'activity';

const AthleteTeamsHub: React.FC = () => {
  const canUseAthleteFeatures = useCanUseAthleteFeatures();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabType>('todo');
  const [hasTeam, setHasTeam] = useState<boolean | null>(null);

  // Read tab from URL on mount
  useEffect(() => {
    const tabParam = searchParams.get('tab') as TabType;
    if (tabParam && ['todo', 'teams', 'programs', 'sessions', 'announcements', 'activity'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    const loadTeamMembership = async () => {
      try {
        const teams = await getAthleteTeams();
        if (!cancelled) {
          setHasTeam(teams.length > 0);
        }
      } catch {
        if (!cancelled) {
          setHasTeam(null);
        }
      }
    };
    void loadTeamMembership();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!canUseAthleteFeatures) {
    return <Navigate to="/" replace />;
  }

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const tabs = [
    { id: 'todo' as TabType, label: 'To do', icon: ClipboardCheckIcon },
    { id: 'programs' as TabType, label: 'Programs', icon: ClipboardListIcon },
    { id: 'sessions' as TabType, label: 'Sessions', icon: ClipboardCheckIcon },
    { id: 'teams' as TabType, label: 'Team', icon: UsersIcon },
    { id: 'announcements' as TabType, label: 'Notes', icon: ChatAltIcon },
    { id: 'activity' as TabType, label: 'Activity', icon: LightningBoltIcon },
  ];

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-bg-secondary p-4">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-2xl font-semibold text-text-primary">Teams</h1>
        </div>
      </header>

      {/* Tabs */}
      <div className="sticky top-[72px] z-10 border-b border-border bg-bg-secondary">
        <div className="mx-auto max-w-6xl px-4">
          <nav className="-mb-px flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`
                    flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium
                    transition-colors
                    ${
                      isActive
                        ? 'border-accent-primary text-accent-primary'
                        : 'border-transparent text-text-tertiary hover:border-border-hover hover:text-text-secondary'
                    }
                  `}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <main className="mx-auto max-w-6xl">
        {activeTab === 'todo' && (
          <div className="space-y-6 p-4 pb-20">
            {hasTeam === false && (
              <section className="rounded-2xl border border-border bg-bg-secondary p-4">
                <h2 className="text-[15px] font-semibold text-text-primary">Join your team</h2>
                <button
                  type="button"
                  onClick={() => navigate('/join')}
                  className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent-primary px-4 py-2 text-sm font-semibold text-text-on-accent transition-colors hover:bg-accent-hover"
                >
                  <UserAddIcon className="h-5 w-5" />
                  Enter invite code
                </button>
              </section>
            )}
            <SharedSessionsList embedded />
            <SharedProgramList embedded />
          </div>
        )}
        {activeTab === 'teams' && (
          <AthleteTeamWorkspace embedded />
        )}
        {activeTab === 'programs' && <SharedProgramList />}
        {activeTab === 'sessions' && <SharedSessionsList />}
        {activeTab === 'announcements' && <AthleteAnnouncements />}
        {activeTab === 'activity' && <AthleteActivityFeed />}
      </main>
    </div>
  );
};

export default AthleteTeamsHub;
