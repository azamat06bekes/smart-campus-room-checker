import { describe, expect, it } from 'vitest';
import { checkAvailability, type Booking } from '@/booking';
import { overlaps, toHHMM } from '@/booking';

const FIXTURE_BOOKINGS: Booking[] = [
  { start: 600, end: 660 },
  { start: 840, end: 930 },
  { start: 1140, end: 1200 },
];

const NOW = 540;

const check = (
  start: number | null,
  end: number | null,
  { now = NOW, blocked = false, bookings = FIXTURE_BOOKINGS } = {}
) => checkAvailability(start, end, now, blocked, bookings);

describe('AC1: start must be before end and after now', () => {
  it('rejects a start time before the current time', () => {
    // AC1: a request starting before now is in the past and must be rejected.
    expect(check(500, 560)).toEqual({
      kind: 'invalid',
      reasons: ['Start time must be strictly greater than the current time.'],
    });
  });

  it('rejects a start time equal to the current time', () => {
    // AC1: start must be strictly greater than now, so start == now is rejected.
    expect(check(NOW, 600)).toMatchObject({
      kind: 'invalid',
      reasons: ['Start time must be strictly greater than the current time.'],
    });
  });

  it('rejects a reversed interval where start is after end', () => {
    // AC1: start >= end must be rejected.
    expect(check(720, 700)).toMatchObject({
      kind: 'invalid',
      reasons: ['Start time must be strictly less than end time.'],
    });
  });

  it('rejects a zero-length interval where start equals end', () => {
    // AC1: start == end is a zero-length request and must be rejected.
    expect(check(700, 700)).toMatchObject({
      kind: 'invalid',
      reasons: ['Start time must be strictly less than end time.'],
    });
  });
});

describe('AC2: durations are limited to 120 minutes', () => {
  it('rejects a 121-minute duration', () => {
    // AC2: 121 minutes exceeds the 120-minute maximum and must be rejected.
    expect(check(700, 821)).toMatchObject({
      kind: 'invalid',
      reasons: [
        'Duration must not exceed 120 minutes (you entered 121 minutes).',
      ],
    });
  });

  it('accepts a duration of exactly 120 minutes', () => {
    // AC2: exactly 120 minutes is the allowed maximum and must be accepted.
    expect(check(700, 820)).toEqual({ kind: 'available' });
  });
});

describe('AC3: a blocked room rejects every booking', () => {
  it('reports a valid request as unavailable when the room is blocked', () => {
    // AC3: a blocked room must reject an otherwise valid request.
    expect(check(700, 760, { blocked: true })).toEqual({
      kind: 'unavailable',
      reasons: ['The room is currently blocked and cannot accept any booking.'],
    });
  });
});

describe('AC4: overlapping bookings are rejected', () => {
  it('rejects a request that partially overlaps the start of a booking', () => {
    // AC4: 650-700 overlaps the 600-660 booking and must be rejected.
    expect(check(650, 700)).toMatchObject({ kind: 'unavailable' });
  });

  it('rejects a request that contains an existing booking', () => {
    // AC4: 830-940 fully contains the 840-930 booking and must be rejected.
    expect(check(830, 940)).toMatchObject({ kind: 'unavailable' });
  });

  it('rejects a request that sits inside an existing booking', () => {
    // AC4: 850-900 lies inside the 840-930 booking and must be rejected.
    expect(check(850, 900)).toMatchObject({ kind: 'unavailable' });
  });

  it('rejects a request identical to an existing booking', () => {
    // AC4: 840-930 matches an existing booking exactly and must be rejected.
    expect(check(840, 930)).toEqual({
      kind: 'unavailable',
      reasons: [
        'Your request overlaps with an existing booking: 14:00–15:30.',
      ],
    });
  });
});

describe('AC4: bookings touching only at endpoints are allowed', () => {
  it('accepts a request that starts exactly when an existing booking ends', () => {
    // AC4: 660-700 starts at the end of the 600-660 booking and must be accepted.
    expect(check(660, 700)).toEqual({ kind: 'available' });
  });

  it('accepts a request that ends exactly when an existing booking starts', () => {
    // AC4: 780-840 ends at the start of the 840-930 booking and must be accepted.
    expect(check(780, 840)).toEqual({ kind: 'available' });
  });
});

describe('day boundary of 1440 minutes (UI input range, not a numbered AC)', () => {
  it('accepts a request that ends at 1440', () => {
    // Not an AC in AGENTS.md: 1440 is the inclusive upper bound of the input range and must be accepted.
    expect(check(1380, 1440)).toEqual({ kind: 'available' });
  });

  it('rejects a request that ends at 1441', () => {
    // Not an AC in AGENTS.md: 1441 is beyond the inclusive input range and must be rejected with a clear reason (AC6 feedback).
    expect(check(1381, 1441)).toMatchObject({
      kind: 'invalid',
      reasons: ['End time must be between 0 and 1440 (inclusive).'],
    });
  });
});

describe('AC6: malformed input is rejected explicitly', () => {
  it('reports a missing start time', () => {
    // AC6: an empty start time must produce a clear, explicit reason.
    expect(check(null, 700)).toEqual({
      kind: 'invalid',
      reasons: ['Start time is required.'],
    });
  });

  it('reports a non-integer time', () => {
    // AC6: fractional minutes must be rejected with a clear reason.
    expect(check(700.5, 760)).toEqual({
      kind: 'invalid',
      reasons: ['Time must be a whole number of minutes.'],
    });
  });

  it('reports NaN as a non-integer time', () => {
    // AC6: NaN from unparseable input must be rejected with a clear reason.
    expect(check(Number.NaN, 760)).toEqual({
      kind: 'invalid',
      reasons: ['Time must be a whole number of minutes.'],
    });
  });
});

describe('AC5: booking data is never mutated', () => {
  it('leaves frozen bookings and their values unchanged after every call', () => {
    // AC5: the booking list must be identical after checks that accept, reject, and overlap.
    const bookings: Booking[] = FIXTURE_BOOKINGS.map((b) => Object.freeze({ ...b }));
    Object.freeze(bookings);
    const snapshot = structuredClone(bookings);

    check(700, 760, { bookings });
    check(650, 700, { bookings });
    check(700, 821, { bookings });
    check(700, 760, { blocked: true, bookings });

    expect(bookings).toEqual(snapshot);
  });
});

// ---- Practice #10: regression tests added for risk R-04 (untested branches) ----

describe('R-04 regression: current time (now) range is validated', () => {
  it('rejects a negative current time', () => {
    // Previously untested branch: now < 0 must be rejected with a clear reason.
    expect(check(700, 760, { now: -5 })).toEqual({
      kind: 'invalid',
      reasons: ['Current time must be between 0 and 1440 (inclusive).'],
    });
  });

  it('rejects a current time above 1440', () => {
    // Previously untested branch: now > 1440 is rejected (and start can no longer be after now).
    expect(check(700, 760, { now: 1441 })).toEqual({
      kind: 'invalid',
      reasons: [
        'Current time must be between 0 and 1440 (inclusive).',
        'Start time must be strictly greater than the current time.',
      ],
    });
  });
});

describe('R-04 regression: helper functions are pinned directly', () => {
  it('formats minutes as HH:MM, including the 24:00 end-of-day value', () => {
    expect(toHHMM(0)).toBe('00:00');
    expect(toHHMM(540)).toBe('09:00');
    expect(toHHMM(1440)).toBe('24:00');
  });

  it('treats touching intervals as non-overlapping and is symmetric', () => {
    const a = { start: 600, end: 660 };
    const b = { start: 660, end: 700 };
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(b, a)).toBe(false);
    expect(overlaps(a, { start: 650, end: 700 })).toBe(true);
    expect(overlaps({ start: 650, end: 700 }, a)).toBe(true);
  });
});
