import React, { useState, useCallback } from 'react';
import { Program, ProgramSession } from '@/types/program';
import { normalizeActivityType } from '@/types/activityLog';
import { formatPrescription } from '@/utils/prescriptionUtils';
import SessionBuilder from './SessionBuilder';
import { PencilIcon, TrashIcon, ChevronDownIcon, ArrowLeftIcon, DuplicateIcon, ShareIcon } from '@heroicons/react/outline';
import ShareProgramDialog from './ShareProgramDialog';
import ShareSessionDialog from './ShareSessionDialog';
import { usePrograms } from '@/context/ProgramsContext';
import { createSession, deleteSession } from '@/services/programService';
import { auth } from '@/services/firebase/config';
import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import SideMenu from '@/components/SideMenu';
import { ActivityBadge, Button, EmptyState, MetricChip, StickyBottomActions } from '@/components/ui';
import toast from 'react-hot-toast';
import { isShoulderRehabProgram } from '@/data/programs/shoulderRehab3Week';
import { isShoulderSlingRehabProgram } from '@/data/programs/shoulderSlingRehab';
import { importProgramSessionToDate } from '@/services/programSessionImport';
import { RehabRulesNotice, RehabSessionExtras, SymmetryPanel } from '@/features/programs/rehab/ShoulderRehabPanels';
import { useRehabProgress } from '@/features/programs/rehab/useRehabProgress';
import { rehabSessionKey } from '@/utils/shoulderRehab';
import { RehabSessionNotice } from '@/types/rehabProgress';
import { useWorkspace } from '@/features/coach-shell/useWorkspace';

interface Props {
  program: Program;
  onBack: () => void;
  onUpdate: (updated: Program) => void;
  selectionMode?: boolean;
}

const DETAIL_TOGGLE_LENGTH = 180;

const CollapsibleDetail: React.FC<{ text: string; className: string }> = ({ text, className }) => {
  const [open, setOpen] = useState(false);

  if (text.length <= DETAIL_TOGGLE_LENGTH) {
    return <p className={className}>{text}</p>;
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-accent-primary sm:text-sm"
        aria-expanded={false}
      >
        Show details
        <ChevronDownIcon className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div>
      <p className={className}>{text}</p>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-accent-primary sm:text-sm"
        aria-expanded={true}
      >
        Hide details
        <ChevronDownIcon className="h-4 w-4 rotate-180" />
      </button>
    </div>
  );
};

const ProgramDetail: React.FC<Props> = ({ program, onBack, onUpdate, selectionMode = false }) => {
  const navigate = useNavigate();
  const workspace = useWorkspace();
  const athleteMode = workspace === 'athlete';
  const sessions: ProgramSession[] = program.sessions ?? [];
  const [showSessionBuilder, setShowSessionBuilder] = useState(false);
  const [editingSession, setEditingSession] = useState<ProgramSession | null>(null);
  const [expandedSessions, setExpandedSessions] = useState<string[]>([]);
  const [, setIsLoading] = useState(false);
  const [isDeletingProgram, setIsDeletingProgram] = useState(false);
  const [editingProgram, setEditingProgram] = useState(false);
  const [tempName, setTempName] = useState(program.name);
  const [tempDescription, setTempDescription] = useState(program.description || '');
  const [duplicatingSessionId, setDuplicatingSessionId] = useState<string | null>(null);
  const [showSideMenu, setShowSideMenu] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [sharingSession, setSharingSession] = useState<ProgramSession | null>(null);
  const [loggingSessionId, setLoggingSessionId] = useState<string | null>(null);
  const shoulderRehab = isShoulderRehabProgram(program);
  const slingRehab = isShoulderSlingRehabProgram(program);
  const rehabActive = shoulderRehab || slingRehab;
  const canManageProgram = !selectionMode && !athleteMode;
  const rehab = useRehabProgress(program.id, shoulderRehab);
  const { updateSessionInProgram: updateSession, deleteProgram, updateProgram, duplicateSession } = usePrograms();
  const totalExercises = sessions.reduce((count, session) => count + (session.exercises?.length || 0), 0);
  const guidedExercises = sessions.reduce((count, session) => (
    count + (session.exercises || []).filter((exercise) => (
      (!!exercise.prescription && exercise.instructionMode === 'structured') ||
      (!!exercise.instructions && exercise.instructionMode === 'freeform')
    )).length
  ), 0);

  React.useEffect(() => {
    // Set a timeout to show loading state for maximum 2 seconds
    let timeoutId: NodeJS.Timeout;
    
    if (sessions.length === 0) {
      setIsLoading(true);
      timeoutId = setTimeout(() => {
        setIsLoading(false);
      }, 2000);
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [sessions.length]);

  const toggleSession = useCallback((sessionId: string) => {
    setExpandedSessions(prev => 
      prev.includes(sessionId) 
        ? prev.filter(id => id !== sessionId)
        : [...prev, sessionId]
    );
  }, []);

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    if (window.confirm('Are you sure you want to delete this session?')) {
      try {
        console.log('[ProgramDetail] Deleting session:', sessionId);
        // Delete from Firestore first
        await deleteSession(program.id, sessionId);
        console.log('[ProgramDetail] Session deleted from Firestore');
        
        // Update local state
        const updatedSessions = sessions.filter(s => s.id !== sessionId);
        onUpdate({ ...program, sessions: updatedSessions });
        console.log('[ProgramDetail] Local state updated after session deletion');
      } catch (error) {
        console.error('Error deleting session:', error);
        alert(error instanceof Error ? error.message : 'Failed to delete session. Please try again.');
      }
    }
  }, [program, sessions, onUpdate]);

  const handleDuplicateSession = useCallback(async (sessionId: string, _sessionName: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent session expansion toggle
    
    setDuplicatingSessionId(sessionId);
    
    try {
      await duplicateSession(program.id, sessionId);
      
      // The duplicateSession in context will refresh programs, 
      // but we need to get the updated program to update local state
      // For now, we'll just trigger a re-render via the context refresh
      // The parent component should handle the program update
    } catch (error) {
      console.error('Error duplicating session:', error);
      alert(error instanceof Error ? error.message : 'Failed to duplicate session. Please try again.');
    } finally {
      setDuplicatingSessionId(null);
    }
  }, [program.id, duplicateSession]);

  const handleDeleteProgram = async () => {
    if (window.confirm(`Are you sure you want to delete the program "${program.name}"? This will delete all sessions and exercises. This action cannot be undone.`)) {
      setIsDeletingProgram(true);
      
      try {
        await deleteProgram(program.id);
        // Navigate back to programs list after successful deletion
        onBack();
      } catch (error) {
        console.error('[ProgramDetail] Error deleting program:', error);
        alert(error instanceof Error ? error.message : 'Failed to delete program. Please try again.');
      } finally {
        setIsDeletingProgram(false);
      }
    }
  };

  const handleProgramEdit = () => {
    setEditingProgram(true);
    setTempName(program.name);
    setTempDescription(program.description || '');
  };

  const handleSaveProgramEdit = async () => {
    if (!tempName.trim()) {
      alert('Program name cannot be empty');
      return;
    }

    try {
      const programToUpdate: Program = {
        ...program,
        name: tempName.trim(),
        description: tempDescription.trim(),
        updatedAt: new Date().toISOString()
      };
      
      await updateProgram(program.id, programToUpdate);
      onUpdate(programToUpdate);
      setEditingProgram(false);
    } catch (error) {
      console.error('[ProgramDetail] Error updating program:', error);
      alert(error instanceof Error ? error.message : 'Failed to update program. Please try again.');
    }
  };

  const handleCancelProgramEdit = () => {
    setEditingProgram(false);
    setTempName(program.name);
    setTempDescription(program.description || '');
  };

  const handleSessionEdit = (session: ProgramSession) => {
    setEditingSession(session);
    setShowSessionBuilder(true);
  };

  const handleSessionBuilderSave = async (sessionData: Omit<ProgramSession, 'userId'>) => {
    console.log('[ProgramDetail] handleSessionBuilderSave called with sessionData:', {
      name: sessionData.name,
      exerciseCount: sessionData.exercises?.length,
      exercises: sessionData.exercises
    });
    
    try {
      setIsLoading(true);
      
      if (editingSession) {
        // Update existing session
        const updatedSession = {
          ...sessionData,
          id: editingSession.id,
          userId: editingSession.userId
        };
        
        console.log('[ProgramDetail] Updating session with payload:', {
          id: updatedSession.id,
          name: updatedSession.name,
          exerciseCount: updatedSession.exercises?.length || 0,
          supersetCount: updatedSession.supersets?.length || 0,
          exerciseOrderCount: updatedSession.exerciseOrder?.length || 0
        });
        await updateSession(program.id, editingSession.id, updatedSession);
        
        // Update local state
        const updatedSessions = sessions.map(s => 
          s.id === editingSession.id ? updatedSession : s
        );
        onUpdate({ ...program, sessions: updatedSessions });
      } else {
        // Create new session - use the existing logic from handleSaveSession
        const user = await import('firebase/auth').then(auth => auth.getAuth().currentUser);
        if (!user) throw new Error('User must be logged in');
        
        const session = {
          ...sessionData,
          userId: user.uid
        };
        
        const nextOrder = Math.max(...sessions.map(s => s.order ?? 0), 0) + 1;
        const sessionToCreate = {
          ...session,
          exercises: session.exercises.map(ex => ({
            ...ex,
            id: ex.id || undefined
          })),
          order: nextOrder
        };
        
        console.log('[ProgramDetail] Creating new session with data:', {
          name: sessionToCreate.name,
          exerciseCount: sessionToCreate.exercises.length,
          sampleExercise: sessionToCreate.exercises[0]
        });
        console.log('[ProgramDetail] Full sessionToCreate:', JSON.stringify(sessionToCreate, null, 2));
        
        const newSessionId = await createSession(program.id, sessionToCreate);
        const newSession = {
          ...session,
          id: newSessionId,
          order: nextOrder
        };
        
        const updatedSessions = [...sessions, newSession]
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          
        onUpdate({ ...program, sessions: updatedSessions });
        
        if (!expandedSessions.includes(newSession.id)) {
          setExpandedSessions(prev => [...prev, newSession.id]);
        }
      }
      
      setShowSessionBuilder(false);
      setEditingSession(null);
    } catch (error) {
      console.error('[ProgramDetail] Error saving session:', error);
      alert(error instanceof Error ? error.message : 'Failed to save session. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const openRehabLog = (session: ProgramSession) => {
    const sessionKey = rehabSessionKey(session);
    if (!sessionKey) return;
    const notice: RehabSessionNotice = {
      programId: program.id,
      sessionKey,
      sessionName: session.name,
      rules: program.rules ?? [],
      stopSigns: program.stopSigns ?? '',
    };
    navigate('/', { state: { rehabSessionNotice: notice } });
  };

  const handleLogSessionToToday = async (session: ProgramSession) => {
    const userId = auth.currentUser?.uid;
    if (!userId) {
      toast.error('You need to be logged in to log this session');
      return;
    }

    setLoggingSessionId(session.id);
    try {
      const count = await importProgramSessionToDate(userId, program, session, new Date());
      toast.success(`Added ${count} exercises to today's log`);
      setExpandedSessions((prev) => (prev.includes(session.id) ? prev : [...prev, session.id]));
      if (athleteMode) {
        navigate('/');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not log this session');
    } finally {
      setLoggingSessionId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <div className="fixed inset-0 bg-bg-primary text-text-primary flex flex-col z-40">
      {/* Top Bar with Menu and Logout */}
      <div className="bg-bg-primary px-4 py-2 border-b border-border flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm text-text-tertiary min-w-0 flex-1">
            <button 
              onClick={() => setShowSideMenu(true)}
              className="p-1 hover:bg-hover-overlay rounded-lg transition-colors flex-shrink-0"
              aria-label="Open Menu"
            >
              <svg className="w-5 h-5 text-text-tertiary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <button onClick={onBack} className="hover:text-text-primary transition-colors flex-shrink-0">
              Programs
            </button>
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span className="text-text-primary truncate">{program.name}</span>
          </div>
          {!athleteMode && (
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 bg-status-error hover:opacity-90 text-text-on-accent text-sm rounded-lg transition-colors flex-shrink-0"
            >
              Logout
            </button>
          )}
        </div>
      </div>

      {/* Header */}
      <header className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-border bg-bg-secondary/95 p-3 shadow-lg backdrop-blur sm:p-4">
        <div className="flex items-start space-x-2 sm:space-x-3 flex-1 min-w-0">
          <button
            onClick={onBack}
            className="p-1.5 sm:p-2 hover:bg-hover-overlay rounded-xl transition-all duration-200 flex-shrink-0"
            aria-label="Back to programs"
          >
            <ArrowLeftIcon className="w-4 h-4 sm:w-5 sm:h-5 text-text-secondary" />
          </button>
          <div className="flex-1 min-w-0">
            {editingProgram ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  className="w-full text-xl font-semibold bg-bg-tertiary text-text-primary rounded-lg px-3 py-1 border border-border focus:border-accent-primary focus:outline-none"
                  autoFocus
                />
                <input
                  type="text"
                  value={tempDescription}
                  onChange={(e) => setTempDescription(e.target.value)}
                  placeholder="Program description (optional)"
                  className="w-full text-sm bg-bg-tertiary text-text-secondary rounded-lg px-3 py-1 border border-border focus:border-accent-primary focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-text-primary break-words">{program.name}</h1>
                {program.description && (
                  <div className="mt-1">
                    <CollapsibleDetail
                      text={program.description}
                      className="text-xs text-text-tertiary break-words sm:text-sm"
                    />
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <MetricChip label="Sessions" value={sessions.length} tone="accent" />
                  <MetricChip label="Exercises" value={totalExercises} />
                  {guidedExercises > 0 && <MetricChip label="Guided" value={guidedExercises} tone="info" />}
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Quick Actions */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {canManageProgram && (
            <>
              {editingProgram ? (
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={handleSaveProgramEdit}
                    className="p-1.5 sm:p-2.5 hover:bg-success-bg rounded-xl transition-all duration-200 text-success-text"
                    title="Save changes"
                    aria-label="Save changes"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </button>
                  <button
                    onClick={handleCancelProgramEdit}
                    className="p-1.5 sm:p-2.5 hover:bg-error-bg rounded-xl transition-all duration-200 text-error-text"
                    title="Cancel edit"
                    aria-label="Cancel edit"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={() => setShowShareDialog(true)}
                    className="p-1.5 sm:p-2.5 hover:bg-success-bg rounded-xl transition-all duration-200 text-success-text"
                    title="Share program"
                    aria-label={`Share program ${program.name}`}
                  >
                    <ShareIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <button
                    onClick={handleProgramEdit}
                    className="p-1.5 sm:p-2.5 hover:bg-info-bg rounded-xl transition-all duration-200 text-info-text"
                    title="Edit program"
                    aria-label={`Edit program ${program.name}`}
                  >
                    <PencilIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <button
                    onClick={handleDeleteProgram}
                    disabled={isDeletingProgram}
                    className="p-1.5 sm:p-2.5 hover:bg-error-bg rounded-xl transition-all duration-200 text-error-text disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete program"
                    aria-label={`Delete program ${program.name}`}
                  >
                    {isDeletingProgram ? (
                      <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-error-text border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <TrashIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto overscroll-contain p-4 min-h-0">
        <div className="space-y-3 max-w-4xl mx-auto">
        {rehabActive && (
          <div className="space-y-3">
            <RehabRulesNotice rules={program.rules} stopSigns={program.stopSigns} />
            {shoulderRehab && rehab.progress && (
              <SymmetryPanel tests={rehab.progress.symmetryTests} onAdd={rehab.addSymmetryTest} />
            )}
          </div>
        )}
        {sessions.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-bg-secondary">
          {sessions.map((session, sessionIndex) => (
              <div key={session.id} className={sessionIndex > 0 ? 'border-t border-border' : ''}>
              {/* Session Header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleSession(session.id)}
                  className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                  aria-expanded={expandedSessions.includes(session.id)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-text-primary">{session.name}</h3>
                    <span className="text-xs text-text-secondary">
                      {session.exercises.length} exercises
                    </span>
                    {session.isWarmupSession && (
                      <span className="rounded-md bg-info-bg px-1.5 py-0.5 text-xs font-medium text-info-text">
                        Warm-up
                      </span>
                    )}
                    {rehabActive && session.sessionsPerWeek ? (
                      <span className="text-xs text-text-tertiary">
                        {session.sessionsPerWeek}× / week
                      </span>
                    ) : null}
                  </div>
                </button>
                
                <div className="flex flex-shrink-0 items-center gap-0.5">
                  {athleteMode && !selectionMode && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => { void handleLogSessionToToday(session); }}
                      isLoading={loggingSessionId === session.id}
                      className="mr-1"
                    >
                      Log to Today
                    </Button>
                  )}
                  {canManageProgram && (
                    <>
                      <button
                        onClick={() => setSharingSession(session)}
                        className="min-h-[40px] min-w-[40px] rounded-lg p-2 text-text-tertiary transition-colors hover:bg-bg-tertiary hover:text-success-text"
                        title="Share session"
                        aria-label="Share session"
                      >
                        <ShareIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleDuplicateSession(session.id, session.name, e)}
                        disabled={duplicatingSessionId === session.id}
                        className="min-h-[40px] min-w-[40px] rounded-lg p-2 text-text-tertiary transition-colors hover:bg-bg-tertiary hover:text-accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                        title="Duplicate session"
                        aria-label="Duplicate session"
                      >
                        {duplicatingSessionId === session.id ? (
                          <div className="w-4 h-4 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <DuplicateIcon className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleSessionEdit(session)}
                        className="min-h-[40px] min-w-[40px] rounded-lg p-2 text-text-tertiary transition-colors hover:bg-bg-tertiary hover:text-accent-primary"
                        title="Edit session"
                        aria-label="Edit session"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteSession(session.id)}
                        className="min-h-[40px] min-w-[40px] rounded-lg p-2 text-text-tertiary transition-colors hover:bg-error-bg hover:text-error-text"
                        title="Delete session"
                        aria-label="Delete session"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => toggleSession(session.id)}
                    className="min-h-[40px] min-w-[40px] rounded-lg p-2 transition-colors hover:bg-bg-tertiary"
                    title={expandedSessions.includes(session.id) ? "Collapse session" : "Expand session"}
                    aria-label={expandedSessions.includes(session.id) ? "Collapse session" : "Expand session"}
                  >
                    <ChevronDownIcon
                      className={`w-4 h-4 text-text-tertiary transition-transform duration-200 ${
                        expandedSessions.includes(session.id) ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Session Content */}
              {expandedSessions.includes(session.id) && (
                <div className="border-t border-border bg-bg-primary/40">
                  {session.notes && !(((shoulderRehab && rehab.progress) || slingRehab) && rehabSessionKey(session)) ? (
                    <div className="border-b border-border/70 px-4 py-3">
                      <CollapsibleDetail
                        text={session.notes}
                        className="whitespace-pre-wrap text-sm text-text-secondary"
                      />
                    </div>
                  ) : null}
                  {(shoulderRehab && rehab.progress) || slingRehab ? (
                    <RehabSessionExtras
                      program={program}
                      session={session}
                      painLogs={rehab.progress?.painLogs ?? []}
                      logging={loggingSessionId === session.id}
                      onSavePain={rehab.addPainLog}
                      onSaveMorning={rehab.setNextMorningPain}
                      onLogSession={() => { void handleLogSessionToToday(session); }}
                      onOpenLog={() => openRehabLog(session)}
                    />
                  ) : null}
                  {shoulderRehab && !rehab.loading && !rehab.progress ? (
                    <div className="flex flex-wrap gap-2 px-3 py-3">
                      <Button type="button" size="sm" onClick={() => { void handleLogSessionToToday(session); }} isLoading={loggingSessionId === session.id}>
                        Log session
                      </Button>
                    </div>
                  ) : null}
                  {session.exercises.map((exercise, index) => (
                    <div 
                      key={exercise.id}
                      className={`grid grid-cols-[28px_1fr_auto] items-start gap-2 px-4 py-2.5 ${
                        index !== session.exercises.length - 1 ? 'border-b border-border/70' : ''
                      }`}
                    >
                      <span className="pt-0.5 text-xs font-bold text-accent-primary">{index + 1}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-text-primary">{exercise.name}</h4>
                          <ActivityBadge activityType={exercise.activityType} />
                        </div>
                        {exercise.prescription && exercise.instructionMode === 'structured' ? (
                          <div className="mt-0.5 text-sm text-text-secondary">
                            {formatPrescription(exercise.prescription, normalizeActivityType(exercise.activityType))}
                          </div>
                        ) : exercise.instructions && exercise.instructionMode === 'freeform' ? (
                          <div className="mt-0.5 text-sm italic text-text-secondary">
                            {exercise.instructions}
                          </div>
                        ) : (
                          <div className="mt-0.5 text-sm text-text-tertiary">
                            Sets logged during workout
                          </div>
                        )}
                        {exercise.notes && (
                          <div className="mt-1">
                            <CollapsibleDetail
                              text={exercise.notes}
                              className="whitespace-pre-wrap text-xs text-text-tertiary"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-bg-secondary">
            <EmptyState
              illustration="workout"
              title="No sessions yet"
            />
          </div>
        )}
        
        {canManageProgram && (
          <StickyBottomActions>
            <Button
              onClick={() => {
                setEditingSession(null);
                setShowSessionBuilder(true);
              }} 
              fullWidth
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add New Session
            </Button>
          </StickyBottomActions>
        )}
        </div>
      </main>

      {/* Session Builder Modal */}
      {showSessionBuilder && (
        <SessionBuilder
          onClose={() => {
            setShowSessionBuilder(false);
            setEditingSession(null);
          }}
          onSave={handleSessionBuilderSave}
          initialSession={editingSession || undefined}
        />
      )}

      {/* Side Menu */}
      <SideMenu
        isOpen={showSideMenu}
        onClose={() => setShowSideMenu(false)}
        onNavigateToday={() => navigate('/')}
        onOpenProfile={() => navigate('/profile')}
      />

      {/* Share Program Dialog */}
      {showShareDialog && (
        <ShareProgramDialog
          programId={program.id}
          programName={program.name}
          onClose={() => setShowShareDialog(false)}
          onSuccess={() => {
            // Optionally refresh or show success message
            console.log('Program shared successfully');
          }}
        />
      )}

      {/* Share Session Dialog */}
      {sharingSession && (
        <ShareSessionDialog
          session={sharingSession}
          sourceProgramId={program.id}
          sourceProgramName={program.name}
          onClose={() => setSharingSession(null)}
          onSuccess={() => {
            console.log('Session shared successfully');
          }}
        />
      )}
    </div>
  );
};

export default ProgramDetail;

