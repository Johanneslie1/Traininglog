import { describe, expect, it } from '@jest/globals';
import { ActivityType } from '@/types/activityTypes';
import {
  CASE_STUDY_8_WEEK_DESCRIPTION,
  CASE_STUDY_8_WEEK_NAME,
  CASE_STUDY_8_WEEK_REVISION_TAG,
  buildCaseStudy8WeekProgram,
  isCaseStudy8WeekProgram,
  isCurrentCaseStudy8WeekRevision,
} from '@/data/programs/caseStudy8Week';

const USER_ID = 'test-user';

describe('Case Study 8 Weeks', () => {
  const program = buildCaseStudy8WeekProgram(USER_ID);

  it('creates an English program with six sessions and the current revision', () => {
    expect(program.name).toBe(CASE_STUDY_8_WEEK_NAME);
    expect(program.userId).toBe(USER_ID);
    expect(program.createdBy).toBe(USER_ID);
    expect(program.isPublic).toBe(false);
    expect(program.sessions.map((session) => session.name)).toEqual([
      'Warm-up',
      'Sprint 20 min',
      'Session 1',
      'Session 2',
      'Upper A',
      'Upper B',
    ]);
    expect(program.description).toBe(CASE_STUDY_8_WEEK_DESCRIPTION);
    expect(program.description).toMatch(/75%/);
    expect(program.description).toMatch(/loses 10%/);
    expect(program.description).toMatch(/48 hours/);
    expect(program.tags).toContain(CASE_STUDY_8_WEEK_REVISION_TAG);
    expect(isCaseStudy8WeekProgram(program)).toBe(true);
    expect(isCurrentCaseStudy8WeekRevision(program)).toBe(true);
    expect(isCurrentCaseStudy8WeekRevision({ name: program.name, tags: ['case-study-8-week'] })).toBe(false);
  });

  it('uses existing library exercises for the warm-up and sprint sessions', () => {
    const warmup = program.sessions[0];
    const sprint = program.sessions[1];

    expect(warmup.isWarmupSession).toBe(true);
    expect(warmup.notes).toMatch(/Sprint 20 min/);
    expect(warmup.notes).toMatch(/check readiness/);
    expect(warmup.exercises.map((exercise) => exercise.name)).toEqual([
      'Easy Run',
      'Walking Lunges',
      'Leg Swings (Forward)',
      'Leg Swings (Sideways)',
      'Standing Hip Circles',
      'A-Walk',
      'A-Switch',
      'A-Skips',
      'High Knees',
      'Pogo Jumps',
      'Standing Long Jump',
    ]);
    expect(warmup.exercises.map((exercise) => exercise.exerciseSnapshot?.id)).toEqual([
      'endurance-14',
      'lunges-1',
      'flexibility-20',
      'flexibility-21',
      '671',
      'sap111',
      'sap112',
      'sap003',
      'sap001',
      'sap059',
      'sap106',
    ]);
    expect(warmup.exercises.find((exercise) => exercise.name === 'Easy Run')?.prescription?.duration).toBe(5);
    expect(warmup.exercises.find((exercise) => exercise.name === 'Standing Long Jump')?.prescription).toMatchObject({
      sets: 3,
      rest: 45,
    });

    expect(sprint.exercises.map((exercise) => exercise.name)).toEqual(['Sprint']);
    expect(sprint.exercises[0].prescription).toMatchObject({ sets: 8 });
    expect(sprint.exercises[0].prescription?.distance).toBeUndefined();
    expect(sprint.exercises[0].exerciseSnapshot?.metrics?.trackDistance).toBe(true);
    expect(sprint.exercises[0].notes).toMatch(/Log the distance of each run/);
    expect(sprint.exercises[0].notes).toMatch(/20 m/);
    expect(sprint.exercises[0].notes).toMatch(/40 m/);
    expect(sprint.exercises[0].notes).toMatch(/do not add runs/);
    expect(sprint.exercises[0].notes).toMatch(/fifth 40 m/);
    expect(sprint.exercises[0].notes).toMatch(/best 10 m and the best 40 m/);
    expect(sprint.exercises[0].exerciseSnapshot?.id).toBe('sap_generic_sprint');
  });

  it('does not repeat warm-up or sprint drills inside the leg sessions', () => {
    for (const session of [program.sessions[2], program.sessions[3]]) {
      expect(session.notes).toMatch(/Start with Warm-up, then Sprint 20 min/);
      expect(session.notes).toMatch(/session RPE 10 minutes/);
      const names = session.exercises.map((exercise) => exercise.name);
      expect(names).not.toContain('Easy Run');
      expect(names).not.toContain('Standing Long Jump');
      expect(new Set(session.exercises.map((exercise) => exercise.id)).size).toBe(session.exercises.length);
    }

    expect(program.sessions[2].exercises.map((exercise) => exercise.name)).toEqual([
      'Trap Bar Jump',
      'Barbell front squat',
      'Hip Thrust',
      'Single-Leg Calf Raise',
      'Tibialis Raise',
      'Standing Cable Hip Flexion',
      'Leg Curl',
    ]);
    expect(program.sessions[3].exercises.map((exercise) => exercise.name)).toEqual([
      'Trap Bar Jump',
      'Barbell back squat',
      'Bulgarian Split Squat',
      'Romanian Deadlift',
      'Single-Leg Calf Raise',
      'Tibialis Raise',
      'Standing Cable Hip Flexion',
    ]);
    expect(program.sessions[2].exercises[0].exerciseSnapshot?.id).toBe('2023');
    expect(program.sessions[2].exercises.find((exercise) => exercise.name === 'Standing Cable Hip Flexion')?.exerciseSnapshot?.id).toBe('standing-cable-hip-flexion-1');
    expect(program.sessions[2].exercises.find((exercise) => exercise.name === 'Standing Cable Hip Flexion')?.prescription).toMatchObject({
      sets: 2,
      reps: 5,
    });
  });

  it('stores the squat velocity rule on the work sets', () => {
    const frontWork = program.sessions[2].exercises.find((exercise) => exercise.id === 'front-squat');
    const backWork = program.sessions[3].exercises.find((exercise) => exercise.id === 'back-squat');

    for (const work of [frontWork, backWork]) {
      expect(work?.instructionMode).toBe('freeform');
      expect(work?.instructions).toMatch(/3 sets to a stop/);
      expect(work?.notes).toMatch(/10%/);
      expect(work?.notes).toMatch(/30%/);
      expect(work?.notes).toMatch(/±0\.06 m\/s/);
      expect(work?.activityType).toBe(ActivityType.RESISTANCE);
    }

    expect(frontWork?.exerciseSnapshot?.id).toBe('1811');
    expect(frontWork?.notes).toMatch(/Warm-up: 8, then 5, then 3/);
    expect(frontWork?.notes).toMatch(/If the adjustment rep is within/);
    expect(backWork?.exerciseSnapshot?.id).toBe('1822');
    expect(backWork?.notes).toMatch(/Warm-up: 8, then 5, then 3/);
    expect(backWork?.notes).toMatch(/not the front-squat profile/);
    expect(backWork?.notes).toMatch(/not the front-squat profile/i);
    expect(program.sessions[2].exercises.filter((exercise) => exercise.name === 'Barbell front squat')).toHaveLength(1);
    expect(program.sessions[3].exercises.filter((exercise) => exercise.name === 'Barbell back squat')).toHaveLength(1);
  });

  it('keeps throws before the heavy presses and uses library upper-body exercises', () => {
    const upperA = program.sessions[4];
    const upperB = program.sessions[5];
    const namesA = upperA.exercises.map((exercise) => exercise.name);
    const namesB = upperB.exercises.map((exercise) => exercise.name);

    expect(namesA.indexOf('Medicine ball rotational throw')).toBeLessThan(namesA.indexOf('Bench Press'));
    expect(namesA.filter((name) => name === 'Bench Press')).toHaveLength(1);
    expect(namesA).toContain('Shoulder Rolls');
    expect(namesA).toContain('Thoracic Rotation');
    expect(namesA).not.toContain('Easy Run');
    expect(upperA.notes).toMatch(/48 hours apart/);
    expect(upperA.notes).toMatch(/session RPE 10 minutes/);

    const bench = upperA.exercises.find((exercise) => exercise.id === 'bench-press-1');
    expect(bench?.exerciseSnapshot?.id).toBe('bench-press-1');
    expect(bench?.prescription?.weight).toEqual({ type: 'percentage', value: { min: 80, max: 88 } });
    expect(bench?.prescription?.sets).toBe(4);
    expect(bench?.notes).toMatch(/Warm-up: 3–4 sets/);
    expect(upperA.exercises.find((exercise) => exercise.name === 'Weighted pull-up')?.exerciseSnapshot?.id).toBe('1451');

    expect(namesB.indexOf('Medicine Ball Overhead Throws')).toBeLessThan(namesB.indexOf('Incline Dumbbell Press'));
    expect(upperB.exercises.find((exercise) => exercise.name === 'Single-arm landmine press')?.exerciseSnapshot?.id).toBe('2677');
    expect(upperB.exercises.find((exercise) => exercise.name === 'Ab wheel roll-out')?.exerciseSnapshot?.id).toBe('404');
    expect(upperB.exercises.find((exercise) => exercise.name === 'Close-Grip Bench Press')?.notes).toMatch(/congested/);
    expect(upperB.notes).toMatch(/session RPE 10 minutes/);
    expect(program.sessions[0].notes).not.toMatch(/session RPE/);
    expect(program.sessions[1].notes).not.toMatch(/session RPE/);
  });
});
