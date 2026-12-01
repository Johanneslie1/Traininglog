import {
  dismissAthleteOnboarding,
  isAthleteOnboardingPending,
  markAthleteOnboardingPending,
} from '@/utils/athleteOnboarding';

describe('athleteOnboarding storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('marks onboarding pending after registration', () => {
    expect(isAthleteOnboardingPending()).toBe(false);
    markAthleteOnboardingPending();
    expect(isAthleteOnboardingPending()).toBe(true);
  });

  it('stops showing after dismiss', () => {
    markAthleteOnboardingPending();
    dismissAthleteOnboarding();
    expect(isAthleteOnboardingPending()).toBe(false);
  });
});
