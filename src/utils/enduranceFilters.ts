import { isEnduranceIntervalSession } from '@/utils/enduranceLogging';

export const ENDURANCE_SPORTS = [
  'Running',
  'Cycling',
  'Swimming',
  'Rowing',
  'Walking',
  'Machine',
  'Skiing',
  'Paddling',
  'Other',
] as const;

export type EnduranceSport = (typeof ENDURANCE_SPORTS)[number];

export interface EnduranceCatalogEntry {
  id?: string;
  name: string;
  description?: string;
  category?: string;
  environment?: string;
  difficulty?: string;
  equipment?: string[] | string;
  instructions?: string[] | string;
  interval?: boolean;
  tags?: string[];
}

export interface EnduranceFilterState {
  search?: string;
  type?: Set<string>;
  equipment?: Set<string>;
  includeTags?: Set<string>;
}

const equipmentList = (equipment: EnduranceCatalogEntry['equipment']): string[] => {
  if (Array.isArray(equipment)) return equipment.filter(Boolean);
  return equipment ? [equipment] : [];
};

const instructionList = (instructions: EnduranceCatalogEntry['instructions']): string[] => {
  if (Array.isArray(instructions)) return instructions.filter(Boolean);
  return instructions ? [instructions] : [];
};

export function enduranceSportLabel(category?: string): EnduranceSport {
  switch ((category || '').toLowerCase()) {
    case 'running':
      return 'Running';
    case 'cycling':
      return 'Cycling';
    case 'swimming':
    case 'aquatics':
      return 'Swimming';
    case 'rowing':
      return 'Rowing';
    case 'walking':
      return 'Walking';
    case 'machine_cardio':
    case 'climbing':
      return 'Machine';
    case 'skiing':
      return 'Skiing';
    case 'paddling':
      return 'Paddling';
    default:
      return 'Other';
  }
}

export function enrich(list: EnduranceCatalogEntry[]) {
  return list.map((exercise) => {
    const sport = enduranceSportLabel(exercise.category);
    const tags = [
      sport,
      exercise.difficulty || '',
      isEnduranceIntervalSession(exercise) ? 'intervals' : '',
    ].filter(Boolean);

    return { ...exercise, sport, tags };
  });
}

export function collectFacets(list: Array<EnduranceCatalogEntry & { tags?: string[]; sport?: string }>) {
  const presentSports = new Set<string>();
  const equipment = new Set<string>();
  const tags = new Set<string>();

  list.forEach((exercise) => {
    presentSports.add(exercise.sport || enduranceSportLabel(exercise.category));
    equipmentList(exercise.equipment).forEach((item) => equipment.add(item));
    (exercise.tags || []).forEach((tag) => tags.add(tag));
  });

  return {
    type: new Set(ENDURANCE_SPORTS.filter((sport) => presentSports.has(sport))),
    equipment,
    tags,
  };
}

export function applyFilters(
  list: Array<EnduranceCatalogEntry & { tags?: string[]; sport?: string }>,
  filters: EnduranceFilterState
) {
  const search = filters.search?.trim().toLowerCase() || '';

  return list.filter((exercise) => {
    if (search) {
      const haystack = [
        exercise.name,
        exercise.description || '',
        exercise.category || '',
        exercise.sport || enduranceSportLabel(exercise.category),
        exercise.environment || '',
        ...instructionList(exercise.instructions),
      ].join(' ').toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    if (filters.type && filters.type.size > 0) {
      const sport = exercise.sport || enduranceSportLabel(exercise.category);
      if (!filters.type.has(sport)) return false;
    }

    if (filters.equipment && filters.equipment.size > 0) {
      const equipment = equipmentList(exercise.equipment);
      if (!equipment.some((item) => filters.equipment?.has(item))) return false;
    }

    if (filters.includeTags && filters.includeTags.size > 0) {
      const tags = exercise.tags || [];
      if (!tags.some((tag) => filters.includeTags?.has(tag))) return false;
    }

    return true;
  });
}
