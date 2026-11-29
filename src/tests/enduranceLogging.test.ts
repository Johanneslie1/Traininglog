import { ActivityType } from '@/types/activityTypes';
import {
  resolveLoggedDistanceMeters,
  resolveLoggedDurationSeconds,
} from '@/utils/activityFieldContract';
import { applyFilters, collectFacets, enduranceSportLabel, enrich } from '@/utils/enduranceFilters';
import {
  enduranceLogFields,
  formatEndurancePace,
  isEnduranceIntervalSession,
  stampLoggedUnits,
} from '@/utils/enduranceLogging';

describe('endurance logging fields', () => {
  it('hides distance and effort when the exercise turns them off, and shows power when asked', () => {
    const fields = enduranceLogFields({
      name: 'Erg Bike',
      category: 'cycling',
      metrics: { trackDistance: true, trackRPE: true, trackPower: true, trackElevation: false },
    });

    expect(fields.power).toBe(true);
    expect(fields.elevation).toBe(false);
    expect(fields.heartRate).toBe(true);
    expect(fields.cadence).toBe(false);
  });

  it('treats repeats, intervals, and sprints as interval sessions', () => {
    expect(isEnduranceIntervalSession({ name: 'Hill Repeats Run' })).toBe(true);
    expect(isEnduranceIntervalSession({ name: 'Tempo Run' })).toBe(false);
    expect(isEnduranceIntervalSession({ name: 'Steady Row', interval: false })).toBe(false);
    expect(enduranceLogFields({ name: 'Swim Intervals', category: 'swimming' }).rest).toBe(true);
    expect(enduranceLogFields({ name: 'Row Erg Steady State', category: 'rowing' }).cadence).toBe(true);
  });

  it('formats swim pace per 100 m and ride pace per km', () => {
    expect(formatEndurancePace(90, 100, 'swimming')).toBe('1:30/100m');
    expect(formatEndurancePace(1500, 5000, 'running')).toBe('5:00/km');
  });

  it('stamps new logs as seconds and meters, including a 45 second interval', () => {
    const stamped = stampLoggedUnits(
      { weight: 0, reps: 0, duration: 45, distance: 25 },
      ActivityType.ENDURANCE,
      'swimming'
    );

    expect(stamped.durationUnit).toBe('s');
    expect(stamped.distanceUnit).toBe('m');
    expect(resolveLoggedDurationSeconds(stamped, ActivityType.ENDURANCE)).toBe(45);
    expect(resolveLoggedDistanceMeters(stamped, ActivityType.ENDURANCE)).toBe(25);
    expect(stamped.pace).toBe('3:00/100m');
  });

  it('still reads old minute and kilometer values that have no unit stamp', () => {
    expect(resolveLoggedDurationSeconds({ duration: 45 }, ActivityType.ENDURANCE)).toBe(2700);
    expect(resolveLoggedDistanceMeters({ distance: 5 }, ActivityType.ENDURANCE)).toBe(5000);
    expect(resolveLoggedDurationSeconds({ holdTime: 15 }, ActivityType.ENDURANCE)).toBe(15);
  });
});

describe('endurance catalog filters', () => {
  const catalog = enrich([
    { name: 'Jogging', category: 'running', description: 'Easy aerobic run', instructions: ['Stay conversational'] },
    { name: 'Indoor Bike', category: 'cycling', environment: 'indoor' },
    { name: 'Pool Laps Easy', category: 'swimming', environment: 'pool' },
  ]);

  it('groups pool swimming with swimming and matches a sport search', () => {
    expect(enduranceSportLabel('aquatics')).toBe('Swimming');
    expect(collectFacets(catalog).type).toEqual(new Set(['Running', 'Cycling', 'Swimming']));
    expect(applyFilters(catalog, { search: 'running' }).map((exercise) => exercise.name)).toEqual(['Jogging']);
    expect(applyFilters(catalog, { type: new Set(['Swimming']) }).map((exercise) => exercise.name)).toEqual(['Pool Laps Easy']);
  });
});
