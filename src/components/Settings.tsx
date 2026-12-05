import React, { useState, useEffect, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { getExportPreview, ExportPreview } from '@/services/exportService';
import { downloadPowerBiZip, buildPowerBiFiles } from '@/services/powerBiExportService';
import { getAllAthletes } from '@/services/coachService';
import { getCoachTeams, type Team } from '@/services/teamService';
import CoachWorkspaceSetting from '@/features/coach-shell/CoachWorkspaceSetting';
import { useCanAccessCoachWorkspace } from '@/hooks/useSpectatorAccess';
import { useIsCoach } from '@/hooks/useUserRole';
import type { PowerBiExportScope } from '@/types/powerBiExport';
import { exportFullBackup, downloadBackupJson } from '@/services/backupService';
import { useTheme, Theme } from '@/context/ThemeContext';
import { useSettings } from '@/context/SettingsContext';
import { uploadToOneDrive, signOutOneDrive, isOneDriveSignedIn } from '@/services/onedriveService';
import toast from 'react-hot-toast';
import { EmptyState, InfoTip, LoadingState, MetricChip, StatusBadge } from '@/components/ui';

type DateRangePreset = 'last7days' | 'last30days' | 'thisMonth' | 'lastMonth' | 'allTime' | 'custom';

interface DateRange {
  startDate: Date | null;
  endDate: Date | null;
  preset: DateRangePreset;
}

const parseLocalDateInput = (value: string, endOfDay = false): Date | null => {
  if (!value) return null;

  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;

  if (endOfDay) {
    return new Date(year, month - 1, day, 23, 59, 59, 999);
  }

  return new Date(year, month - 1, day, 0, 0, 0, 0);
};

const getDateRangeFromPreset = (preset: DateRangePreset): { startDate: Date | null; endDate: Date | null } => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  
  switch (preset) {
    case 'last7days': {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return { startDate: start, endDate: today };
    }
    case 'last30days': {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      return { startDate: start, endDate: today };
    }
    case 'thisMonth': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: start, endDate: today };
    }
    case 'lastMonth': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      return { startDate: start, endDate: end };
    }
    case 'allTime':
    default:
      return { startDate: null, endDate: null };
  }
};

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Setting {
  id: string;
  label: string;
  type: 'switch' | 'select';
  value: any;
  options?: { label: string; value: any; }[];
}

const Settings: React.FC<SettingsProps> = ({ isOpen, onClose }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  const [isExportingJson, setIsExportingJson] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: null,
    endDate: null,
    preset: 'allTime'
  });
  const [exportPreview, setExportPreview] = useState<ExportPreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [exportScope, setExportScope] = useState<PowerBiExportScope>('self');
  const [selectedAthleteId, setSelectedAthleteId] = useState('');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [athletes, setAthletes] = useState<{ id: string; name: string }[]>([]);
  const [isLoadingAthletes, setIsLoadingAthletes] = useState(false);
  const [isPowerBiExporting, setIsPowerBiExporting] = useState(false);
  const [oneDriveClientId, setOneDriveClientId] = useState<string>(
    () => localStorage.getItem('onedrive_client_id') ?? ''
  );
  const [isUploadingToOneDrive, setIsUploadingToOneDrive] = useState(false);
  const [oneDriveSignedIn, setOneDriveSignedIn] = useState(false);
  const [showClientIdInput, setShowClientIdInput] = useState(false);
  const isCoach = useIsCoach();
  const canAccessCoachWorkspace = useCanAccessCoachWorkspace();

  // Check OneDrive sign-in state when settings panel opens
  useEffect(() => {
    if (!isOpen || !oneDriveClientId) return;
    isOneDriveSignedIn(oneDriveClientId).then(setOneDriveSignedIn);
  }, [isOpen, oneDriveClientId]);

  // Fetch export preview when date range changes
  const fetchPreview = useCallback(async () => {
    if (!user?.id || !isOpen) return;
    
    setIsLoadingPreview(true);
    try {
      const preview = await getExportPreview(
        user.id,
        dateRange.startDate || undefined,
        dateRange.endDate || undefined
      );
      setExportPreview(preview);
    } catch (error) {
      console.error('Failed to get export preview:', error);
      setExportPreview(null);
    } finally {
      setIsLoadingPreview(false);
    }
  }, [user?.id, dateRange.startDate, dateRange.endDate, isOpen]);

  // Fetch preview when modal opens or date range changes
  useEffect(() => {
    if (isOpen && user?.id) {
      fetchPreview();
    }
  }, [isOpen, user?.id, dateRange.startDate?.getTime(), dateRange.endDate?.getTime()]); // Use getTime() to avoid object reference issues

  const handlePresetChange = (preset: DateRangePreset) => {
    const { startDate, endDate } = getDateRangeFromPreset(preset);
    setDateRange({ startDate, endDate, preset });
  };

  const handleCustomDateChange = (field: 'startDate' | 'endDate', value: string) => {
    const date = parseLocalDateInput(value, field === 'endDate');

    setDateRange(prev => ({
      ...prev,
      [field]: date,
      preset: 'custom'
    }));
  };

  const formatDateForInput = (date: Date | null): string => {
    if (!date) return '';
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const dateToExportKey = (date: Date | null): string | undefined => {
    if (!date) return undefined;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const buildUnifiedExportOptions = () => ({
    scope: exportScope,
    targetAthleteId: exportScope === 'athlete' ? selectedAthleteId : undefined,
    targetAthleteIds: exportScope === 'athletes' ? selectedAthleteIds : undefined,
    targetTeamId: exportScope === 'team' ? selectedTeamId : undefined,
    fromDate: dateToExportKey(dateRange.startDate),
    toDate: dateToExportKey(dateRange.endDate),
  });

  const toggleSelectedAthlete = (athleteId: string) => {
    setSelectedAthleteIds((current) =>
      current.includes(athleteId)
        ? current.filter((id) => id !== athleteId)
        : [...current, athleteId]
    );
  };

  // Load teams and athletes for coach export scopes.
  useEffect(() => {
    if (!isCoach || !['athlete', 'athletes', 'team', 'allCoachAthletes'].includes(exportScope)) return;
    setIsLoadingAthletes(true);
    Promise.all([getAllAthletes(), getCoachTeams()])
      .then(([data, coachTeams]) => {
        const mapped = data.map((a) => ({
          id: a.id,
          name:
            [a.firstName, a.lastName].filter(Boolean).join(' ') || a.email || a.id,
        }));
        setAthletes(mapped);
        if (mapped.length > 0 && !selectedAthleteId) {
          setSelectedAthleteId(mapped[0].id);
        }
        if (mapped.length > 0 && selectedAthleteIds.length === 0) {
          setSelectedAthleteIds([mapped[0].id]);
        }
        setTeams(coachTeams);
        if (coachTeams.length > 0 && !selectedTeamId) {
          setSelectedTeamId(coachTeams[0].id);
        }
      })
      .catch((err) => {
        console.error('Failed to load export options:', err);
        toast.error('Could not load export options');
      })
      .finally(() => setIsLoadingAthletes(false));
  }, [isCoach, exportScope]);

  const handleExportPowerBi = async () => {
    if (!user?.id) {
      toast.error('Please log in to export your data.');
      return;
    }
    if (exportScope === 'athlete' && !selectedAthleteId) {
      toast.error('Please select an athlete to export.');
      return;
    }
    if (exportScope === 'athletes' && selectedAthleteIds.length === 0) {
      toast.error('Please select at least one athlete to export.');
      return;
    }
    if (exportScope === 'team' && !selectedTeamId) {
      toast.error('Please select a team to export.');
      return;
    }
    setIsPowerBiExporting(true);
    try {
      const result = await downloadPowerBiZip(
        buildUnifiedExportOptions(),
        {
          id: user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          role: user.role,
        }
      );
      toast.success(
        `Export ready! ${result.athleteCount} athlete(s) · ${result.sessionCount} sessions · ${result.gymSetCount + result.activityCount} set/activity rows · ${result.wellnessCount} wellness rows · ${result.footballLoadCount} sports load rows`
      );
    } catch (error) {
      console.error('Power BI export failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      toast.error(`Export failed: ${errorMessage}`);
    } finally {
      setIsPowerBiExporting(false);
    }
  };

  const handleSaveClientId = (value: string) => {
    const trimmed = value.trim();
    setOneDriveClientId(trimmed);
    localStorage.setItem('onedrive_client_id', trimmed);
    if (trimmed) setShowClientIdInput(false);
  };

  const handleSignOutOneDrive = async () => {
    await signOutOneDrive(oneDriveClientId);
    setOneDriveSignedIn(false);
    toast('Signed out of OneDrive.');
  };

  const handleUploadToOneDrive = async () => {
    if (!user?.id) {
      toast.error('Please log in to upload your data.');
      return;
    }
    if (!oneDriveClientId.trim()) {
      setShowClientIdInput(true);
      toast('Enter your Azure Application (client) ID to continue.');
      return;
    }
    if (exportScope === 'athlete' && !selectedAthleteId) {
      toast.error('Please select an athlete to upload.');
      return;
    }
    if (exportScope === 'athletes' && selectedAthleteIds.length === 0) {
      toast.error('Please select at least one athlete to upload.');
      return;
    }
    if (exportScope === 'team' && !selectedTeamId) {
      toast.error('Please select a team to upload.');
      return;
    }
    setIsUploadingToOneDrive(true);
    try {
      const { files, gymSetCount, activityCount, sessionCount } = await buildPowerBiFiles(
        buildUnifiedExportOptions(),
        {
          id: user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          role: user.role,
        }
      );

      const result = await uploadToOneDrive(oneDriveClientId, files);
      setOneDriveSignedIn(true);
      toast.success(
        `Uploaded ${result.uploadedFiles.length} files to OneDrive /TrainingLog/ · ${sessionCount} sessions · ${gymSetCount + activityCount} rows`
      );
    } catch (error) {
      console.error('OneDrive upload failed:', error);
      const msg = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`OneDrive upload failed: ${msg}`);
    } finally {
      setIsUploadingToOneDrive(false);
      }
    };

    const handleExportJson = async () => {
      if (!user?.id) {
        toast.error('Please log in to export your data.');
        return;
      }
      setIsExportingJson(true);
      try {
        const backup = await exportFullBackup(user.id);
        downloadBackupJson(backup);
        toast.success('Backup exported successfully!');
      } catch (error) {
        console.error('JSON export failed:', error);
        toast.error('JSON export failed.');
      } finally {
        setIsExportingJson(false);
      }
    };

    const { theme, setTheme } = useTheme();
  const { settings: appSettings, updateSetting } = useSettings();

  const [settings, setSettings] = useState<Setting[]>([
    {
      id: 'defaultIncrements',
      label: 'Default Weight Increments',
      type: 'select',
      value: appSettings.defaultWeightIncrements,
      options: [
        { label: '1.0 kg', value: 1.0 },
        { label: '2.5 kg', value: 2.5 },
        { label: '5.0 kg', value: 5.0 }
      ]
    }
  ]);

  // Sync local state with context when appSettings change
  useEffect(() => {
    setSettings(prev => prev.map(setting => {
      if (setting.id === 'defaultIncrements') {
        return { ...setting, value: appSettings.defaultWeightIncrements };
      }
      return setting;
    }));
  }, [appSettings.defaultWeightIncrements]);

  const handleSettingChange = (id: string, value: any) => {
    setSettings(prev => prev.map(setting => 
      setting.id === id ? { ...setting, value } : setting
    ));
    
    // Update the context as well
    if (id === 'defaultIncrements') {
      updateSetting('defaultWeightIncrements', value);
    }
  };

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-bg-primary/70 backdrop-blur-sm z-[100] flex items-start sm:items-center justify-center overflow-y-auto p-4" onClick={onClose}>
      <div className="bg-bg-primary rounded-xl w-full max-w-2xl h-[90vh] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="p-6 border-b border-border">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-text-primary">Settings</h2>
              <button
                onClick={onClose}
                className="p-2 hover:bg-bg-tertiary rounded-lg transition-colors text-text-secondary hover:text-text-primary"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Settings List */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            <div className="space-y-4">
              {/* Theme Setting */}
              <div className="flex items-center justify-between">
                <span className="text-text-primary">Theme</span>
                <select
                  value={theme}
                  onChange={(e) => handleThemeChange(e.target.value as Theme)}
                  className="bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary cursor-pointer"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="system">System</option>
                </select>
              </div>

              {/* User Role Setting */}
              <div className="flex items-center justify-between">
                <div className="flex flex-1 items-center gap-1.5">
                  <div className="font-medium text-text-primary">Role</div>
                  <InfoTip label="About role">
                    Coach access is managed by the app owner.
                  </InfoTip>
                </div>
                <span className="bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border capitalize">
                  {user?.role || 'athlete'}
                </span>
              </div>

              {canAccessCoachWorkspace && <CoachWorkspaceSetting />}

              {/* Progressive Overload Auto-fill Toggle */}
              <div className="flex items-center justify-between py-2">
                <div className="flex flex-1 items-center gap-1.5 pr-4">
                  <div className="font-medium text-text-primary">Progressive Overload Auto-fill</div>
                  <InfoTip label="What progressive overload auto-fill does">
                    Prefills resistance sets with weight, reps, and RPE suggestions from your previous session.
                  </InfoTip>
                </div>
                <button
                  onClick={() => updateSetting('useProgressiveOverload', !appSettings.useProgressiveOverload)}
                  className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${
                    appSettings.useProgressiveOverload ? 'bg-accent-primary' : 'bg-bg-tertiary'
                  }`}
                  aria-label="Toggle progressive overload auto-fill"
                >
                  <div
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-text-inverse transform transition-transform ${
                      appSettings.useProgressiveOverload ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              
              {settings.map((setting) => (
                <div key={setting.id} className="flex items-center justify-between">
                  <span className="text-text-primary">{setting.label}</span>
                  {setting.type === 'switch' ? (
                    <button
                      className={`w-12 h-6 rounded-full transition-colors ${
                        setting.value ? 'bg-accent-primary' : 'bg-bg-tertiary'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-text-inverse transform transition-transform ${
                          setting.value ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  ) : setting.type === 'select' ? (
                    <select
                      value={setting.value}
                      onChange={(e) => handleSettingChange(setting.id, parseFloat(e.target.value))}
                      className="bg-bg-tertiary text-text-primary px-3 py-1 rounded-md"
                    >
                      {setting.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ))}
              
              {/* Export Data Section */}
              <div className="pt-4 border-t border-border space-y-4">
                <h3 className="text-lg font-medium text-text-primary">Export Data</h3>

                {/* Export scope selector - visible to coaches only */}
                {isCoach && (
                  <div className="space-y-2">
                    <label className="text-sm text-text-secondary">Export scope</label>
                    <div className="flex flex-wrap gap-2">
                      {([
                        { key: 'self' as PowerBiExportScope, label: 'My own data' },
                        { key: 'athlete' as PowerBiExportScope, label: 'One athlete' },
                        { key: 'athletes' as PowerBiExportScope, label: 'Selected athletes' },
                        { key: 'team' as PowerBiExportScope, label: 'One team' },
                        { key: 'allCoachAthletes' as PowerBiExportScope, label: 'All athletes I coach' },
                      ] as const).map(({ key, label }) => (
                        <button
                          key={key}
                          onClick={() => setExportScope(key)}
                          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                            exportScope === key
                              ? 'bg-accent-primary text-text-on-accent'
                              : 'bg-bg-tertiary text-text-secondary hover:bg-bg-secondary'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Athlete selector - only when scope === 'athlete' */}
                {isCoach && exportScope === 'athlete' && (
                  <div>
                    <label className="block text-sm text-text-secondary mb-1">Select athlete</label>
                    {isLoadingAthletes ? (
                      <p className="text-sm text-text-secondary">Loading athletes...</p>
                    ) : athletes.length === 0 ? (
                      <p className="text-sm text-text-secondary">No athletes found. Make sure athletes have joined your team.</p>
                    ) : (
                      <select
                        value={selectedAthleteId}
                        onChange={(e) => setSelectedAthleteId(e.target.value)}
                        className="w-full bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary"
                      >
                        {athletes.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {isCoach && exportScope === 'athletes' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-text-secondary">Select athletes</label>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedAthleteIds(athletes.map((athlete) => athlete.id))}
                          className="text-accent-primary hover:text-accent-hover"
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedAthleteIds([])}
                          className="text-text-tertiary hover:text-text-primary"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    {isLoadingAthletes ? (
                      <p className="text-sm text-text-secondary">Loading athletes...</p>
                    ) : athletes.length === 0 ? (
                      <p className="text-sm text-text-secondary">No athletes found. Make sure athletes have joined your team.</p>
                    ) : (
                      <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                        {athletes.map((athlete) => (
                          <label key={athlete.id} className="flex items-center gap-2 text-sm text-text-secondary bg-bg-tertiary border border-border rounded-lg px-3 py-2">
                            <input
                              type="checkbox"
                              checked={selectedAthleteIds.includes(athlete.id)}
                              onChange={() => toggleSelectedAthlete(athlete.id)}
                              className="rounded border-border bg-bg-tertiary text-accent-primary focus:ring-accent-primary"
                            />
                            <span>{athlete.name}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {isCoach && exportScope === 'team' && (
                  <div>
                    <label className="block text-sm text-text-secondary mb-1">Select team</label>
                    {isLoadingAthletes ? (
                      <p className="text-sm text-text-secondary">Loading teams...</p>
                    ) : teams.length === 0 ? (
                      <p className="text-sm text-text-secondary">No teams found. Create a team before exporting by team.</p>
                    ) : (
                      <select
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                        className="w-full bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary"
                      >
                        {teams.map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Date Range - "Export since" for incremental Power BI refreshes */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <label className="text-sm text-text-secondary">Date range</label>
                    <InfoTip label="About export date range">
                      Leave blank or choose All time to include all data. Use a range for incremental Power BI refreshes.
                    </InfoTip>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: 'last7days' as DateRangePreset, label: 'Last 7 days' },
                      { key: 'last30days' as DateRangePreset, label: 'Last 30 days' },
                      { key: 'thisMonth' as DateRangePreset, label: 'This month' },
                      { key: 'lastMonth' as DateRangePreset, label: 'Last month' },
                      { key: 'allTime' as DateRangePreset, label: 'All time' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => handlePresetChange(key)}
                        className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                          dateRange.preset === key
                            ? 'bg-accent-primary text-text-on-accent'
                            : 'bg-bg-tertiary text-text-secondary hover:bg-bg-secondary'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm text-text-secondary mb-1">From date</label>
                      <input
                        type="date"
                        value={formatDateForInput(dateRange.startDate)}
                        onChange={(e) => handleCustomDateChange('startDate', e.target.value)}
                        className="w-full bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-text-secondary mb-1">To date</label>
                      <input
                        type="date"
                        value={formatDateForInput(dateRange.endDate)}
                        onChange={(e) => handleCustomDateChange('endDate', e.target.value)}
                        className="w-full bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Data preview (own data only) */}
                {user?.id && (
                  <div className="rounded-2xl border border-border bg-bg-secondary p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-semibold text-text-primary">Export summary</h4>
                        <InfoTip label="About export summary">
                          Preview of records included in the selected range.
                        </InfoTip>
                      </div>
                      <StatusBadge
                        label={isLoadingPreview ? 'Loading' : exportPreview ? 'Ready' : 'No Data'}
                        tone={isLoadingPreview ? 'info' : exportPreview ? 'success' : 'default'}
                      />
                    </div>
                    {isLoadingPreview ? (
                      <LoadingState label="Loading preview..." variant="spinner" className="p-3" />
                    ) : exportPreview ? (
                      <div className="flex flex-wrap gap-2">
                        <MetricChip label="Sessions" value={exportPreview.sessionCount} tone="accent" />
                        <MetricChip label="Exercises" value={exportPreview.exerciseCount} />
                        <MetricChip label="Sets" value={exportPreview.setCount} />
                      </div>
                    ) : (
                      <EmptyState
                        title="No export data found"
                        illustration="calendar"
                      />
                    )}
                  </div>
                )}

                {/* Power BI Export Button */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportPowerBi}
                    disabled={
                      isPowerBiExporting ||
                      !user?.id ||
                      (exportScope === 'athlete' && !selectedAthleteId) ||
                      (exportScope === 'athletes' && selectedAthleteIds.length === 0) ||
                      (exportScope === 'team' && !selectedTeamId)
                    }
                    className="w-full bg-accent-primary text-text-on-accent py-3 px-4 rounded-md hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    {isPowerBiExporting
                      ? 'Exporting...'
                      : !user?.id
                        ? 'Login Required'
                        : 'Export Data'}
                  </button>
                  <InfoTip label="What Export Data includes">
                    Downloads a ZIP with fact_gym_sets.csv, fact_activity.csv, fact_sessions.csv, fact_wellness.csv, fact_football_load.csv, dim_exercise.csv, dim_athlete.csv and export_meta.json for Power BI.
                  </InfoTip>
                </div>

                {/* OneDrive Upload — coach Power BI refresh, not an athlete download */}
                {isCoach && (
                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-medium text-text-primary">
                      Upload to OneDrive
                      {oneDriveSignedIn && (
                        <StatusBadge status="connected" className="ml-2" />
                      )}
                    </h4>
                    <InfoTip label="About OneDrive upload">
                      Uploads the Power BI CSV model to /TrainingLog/ in OneDrive. Connect Power BI once, then use scheduled refresh in Power BI Service.
                    </InfoTip>
                  </div>

                  {/* Client ID input */}
                  {(showClientIdInput || !oneDriveClientId) ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <label className="block text-xs text-text-secondary">
                          Azure Application (client) ID
                        </label>
                        <InfoTip label="How to get a client ID">
                          In portal.azure.com register a SPA app for Personal Microsoft accounts, add redirect /auth-redirect.html, grant Microsoft Graph Files.ReadWrite, then paste the Application (client) ID here.
                        </InfoTip>
                      </div>
                      <input
                        type="text"
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        defaultValue={oneDriveClientId}
                        onBlur={(e) => handleSaveClientId(e.target.value)}
                        className="w-full bg-bg-tertiary text-text-primary px-3 py-2 rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-accent-primary text-sm font-mono"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <span>Client ID: <code className="font-mono">{oneDriveClientId.slice(0, 8)}...</code></span>
                      <button
                        onClick={() => setShowClientIdInput(true)}
                        className="text-accent-primary hover:underline"
                      >
                        Change
                      </button>
                      {oneDriveSignedIn && (
                        <button
                          onClick={handleSignOutOneDrive}
                          className="text-error-text hover:underline ml-auto"
                        >
                          Sign out
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    onClick={handleUploadToOneDrive}
                    disabled={
                      isUploadingToOneDrive ||
                      !user?.id ||
                      (exportScope === 'athlete' && !selectedAthleteId) ||
                      (exportScope === 'athletes' && selectedAthleteIds.length === 0) ||
                      (exportScope === 'team' && !selectedTeamId)
                    }
                    className="w-full bg-status-info text-text-on-accent py-3 px-4 rounded-md hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    {isUploadingToOneDrive
                      ? 'Uploading to OneDrive...'
                      : !user?.id
                        ? 'Login Required'
                        : 'Upload to OneDrive (Power BI Auto-Refresh)'}
                  </button>
                </div>
                )}

                {/* JSON Backup Export */}
                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-medium text-text-primary">Complete Backup (JSON)</h4>
                    <InfoTip label="About JSON backup">
                      Exports exercises, programs, and settings as JSON for backup and restore.
                    </InfoTip>
                  </div>
                  <button
                    onClick={handleExportJson}
                    disabled={isExportingJson || !user?.id}
                    className="w-full bg-accent-primary text-text-on-accent py-3 px-4 rounded-md hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isExportingJson ? 'Exporting JSON...' : !user?.id ? 'Login Required' : 'Export as JSON'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-border">
            <div className="text-sm text-text-secondary text-center">
              App Version 1.0.0
            </div>
          </div>
      </div>
    </div>
  );
};

export default Settings;

