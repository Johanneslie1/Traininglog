import { Exercise } from '@/types/exercise';

/** Program / influencer style names that bury normal lifts for first-time athletes. */
const OBSCURE_NAME_PATTERN =
  /^(holman|fyr2?|hm|un|up|uns|am|tbs|kv|taylor|metaburn|paul carter|king maker|dumbbell fix|30 (legs|arms))\b|\bgethin variation\b|\bgithin\b/i;

export function isObscureCatalogName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true;
  if (OBSCURE_NAME_PATTERN.test(trimmed)) return true;
  // Long specialty names are usually catalog noise for beginners.
  if (trimmed.split(/\s+/).length >= 7) return true;
  return false;
}

export function isCuratedCatalogExercise(exercise: Pick<Exercise, 'id' | 'customExercise'>): boolean {
  if (exercise.customExercise) return true;
  const id = exercise.id || '';
  // Built-in resistance.json keeps raw ids like "squat-1"; legacy imports are prefixed.
  if (id.startsWith('resistance-legacy-')) return false;
  if (id.startsWith('resistance-curated-')) return true;
  // Seeded JSON ids look like "bench-press-1".
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*-\d+$/i.test(id)) return true;
  return false;
}

export function isCommonExerciseSuggestion(exercise: Pick<Exercise, 'id' | 'name' | 'customExercise'>): boolean {
  if (exercise.customExercise) return true;
  if (isObscureCatalogName(exercise.name)) return false;
  if (isCuratedCatalogExercise(exercise)) return true;
  // Plain short names from other sources can still appear when useful.
  return exercise.name.trim().split(/\s+/).length <= 3;
}

export function compareExercisesForPicker(
  a: Pick<Exercise, 'id' | 'name' | 'customExercise'>,
  b: Pick<Exercise, 'id' | 'name' | 'customExercise'>,
  query = ''
): number {
  const q = query.trim().toLowerCase();
  const aName = a.name.toLowerCase();
  const bName = b.name.toLowerCase();

  if (q) {
    const aExact = aName === q ? 0 : aName.startsWith(q) ? 1 : 2;
    const bExact = bName === q ? 0 : bName.startsWith(q) ? 1 : 2;
    if (aExact !== bExact) return aExact - bExact;
  }

  const aCommon = isCommonExerciseSuggestion(a) ? 0 : 1;
  const bCommon = isCommonExerciseSuggestion(b) ? 0 : 1;
  if (aCommon !== bCommon) return aCommon - bCommon;

  return aName.localeCompare(bName);
}

export function rankExercisesForPicker<T extends Pick<Exercise, 'id' | 'name' | 'customExercise'>>(
  exercises: T[],
  query = ''
): T[] {
  return [...exercises].sort((a, b) => compareExercisesForPicker(a, b, query));
}
