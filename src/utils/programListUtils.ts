import { Program } from '@/types/program';

/** Keep one card per program name so duplicate copies with the same name do not flood athletes. */
export function uniqueProgramsByName(programs: Program[]): Program[] {
  const byName = new Map<string, Program>();
  for (const program of programs) {
    const key = program.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, program);
      continue;
    }
    const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
    const nextTime = new Date(program.updatedAt || program.createdAt || 0).getTime();
    if (nextTime >= existingTime) {
      byName.set(key, program);
    }
  }
  return Array.from(byName.values());
}
