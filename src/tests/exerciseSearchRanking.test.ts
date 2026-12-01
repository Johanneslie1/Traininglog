import {
  compareExercisesForPicker,
  isCommonExerciseSuggestion,
  isObscureCatalogName,
  rankExercisesForPicker,
} from '@/utils/exerciseSearchRanking';
import { uniqueProgramsByName } from '@/utils/programListUtils';
import { Program } from '@/types/program';

describe('exerciseSearchRanking', () => {
  it('flags branded catalog names as obscure', () => {
    expect(isObscureCatalogName('Holman Squat Jump')).toBe(true);
    expect(isObscureCatalogName('FYR2 Kettlebell Goblet Squat')).toBe(true);
    expect(isObscureCatalogName('Barbell Back Squat - Gethin Variation')).toBe(true);
    expect(isObscureCatalogName('Squats')).toBe(false);
    expect(isObscureCatalogName('Goblet Squat')).toBe(false);
  });

  it('treats curated ids as common suggestions', () => {
    expect(isCommonExerciseSuggestion({ id: 'squat-1', name: 'Squats' })).toBe(true);
    expect(isCommonExerciseSuggestion({
      id: 'resistance-legacy-holman-squat',
      name: 'Holman Squat Jump',
    })).toBe(false);
  });

  it('ranks exact and common lifts ahead of obscure variants', () => {
    const ranked = rankExercisesForPicker([
      { id: 'resistance-legacy-a', name: 'Holman Squat Jump' },
      { id: 'squat-1', name: 'Squats' },
      { id: 'goblet-1', name: 'Goblet Squat' },
    ], 'squat');

    expect(ranked[0].name).toBe('Squats');
    expect(ranked.map((item) => item.name)).toContain('Goblet Squat');
    expect(ranked[ranked.length - 1].name).toBe('Holman Squat Jump');
  });

  it('prefers exact query matches', () => {
    expect(compareExercisesForPicker(
      { id: 'a', name: 'Squats' },
      { id: 'b', name: 'Goblet Squat' },
      'squats'
    )).toBeLessThan(0);
  });
});

describe('uniqueProgramsByName', () => {
  it('keeps the newest program when names collide', () => {
    const programs = [
      { id: '1', name: 'Case Study 8 Weeks', updatedAt: '2026-01-01', createdAt: '2026-01-01' },
      { id: '2', name: 'Case Study 8 Weeks', updatedAt: '2026-02-01', createdAt: '2026-01-15' },
      { id: '3', name: "Hele's Training Program", updatedAt: '2026-01-10', createdAt: '2026-01-10' },
    ] as Program[];

    const unique = uniqueProgramsByName(programs);
    expect(unique).toHaveLength(2);
    expect(unique.find((program) => program.name === 'Case Study 8 Weeks')?.id).toBe('2');
  });
});
