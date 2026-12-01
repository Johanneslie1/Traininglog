const ONBOARDING_DISMISSED_KEY = 'athlete_onboarding_dismissed';
const ONBOARDING_PENDING_KEY = 'athlete_onboarding_pending';

export function markAthleteOnboardingPending(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONBOARDING_PENDING_KEY, 'true');
  } catch {
    // Ignore storage failures (private mode, quota, etc.)
  }
}

export function isAthleteOnboardingPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true') {
      return false;
    }
    return window.localStorage.getItem(ONBOARDING_PENDING_KEY) === 'true';
  } catch {
    return false;
  }
}

export function dismissAthleteOnboarding(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true');
    window.localStorage.removeItem(ONBOARDING_PENDING_KEY);
  } catch {
    // Ignore storage failures
  }
}
