/**
 * SM-2 Spaced Repetition Algorithm
 *
 * Tracks: interval (days), repetition count, easiness factor (EF >= 1.3)
 * Grade: 0-5 (5 = perfect, 0 = blackout)
 *
 * On grade >= 3 (successful):
 *   rep 0 → interval = 1 day
 *   rep 1 → interval = 6 days
 *   rep N → interval = round(prev_interval * EF)
 *
 * On grade < 3 (failed):
 *   Reset repetition to 0, interval to 1
 *
 * EF always updated: EF + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))
 * EF minimum: 1.3
 */

export interface SM2State {
  interval: number; // days until next review
  repetition: number; // consecutive correct responses
  easiness_factor: number; // minimum 1.3, initial 2.5
}

export interface SM2Result extends SM2State {
  next_review_date: string; // ISO date string
}

export function calculateSM2(state: SM2State, grade: number): SM2Result {
  let { interval, repetition, easiness_factor } = state;

  if (grade >= 3) {
    // Successful recall
    switch (repetition) {
      case 0:
        interval = 1;
        break;
      case 1:
        interval = 6;
        break;
      default:
        interval = Math.round(interval * easiness_factor);
    }
    repetition += 1;
  } else {
    // Failed — reset
    repetition = 0;
    interval = 1;
  }

  // Update easiness factor (always, regardless of grade)
  easiness_factor =
    easiness_factor +
    (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
  if (easiness_factor < 1.3) easiness_factor = 1.3;

  // Calculate next review date
  const next = new Date();
  next.setDate(next.getDate() + interval);

  return {
    interval,
    repetition,
    easiness_factor,
    next_review_date: next.toISOString(),
  };
}

/** Initial SM-2 state for a newly mastered node */
export const INITIAL_SM2: SM2State = {
  interval: 0,
  repetition: 0,
  easiness_factor: 2.5,
};
