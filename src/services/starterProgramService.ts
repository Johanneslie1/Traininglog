import { Program } from '@/types/program';
import { auth } from '@/services/firebase/config';
import { createProgram, getPrograms, replaceProgram } from '@/services/programService';
import {
  SPEED_STRENGTH_BLOCK_1_NAME,
  buildSpeedStrengthBlock1Program,
  isCurrentSpeedStrengthBlock1Revision,
  isSpeedStrengthBlock1Program,
} from '@/data/programs/speedStrengthBlock1';
import {
  HELES_TRAINING_PROGRAM_NAME,
  buildHelesTrainingProgram,
  isCurrentHelesTrainingProgramRevision,
  isHelesTrainingProgram,
} from '@/data/programs/helesTrainingProgram';
import {
  SHOULDER_REHAB_3_WEEK_NAME,
  buildShoulderRehab3WeekProgram,
  isCurrentShoulderRehabRevision,
  isShoulderRehabProgram,
} from '@/data/programs/shoulderRehab3Week';
import {
  SHOULDER_SLING_PROGRAM_NAME,
  buildShoulderSlingProgram,
  isCurrentShoulderSlingRehabRevision,
  isShoulderSlingRehabProgram,
} from '@/data/programs/shoulderSlingRehab';
import {
  CASE_STUDY_8_WEEK_NAME,
  buildCaseStudy8WeekProgram,
  isCaseStudy8WeekProgram,
  isCurrentCaseStudy8WeekRevision,
} from '@/data/programs/caseStudy8Week';
import { logger } from '@/utils/logger';

type StarterSeedResult = { created: boolean; updated: boolean; programId?: string };

const findNamedProgram = (
  programs: Program[],
  name: string,
  isMatch: (program: Pick<Program, 'name' | 'tags'>) => boolean
): Program | undefined =>
  programs.find((program) => program.name === name) ??
  programs.find((program) => isMatch(program) && !program.name.includes('(Copy)'));

const seedProgram = async (
  programs: Program[],
  options: {
    label: string;
    find: (programs: Program[]) => Program | undefined;
    isCurrent: (program: Pick<Program, 'name' | 'tags'>) => boolean;
    build: (userId: string) => Omit<Program, 'id' | 'createdAt' | 'updatedAt'>;
  }
): Promise<StarterSeedResult> => {
  const user = auth.currentUser;
  if (!user?.uid) {
    return { created: false, updated: false };
  }

  const existing = options.find(programs);
  if (!existing) {
    logger.debug(`[starterProgramService] Creating ${options.label}`);
    const programId = await createProgram(options.build(user.uid));
    return { created: true, updated: false, programId };
  }

  if (options.isCurrent(existing)) {
    return { created: false, updated: false, programId: existing.id };
  }

  logger.debug(`[starterProgramService] Updating ${options.label} to current revision`);
  const nextProgram = options.build(user.uid);
  await replaceProgram(existing.id, {
    ...nextProgram,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: existing.updatedAt,
  });
  return { created: false, updated: true, programId: existing.id };
};

export const findSpeedStrengthBlock1Program = (programs: Program[]): Program | undefined =>
  findNamedProgram(programs, SPEED_STRENGTH_BLOCK_1_NAME, isSpeedStrengthBlock1Program);

export const findHelesTrainingProgram = (programs: Program[]): Program | undefined =>
  findNamedProgram(programs, HELES_TRAINING_PROGRAM_NAME, isHelesTrainingProgram);

export const findShoulderRehabProgram = (programs: Program[]): Program | undefined =>
  findNamedProgram(programs, SHOULDER_REHAB_3_WEEK_NAME, isShoulderRehabProgram);

export const findShoulderSlingRehabProgram = (programs: Program[]): Program | undefined =>
  findNamedProgram(programs, SHOULDER_SLING_PROGRAM_NAME, isShoulderSlingRehabProgram);

export const findCaseStudy8WeekProgram = (programs: Program[]): Program | undefined =>
  findNamedProgram(programs, CASE_STUDY_8_WEEK_NAME, isCaseStudy8WeekProgram);

export const createSpeedStrengthBlock1Program = async (userId: string): Promise<string> =>
  createProgram(buildSpeedStrengthBlock1Program(userId));

export const createHelesTrainingProgram = async (userId: string): Promise<string> =>
  createProgram(buildHelesTrainingProgram(userId));

export const ensureSpeedStrengthBlock1Program = async (
  existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const programs = existingPrograms ?? await getPrograms();
  return seedProgram(programs, {
    label: 'Speed + Strength Block 1',
    find: findSpeedStrengthBlock1Program,
    isCurrent: isCurrentSpeedStrengthBlock1Revision,
    build: buildSpeedStrengthBlock1Program,
  });
};

export const ensureShoulderSlingRehabProgram = async (
  existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const programs = existingPrograms ?? await getPrograms();
  return seedProgram(programs, {
    label: SHOULDER_SLING_PROGRAM_NAME,
    find: findShoulderSlingRehabProgram,
    isCurrent: isCurrentShoulderSlingRehabRevision,
    build: buildShoulderSlingProgram,
  });
};

export const ensureShoulderRehabProgram = async (
  existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const programs = existingPrograms ?? await getPrograms();
  return seedProgram(programs, {
    label: 'Shoulder Rehab – 3 Weeks',
    find: findShoulderRehabProgram,
    isCurrent: isCurrentShoulderRehabRevision,
    build: buildShoulderRehab3WeekProgram,
  });
};

export const ensureCaseStudy8WeekProgram = async (
  existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const programs = existingPrograms ?? await getPrograms();
  return seedProgram(programs, {
    label: CASE_STUDY_8_WEEK_NAME,
    find: findCaseStudy8WeekProgram,
    isCurrent: isCurrentCaseStudy8WeekRevision,
    build: buildCaseStudy8WeekProgram,
  });
};

export const ensureHelesTrainingProgram = async (
  existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const programs = existingPrograms ?? await getPrograms();
  return seedProgram(programs, {
    label: "Hele's Training Program",
    find: findHelesTrainingProgram,
    isCurrent: isCurrentHelesTrainingProgramRevision,
    build: buildHelesTrainingProgram,
  });
};

let starterSeedQueue: Promise<void> = Promise.resolve();

export const ensureStarterPrograms = async (
  _existingPrograms?: Program[]
): Promise<StarterSeedResult> => {
  const run = starterSeedQueue.then(() => seedStarterPrograms());
  starterSeedQueue = run.then(() => undefined, () => undefined);
  return run;
};

const seedStarterPrograms = async (): Promise<StarterSeedResult> => {
  // Read inside the queue so an overlapping page load sees copies created by the previous seed.
  let programs = await getPrograms();
  const speedStrength = await ensureSpeedStrengthBlock1Program(programs);
  if (speedStrength.created || speedStrength.updated) {
    programs = await getPrograms();
  }

  const heles = await ensureHelesTrainingProgram(programs);
  if (heles.created || heles.updated) {
    programs = await getPrograms();
  }

  const shoulderRehab = await ensureShoulderRehabProgram(programs);
  if (shoulderRehab.created || shoulderRehab.updated) {
    programs = await getPrograms();
  }

  const shoulderSling = await ensureShoulderSlingRehabProgram(programs);
  if (shoulderSling.created || shoulderSling.updated) {
    programs = await getPrograms();
  }

  const caseStudy = await ensureCaseStudy8WeekProgram(programs);
  return {
    created: speedStrength.created || heles.created || shoulderRehab.created || shoulderSling.created || caseStudy.created,
    updated: speedStrength.updated || heles.updated || shoulderRehab.updated || shoulderSling.updated || caseStudy.updated,
    programId: caseStudy.programId ?? shoulderSling.programId ?? shoulderRehab.programId ?? heles.programId ?? speedStrength.programId,
  };
};
