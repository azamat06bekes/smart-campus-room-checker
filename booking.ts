export type Booking = { start: number; end: number };

export const toHHMM = (mins: number): string => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

export const overlaps = (a: Booking, b: Booking): boolean =>
  a.start < b.end && b.start < a.end;

export type Result =
  | { kind: 'available' }
  | { kind: 'unavailable'; reasons: string[] }
  | { kind: 'invalid'; reasons: string[] };

export function checkAvailability(
  start: number | null,
  end: number | null,
  now: number | null,
  blocked: boolean,
  bookings: Booking[]
): Result {
  const reasons: string[] = [];

  const validateField = (val: number | null, label: string): number | null => {
    if (val === null) {
      reasons.push(`${label} is required.`);
      return null;
    }
    if (!Number.isInteger(val)) {
      reasons.push('Time must be a whole number of minutes.');
      return null;
    }
    return val;
  };

  const s = validateField(start, 'Start time');
  const e = validateField(end, 'End time');
  const n = validateField(now, 'Current time (now)');

  if (s === null || e === null || n === null) return { kind: 'invalid', reasons };

  if (s < 0 || s > 1440)
    reasons.push('Start time must be between 0 and 1440 (inclusive).');
  if (e < 0 || e > 1440)
    reasons.push('End time must be between 0 and 1440 (inclusive).');
  if (n < 0 || n > 1440)
    reasons.push('Current time must be between 0 and 1440 (inclusive).');

  if (s >= e)
    reasons.push('Start time must be strictly less than end time.');

  if (s <= n) {
    reasons.push('Start time must be strictly greater than the current time.');
  }

  const duration = e - s;
  if (duration > 120) {
    reasons.push(
      `Duration must not exceed 120 minutes (you entered ${duration} minutes).`
    );
  }

  if (reasons.length > 0) return { kind: 'invalid', reasons };

  if (blocked) {
    return {
      kind: 'unavailable',
      reasons: ['The room is currently blocked and cannot accept any booking.'],
    };
  }

  const overlapping = bookings.filter((b) => overlaps({ start: s, end: e }, b));
  if (overlapping.length > 0) {
    return {
      kind: 'unavailable',
      reasons: [
        `Your request overlaps with an existing booking: ${overlapping
          .map((b) => `${toHHMM(b.start)}–${toHHMM(b.end)}`)
          .join(', ')}.`,
      ],
    };
  }

  return { kind: 'available' };
}
