import React from 'react';
import { useNavigate } from 'react-router-dom';
import { dismissAthleteOnboarding } from '@/utils/athleteOnboarding';

interface AthleteGettingStartedCardProps {
  onDismiss: () => void;
  onLogWorkout: () => void;
}

const AthleteGettingStartedCard: React.FC<AthleteGettingStartedCardProps> = ({
  onDismiss,
  onLogWorkout,
}) => {
  const navigate = useNavigate();

  const handleDismiss = () => {
    dismissAthleteOnboarding();
    onDismiss();
  };

  return (
    <section
      aria-label="Getting started"
      className="rounded-2xl border border-border bg-bg-secondary p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-text-primary">Getting started</h2>
        <button
          type="button"
          onClick={handleDismiss}
          className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-text-tertiary hover:bg-bg-tertiary hover:text-text-secondary"
          aria-label="Dismiss getting started"
        >
          Dismiss
        </button>
      </div>

      <ol className="mt-4 space-y-3">
        <li className="flex flex-col gap-2 rounded-xl border border-border bg-bg-primary p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-text-primary">1. Join your team</p>
          <button
            type="button"
            onClick={() => navigate('/join')}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-3 py-2 text-sm font-medium text-text-primary hover:bg-bg-tertiary"
          >
            Enter invite code
          </button>
        </li>

        <li className="flex flex-col gap-2 rounded-xl border border-border bg-bg-primary p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-text-primary">2. Log your first workout</p>
          <button
            type="button"
            onClick={onLogWorkout}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-accent-primary px-3 py-2 text-sm font-semibold text-text-on-accent hover:bg-accent-hover"
          >
            Log exercise
          </button>
        </li>

        <li className="flex flex-col gap-2 rounded-xl border border-border bg-bg-primary p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-text-primary">3. Log practice or game load</p>
          <button
            type="button"
            onClick={() => navigate('/sports')}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-3 py-2 text-sm font-medium text-text-primary hover:bg-bg-tertiary"
          >
            Open Sports
          </button>
        </li>
      </ol>
    </section>
  );
};

export default AthleteGettingStartedCard;
