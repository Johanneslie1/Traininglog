const HABIT_COLORS = [
  'text-accent-300 border-accent-300',
  'text-info-text border-info-border',
  'text-success-text border-success-border',
  'text-warning-text border-warning-border',
  'text-activity-stretching border-activity-stretching',
  'text-error-text border-error-border',
] as const;

export function habitColorClass(habitId: string): string {
  let hash = 0;
  for (let index = 0; index < habitId.length; index += 1) {
    hash = (hash + habitId.charCodeAt(index)) % HABIT_COLORS.length;
  }
  return HABIT_COLORS[hash];
}

export function habitScheduleLabel(kind: 'check' | 'count', target?: number, unit?: string): string {
  if (kind === 'count') {
    const amount = target ?? 1;
    return unit ? `${amount} ${unit}` : String(amount);
  }
  return 'Every day';
}
