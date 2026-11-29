import { ActivityType } from '@/types/activityTypes';
import { Exercise } from '@/types/exercise';
import { NumberOrRange, Prescription, Program, ProgramExercise, ProgramSession, WeightPrescription } from '@/types/program';

export const CASE_STUDY_8_WEEK_NAME = 'Case Study 8 Weeks';
export const CASE_STUDY_8_WEEK_TAG = 'case-study-8-week';
export const CASE_STUDY_8_WEEK_REVISION = 11;
export const CASE_STUDY_8_WEEK_REVISION_TAG = `cs8-rev-${CASE_STUDY_8_WEEK_REVISION}`;

export const CASE_STUDY_8_WEEK_DESCRIPTION = [
  'Eight weeks. On a leg day, start with the warm-up, then the 20-minute sprint, then the jumps and squats.',
  'If it is week 0 day A, practice technique and skip the 1RM. If it is day B, test the back squat at least 48 hours after A, with the warm-up and sprint. If it is day C, test the front squat 48 hours after B, with no sprint. If it is weeks 1–8, keep 48 hours between sessions and before a match. If you retest the back squat, wait at least 72 hours after the last squat.',
  'The squat target stays at 75% of that variant\'s 1RM for 8 weeks. If a trap-bar jump loses 10%, stop. Keep that load for the whole block, in both groups.',
].join(' ');

const SESSION_RPE = 'Log session RPE 10 minutes after.';

const SQUAT_WARMUP = 'Warm-up: 8, then 5, then 3. Rest 2 min. Empty bar, ~50%, ~70%.';

const SQUAT_ADJUST =
  'If the adjustment rep is within ±0.06 m/s, keep the load. If it is 0.06–0.12 m/s off, change 5%. If it is more than 0.12 m/s off, change 10%. Round to 2.5 kg.';

const SQUAT_STOP =
  'If two reps in a row lose 10% or 30% (one player in each pair gets each cutoff), stop the set. If a rep misses the depth or is not completed, stop the set. Use the same load for all 3 sets.';

const notes = (...lines: string[]): string => lines.join('\n');

const percentLoad = (value: NumberOrRange): WeightPrescription => ({
  type: 'percentage',
  value,
});

type Draft = {
  id: string;
  catalogId?: string;
  name: string;
  activityType: ActivityType;
  instructionMode: 'structured' | 'freeform';
  prescription?: Prescription;
  instructions?: string;
  notes?: string;
  category?: string;
  type?: Exercise['type'];
  defaultUnit?: Exercise['defaultUnit'];
};

const snapshotFor = (draft: Draft): NonNullable<ProgramExercise['exerciseSnapshot']> => {
  const isResistance = draft.activityType === ActivityType.RESISTANCE;
  const isEndurance = draft.activityType === ActivityType.ENDURANCE;
  const isSpeed = draft.activityType === ActivityType.SPEED_AGILITY;
  return {
    id: draft.catalogId || draft.id,
    name: draft.name,
    activityType: draft.activityType,
    category: draft.category || (isResistance ? 'compound' : isEndurance ? 'running' : isSpeed ? 'speed' : 'other'),
    type: draft.type || (isResistance ? 'strength' : isEndurance ? 'endurance' : isSpeed ? 'speedAgility' : 'other'),
    defaultUnit: draft.defaultUnit || (isResistance ? 'kg' : isEndurance ? 'time' : isSpeed ? 'distance' : 'reps'),
    metrics: isResistance
      ? { trackWeight: true, trackReps: true, trackRPE: true }
      : isEndurance
        ? { trackTime: true, trackDistance: true, trackRPE: true }
        : isSpeed
          ? { trackDistance: true, trackReps: true, trackSets: true, trackRPE: true, trackTime: true }
          : { trackReps: true, trackRPE: true },
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: [],
  };
};

const toProgramExercise = (draft: Draft, order: number): ProgramExercise => ({
  id: draft.id,
  name: draft.name,
  activityType: draft.activityType,
  order,
  ...(draft.notes ? { notes: draft.notes } : {}),
  instructionMode: draft.instructionMode,
  ...(draft.instructionMode === 'structured' && draft.prescription ? { prescription: draft.prescription } : {}),
  ...(draft.instructionMode === 'freeform'
    ? { instructions: draft.instructions }
    : draft.notes
      ? { instructions: draft.notes }
      : {}),
  exerciseSnapshot: snapshotFor(draft),
});

const strength = (
  id: string,
  name: string,
  sets: NumberOrRange,
  reps: NumberOrRange,
  rest: number,
  note: string,
  options: {
    catalogId?: string;
    category?: string;
    type?: Exercise['type'];
    defaultUnit?: Exercise['defaultUnit'];
    weight?: WeightPrescription;
  } = {}
): Draft => ({
  id,
  catalogId: options.catalogId || id,
  name,
  activityType: ActivityType.RESISTANCE,
  instructionMode: 'structured',
  prescription: {
    sets,
    reps,
    rest,
    ...(options.weight ? { weight: options.weight } : {}),
  },
  notes: note,
  category: options.category,
  type: options.type,
  defaultUnit: options.defaultUnit,
});

const speed = (
  id: string,
  name: string,
  prescription: Prescription,
  note: string,
  options: {
    catalogId?: string;
    category?: string;
    defaultUnit?: Exercise['defaultUnit'];
  } = {}
): Draft => ({
  id,
  catalogId: options.catalogId || id,
  name,
  activityType: ActivityType.SPEED_AGILITY,
  instructionMode: 'structured',
  prescription,
  notes: note,
  category: options.category || 'speed',
  type: 'speedAgility',
  defaultUnit: options.defaultUnit || (prescription.distance ? 'distance' : 'reps'),
});

const endurance = (
  id: string,
  name: string,
  durationMinutes: number,
  note: string,
  catalogId?: string
): Draft => ({
  id,
  catalogId: catalogId || id,
  name,
  activityType: ActivityType.ENDURANCE,
  instructionMode: 'structured',
  prescription: { duration: durationMinutes },
  notes: note,
  category: 'running',
  type: 'endurance',
  defaultUnit: 'time',
});

const freeform = (
  id: string,
  name: string,
  instructions: string,
  activityType: ActivityType,
  options: {
    notes?: string;
    catalogId?: string;
    category?: string;
    type?: Exercise['type'];
    defaultUnit?: Exercise['defaultUnit'];
  } = {}
): Draft => ({
  id,
  catalogId: options.catalogId || id,
  name,
  activityType,
  instructionMode: 'freeform',
  instructions,
  notes: options.notes,
  category: options.category,
  type: options.type,
  defaultUnit: options.defaultUnit,
});

const squatWork = (id: string, catalogId: string, name: string, detail: string): Draft =>
  freeform(id, name, '3 sets to a stop. Rest 3 min. Cap 15.', ActivityType.RESISTANCE, {
    catalogId,
    notes: detail,
    category: 'compound',
    type: 'strength',
    defaultUnit: 'kg',
  });

const stretch = (
  id: string,
  name: string,
  instructions: string,
  note: string
): Draft =>
  freeform(id, name, instructions, ActivityType.STRETCHING, {
    notes: note,
    category: 'dynamic_stretching',
    type: 'flexibility',
    defaultUnit: 'reps',
  });

const warmupExercises = (): Draft[] => [
  endurance('endurance-14', 'Easy Run', 5, 'Easy, then faster.'),
  strength('lunges-1', 'Walking Lunges', 1, { min: 8, max: 10 }, 0, '8–10 per leg.', {
    category: 'compound',
    defaultUnit: 'kg',
  }),
  stretch('flexibility-20', 'Leg Swings (Forward)', '8–10 per leg.', 'Per leg.'),
  stretch('flexibility-21', 'Leg Swings (Sideways)', '8–10 per leg.', 'Per leg.'),
  strength('hip-circles', 'Standing Hip Circles', 1, { min: 8, max: 10 }, 0, '8–10 per leg.', {
    catalogId: '671',
    category: 'mobility',
    type: 'flexibility',
    defaultUnit: 'reps',
  }),
  speed('sap111', 'A-Walk', { distance: 10 }, '10 m, walk back.', { category: 'warm-up' }),
  speed('sap112', 'A-Switch', { distance: 10 }, '10 m, walk back. Switch the lead leg.', { category: 'warm-up' }),
  speed('sap003', 'A-Skips', { distance: 10 }, '10 m, walk back.', { category: 'warm-up' }),
  speed('sap001', 'High Knees', { distance: 10 }, '10 m, walk back.', { category: 'warm-up' }),
  speed('sap059', 'Pogo Jumps', { reps: 10 }, 'Single-leg. 10 per leg.', {
    category: 'plyometric',
    defaultUnit: 'reps',
  }),
  speed(
    'sap106',
    'Standing Long Jump',
    { sets: 3, reps: 1, rest: 45 },
    'Measure to the back heel. Same shoes and surface.',
    { category: 'plyometric', defaultUnit: 'distance' }
  ),
];

const sprintExercises = (): Draft[] => [
  speed(
    'sprint',
    'Sprint',
    { sets: 8 },
    notes(
      'Log the distance of each run. One set per run.',
      '20 m × 3 at 1:00, 2:30, 4:00. Rest 90 s from the start. Standing start.',
      'If the clock is 5:30–7:00, do not add runs.',
      '40 m × 4 at 7:00, 10:00, 13:00, 16:00. Rest 3 min. Time 10 m and 40 m in the same run.',
      'If you false-start, retake it after the rest. If you want a fifth 40 m, don\'t.',
      'The day is the best 10 m and the best 40 m, separately. A 20 m run is not a 10 m time.',
      'If the clock hits 20:00, go to the rack.'
    ),
    { catalogId: 'sap_generic_sprint' }
  ),
];

const session1Exercises = (): Draft[] => [
  strength('trap-bar-jump', 'Trap Bar Jump', 3, 3, 150, 'If loss hits 10%, stop. Same load all block. From the floor.', {
    catalogId: '2023',
    category: 'compound',
    type: 'plyometrics',
  }),
  squatWork('front-squat', '1811', 'Barbell front squat', notes(SQUAT_WARMUP, '', SQUAT_ADJUST, '', SQUAT_STOP)),
  strength('hip-thrust-1', 'Hip Thrust', 2, 6, 120, '1 s at the top.'),
  strength('single-leg-calf-raise-1', 'Single-Leg Calf Raise', 2, 8, 60, 'Per leg.', {
    category: 'isolation',
  }),
  strength('tibialis-raise-1', 'Tibialis Raise', 2, 10, 60, 'Wall or band.', { category: 'isolation' }),
  strength('standing-cable-hip-flexion-1', 'Standing Cable Hip Flexion', 2, 5, 60, 'Per leg.', {
    category: 'isolation',
  }),
  strength('leg-curl-1', 'Leg Curl', 2, 8, 90, '3 s down.', { category: 'isolation' }),
];

const session2Exercises = (): Draft[] => [
  strength('trap-bar-jump', 'Trap Bar Jump', 3, 3, 150, 'If loss hits 10%, stop. Same load as Session 1. From the floor.', {
    catalogId: '2023',
    category: 'compound',
    type: 'plyometrics',
  }),
  squatWork(
    'back-squat',
    '1822',
    'Barbell back squat',
    notes(
      `${SQUAT_WARMUP} High bar, same depth and tempo as the front squat.`,
      '',
      `${SQUAT_ADJUST} Use this squat's 1RM, not the front-squat profile.`,
      '',
      SQUAT_STOP
    )
  ),
  strength('bulgarian-split-squat-1', 'Bulgarian Split Squat', 2, 6, 90, 'Per leg. Short step.'),
  strength('romanian-deadlift-1', 'Romanian Deadlift', 2, 6, 120, 'Bar along the thighs.'),
  strength('single-leg-calf-raise-1', 'Single-Leg Calf Raise', 2, 8, 60, 'Per leg.', { category: 'isolation' }),
  strength('tibialis-raise-1', 'Tibialis Raise', 2, 10, 60, 'Wall or band.', { category: 'isolation' }),
  strength('standing-cable-hip-flexion-1', 'Standing Cable Hip Flexion', 2, 5, 60, 'Per leg. Same load as Session 1.', {
    category: 'isolation',
  }),
];

const upperWarmup = (): Draft[] => [
  endurance('endurance-26', 'Indoor Bike', 5, 'Easy. A row erg is fine too.'),
  stretch('flexibility-77', 'Shoulder Rolls', '8–10 reps.', 'Circles.'),
  stretch('flexibility-6', 'Thoracic Rotation', '8–10 reps.', 'Rotate.'),
];

const upperAExercises = (): Draft[] => [
  ...upperWarmup(),
  strength('med-ball-rotation', 'Medicine ball rotational throw', 3, 3, 90, '3 per side. If this is a throw, do it before the heavy sets.', {
    catalogId: '620',
    category: 'compound',
    type: 'plyometrics',
    defaultUnit: 'reps',
  }),
  strength(
    'bench-press-1',
    'Bench Press',
    4,
    { min: 3, max: 5 },
    180,
    'Warm-up: 3–4 sets, build the load. 2 s down, max up. If you reach 1–2 reps in reserve, stop the set.',
    { weight: percentLoad({ min: 80, max: 88 }) }
  ),
  strength('weighted-pull-up', 'Weighted pull-up', 4, { min: 3, max: 5 }, 180, 'If you reach 1–2 reps in reserve, stop. 2 s down, max up.', {
    catalogId: '1451',
  }),
  strength('overhead-press-1', 'Overhead Press', 3, { min: 4, max: 6 }, 150, 'If you reach 1–2 reps in reserve, stop. 2 s down, max up.'),
  strength('barbell-row-1', 'Barbell Row', 3, { min: 4, max: 6 }, 150, 'If you reach 1–2 reps in reserve, stop.'),
  strength('weighted-dips-1', 'Weighted Dips', 2, { min: 4, max: 6 }, 150, 'If you reach 1–2 reps in reserve, stop.'),
  strength('pallof-press-1', 'Pallof Press', 2, { min: 6, max: 8 }, 90, 'Per side. Hold 2–3 s.', {
    category: 'isolation',
  }),
];

const upperBExercises = (): Draft[] => [
  ...upperWarmup(),
  speed(
    'sap044',
    'Medicine Ball Overhead Throws',
    { sets: 3, reps: 3, rest: 90 },
    'Before the heavy sets. If you need them, do 2–4 easy throw-and-press sets first, or chin-ups.',
    { category: 'plyometric', defaultUnit: 'reps' }
  ),
  strength('incline-dumbbell-press-1', 'Incline Dumbbell Press', 3, { min: 4, max: 6 }, 180, 'If you reach 1–2 reps in reserve, stop. 2 s down, max up.'),
  strength('chin-ups-1', 'Chin-Ups', 3, { min: 3, max: 5 }, 180, 'Add weight. If you reach 1–2 reps in reserve, stop.'),
  strength('landmine-press', 'Single-arm landmine press', 3, 5, 150, 'Per arm. If you reach 1–2 reps in reserve, stop.', {
    catalogId: '2677',
  }),
  strength('chest-supported-row-1', 'Chest-Supported Row', 3, { min: 5, max: 6 }, 150, 'Dumbbells. If you reach 1–2 reps in reserve, stop.'),
  strength('close-grip-bench-press-1', 'Close-Grip Bench Press', 2, { min: 4, max: 6 }, 150, 'If the week is congested, shorten this. If you reach 1–2 reps in reserve, stop.'),
  strength('ab-wheel', 'Ab wheel roll-out', 3, { min: 6, max: 8 }, 90, 'Slow.', {
    catalogId: '404',
    category: 'isolation',
    type: 'bodyweight',
    defaultUnit: 'reps',
  }),
];

const makeSession = (
  id: string,
  name: string,
  userId: string,
  order: number,
  sessionNotes: string,
  drafts: Draft[],
  isWarmupSession = false
): ProgramSession => {
  const exercises = drafts.map((draft, index) => toProgramExercise(draft, index));
  return {
    id,
    name,
    userId,
    order,
    notes: sessionNotes,
    exercises,
    supersets: [],
    exerciseOrder: exercises.map((exercise) => exercise.id),
    ...(isWarmupSession ? { isWarmupSession: true } : {}),
  };
};

export const isCaseStudy8WeekProgram = (program: Pick<Program, 'name' | 'tags'>): boolean =>
  program.name === CASE_STUDY_8_WEEK_NAME ||
  Boolean(program.tags?.includes(CASE_STUDY_8_WEEK_TAG));

export const isCurrentCaseStudy8WeekRevision = (
  program: Pick<Program, 'name' | 'tags'>
): boolean =>
  isCaseStudy8WeekProgram(program) &&
  Boolean(program.tags?.includes(CASE_STUDY_8_WEEK_REVISION_TAG));

export const buildCaseStudy8WeekProgram = (
  userId: string
): Omit<Program, 'id' | 'createdAt' | 'updatedAt'> => ({
  name: CASE_STUDY_8_WEEK_NAME,
  description: CASE_STUDY_8_WEEK_DESCRIPTION,
  createdBy: userId,
  userId,
  isPublic: false,
  tags: ['strength', 'speed', 'case-study', CASE_STUDY_8_WEEK_TAG, CASE_STUDY_8_WEEK_REVISION_TAG],
  sessions: [
    makeSession(
      'session-warmup',
      'Warm-up',
      userId,
      0,
      'Same shoes and surface all block. If you are about to jump, check readiness. If jump 3 is done, start Sprint 20 min.',
      warmupExercises(),
      true
    ),
    makeSession(
      'session-sprint-20',
      'Sprint 20 min',
      userId,
      1,
      'Standing start, front foot behind the line. If you false-start, retake the run after the rest. The day is the best 10 m and the best 40 m, separately. If you want a fifth 40 m, don\'t.',
      sprintExercises()
    ),
    makeSession(
      'session-1',
      'Session 1',
      userId,
      2,
      notes(
        'Start with Warm-up, then Sprint 20 min, then the jumps and front squat.',
        'If Session 2 or a match is within 48 hours, wait.',
        SESSION_RPE
      ),
      session1Exercises()
    ),
    makeSession(
      'session-2',
      'Session 2',
      userId,
      3,
      notes(
        'Start with Warm-up, then Sprint 20 min, then the jumps and back squat.',
        'If Session 1 was under 48 hours ago, or a match is within 48 hours, wait. The back squat is the test. Use its own 1RM.',
        SESSION_RPE
      ),
      session2Exercises()
    ),
    makeSession(
      'session-upper-a',
      'Upper A',
      userId,
      4,
      notes(
        '2 s down, max up. If you throw, do it before the heavy sets.',
        'If A and B are under 48 hours apart, wait. Prefer the day after legs.',
        SESSION_RPE
      ),
      upperAExercises()
    ),
    makeSession(
      'session-upper-b',
      'Upper B',
      userId,
      5,
      notes(
        '2 s down, max up. If you throw, do it before the heavy sets.',
        'If A and B are under 48 hours apart, wait. Prefer the day after legs. If the week is congested, shorten the close-grip bench.',
        SESSION_RPE
      ),
      upperBExercises()
    ),
  ],
});
