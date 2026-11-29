import { DifficultyCategory } from './difficulty';

export interface ExerciseSet {
  // Core strength fields (weight + reps)
  weight: number;
  reps: number;
  
  // Duration & distance
  // Canonical units for non-resistance logging are seconds and meters.
  // Legacy data may still contain minutes/km when these unit flags are absent.
  duration?: number;
  distance?: number;
  /** `s` means duration is already seconds. `min` means a stored minute value. */
  durationUnit?: 's' | 'min';
  /** `m` means distance is already meters. `km` means a stored kilometer value. */
  distanceUnit?: 'm' | 'km';
  
  // Intensity & effort
  rpe?: number; // 1-10 Rating of Perceived Exertion
  /** Mean concentric bar velocity in m/s. Typed by the athlete, or written later by a tracker import. */
  meanVelocity?: number;
  /** `manual` when the athlete types the velocity. `device` is reserved for a future tracker import. */
  velocitySource?: 'manual' | 'device';
  difficulty?: DifficultyCategory;
  intensity?: number; // 1-10 for flexibility/cardio
  
  // Endurance & HR metrics
  averageHeartRate?: number;
  maxHeartRate?: number;
  heartRate?: number;
  calories?: number;
  pace?: string; // e.g., "5:30/km" or "1:45/100m"
  elevation?: number;
  power?: number; // watts
  cadence?: number; // rpm, or strokes per minute for rowing and swimming
  incline?: number; // percent
  floors?: number;
  hrZone1?: number;
  hrZone2?: number;
  hrZone3?: number;
  hrZone4?: number;
  hrZone5?: number;
  
  // Flexibility & mobility
  holdTime?: number; // seconds for static stretches
  flexibility?: number; // 1-10 rating
  stretchType?: string;
  bodyPart?: string;
  
  // Speed & agility
  height?: number; // jump height in cm
  drillMetric?: string; // custom metric per drill
  
  // Team sports
  performance?: string; // performance notes
  score?: number;
  opponent?: string;
  
  // General metadata
  comment?: string;
  notes?: string;
  restTime?: number; // seconds
  
  // Timestamps (optional, can be on parent log)
  timestamp?: Date;
}

export interface SuggestedPrescriptionSet {
  setIndex: number;
  targetReps?: number;
  targetLoad?: string;
  targetRPE?: number;
  targetDuration?: number;
  targetDistance?: number;
  restSec?: number;
  editable: boolean;
  confidence: number;
}

