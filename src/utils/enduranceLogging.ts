import { ActivityType } from '@/types/activityTypes';
import type { Exercise } from '@/types/exercise';
import type { ExerciseSet } from '@/types/sets';

export interface EnduranceLogFields {
  duration: boolean;
  distance: boolean;
  rpe: boolean;
  calories: boolean;
  heartRate: boolean;
  zones: boolean;
  pace: boolean;
  elevation: boolean;
  power: boolean;
  cadence: boolean;
  cadenceLabel: string;
  incline: boolean;
  floors: boolean;
  intensity: boolean;
  rest: boolean;
}

const INTERVAL_NAME = /\b(intervals?|repeats|pyramid|ladder|emom|power 10s|sprints?)\b/i;

const flag = (value: boolean | undefined, fallback: boolean): boolean =>
  value === undefined ? fallback : value;

export function isEnduranceIntervalSession(exercise: { interval?: boolean; name?: string }): boolean {
  if (exercise.interval === true) return true;
  if (exercise.interval === false) return false;
  return INTERVAL_NAME.test(exercise.name || '');
}

export function cadenceLabelForCategory(category?: string): string {
  const normalized = (category || '').toLowerCase();
  if (normalized === 'rowing' || normalized === 'swimming' || normalized === 'aquatics') {
    return 'Stroke rate (spm)';
  }
  if (normalized === 'cycling') return 'Cadence (rpm)';
  return 'Cadence';
}

export function enduranceLogFields(
  exercise: Pick<Exercise, 'name' | 'category' | 'metrics' | 'interval'>
): EnduranceLogFields {
  const metrics = exercise.metrics || {};
  const category = (exercise.category || '').toLowerCase();
  const distance = flag(metrics.trackDistance, true);
  const heartRate = flag(metrics.trackHeartRate, true);

  return {
    duration: flag(metrics.trackTime, true) && flag(metrics.trackDuration, true),
    distance,
    rpe: flag(metrics.trackRPE, true),
    calories: flag(metrics.trackCalories, true),
    heartRate,
    zones: heartRate && flag(metrics.trackHrZones, true),
    pace: distance && flag(metrics.trackPace, true),
    elevation: metrics.trackElevation === true,
    power: metrics.trackPower === true,
    cadence: metrics.trackCadence === true || category === 'rowing',
    cadenceLabel: cadenceLabelForCategory(category),
    incline: metrics.trackIncline === true,
    floors: metrics.trackFloors === true,
    intensity: metrics.trackIntensity === true,
    rest: metrics.trackRest === true || isEnduranceIntervalSession(exercise),
  };
}

export function formatLoggedDistance(meters?: number): string {
  if (typeof meters !== 'number' || !(meters > 0)) return '';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const kilometers = Math.round((meters / 1000) * 100) / 100;
  return `${kilometers} km`;
}

export function formatEndurancePace(
  durationSeconds?: number,
  distanceMeters?: number,
  category?: string
): string | undefined {
  if (typeof durationSeconds !== 'number' || typeof distanceMeters !== 'number') return undefined;
  if (!(durationSeconds > 0) || !(distanceMeters > 0)) return undefined;

  const swimming = category === 'swimming' || category === 'aquatics';
  const units = swimming ? distanceMeters / 100 : distanceMeters / 1000;
  if (!(units > 0)) return undefined;

  const totalSeconds = Math.round(durationSeconds / units);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const clock = `${minutes}:${String(seconds).padStart(2, '0')}`;
  return swimming ? `${clock}/100m` : `${clock}/km`;
}

const STAMPED_ACTIVITY_TYPES = new Set<ActivityType>([
  ActivityType.ENDURANCE,
  ActivityType.SPORT,
  ActivityType.OTHER,
]);

/** Mark a set written by the logger so short efforts stay seconds and meters. */
export function stampLoggedUnits(
  set: ExerciseSet,
  activityType: ActivityType,
  category?: string
): ExerciseSet {
  if (!STAMPED_ACTIVITY_TYPES.has(activityType)) return set;

  const next: ExerciseSet = {
    ...set,
    durationUnit: 's',
    distanceUnit: 'm',
  };

  if (activityType === ActivityType.ENDURANCE) {
    const pace = formatEndurancePace(set.duration, set.distance, category);
    if (pace) next.pace = pace;
  }

  return next;
}
