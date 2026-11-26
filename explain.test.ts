import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  explainAvailability,
  mockAdapter,
  toExplainInput,
  validateInput,
  validateOutput,
  fallbackText,
  buildPrompt,
  type Adapter,
  type ExplainInput,
} from '@/explain';
import { checkAvailability, type Booking } from '@/booking';

const FIXTURE_BOOKINGS: Booking[] = [
  { start: 600, end: 660 },
  { start: 840, end: 930 },
  { start: 1140, end: 1200 },
];

const input = (overrides: Partial<ExplainInput> = {}): ExplainInput => ({
  roomLabel: 'Room 204 — Lecture Block B',
  startMin: 700,
  endMin: 760,
  isAvailable: true,
  reasonCode: 'OK',
  ...overrides,
});

const okAdapter: Adapter = async () => ({
  explanation: 'Good news, the room is free for your slot.',
});

afterEach(() => {
  vi.useRealTimers();
});

// T1–T3: explanations for the three checker outcomes, mapped via toExplainInput.
describe('decision explanations (T1–T3)', () => {
  it('T1: explains an available decision', async () => {
    const result = checkAvailability(700, 760, 540, false, FIXTURE_BOOKINGS);
    const explainInput = toExplainInput(result, 'Room 204', 700, 760);
    expect(explainInput).not.toBeNull();
    const out = await explainAvailability(explainInput!, okAdapter);
    expect(out.source).toBe('generated');
    expect(out.error).toBeUndefined();
    expect(out.explanation).toBe('Good news, the room is free for your slot.');
  });

  it('T2: explains an overlap rejection with the conflicting window', async () => {
    const result = checkAvailability(650, 700, 540, false, FIXTURE_BOOKINGS);
    const explainInput = toExplainInput(result, 'Room 204', 650, 700);
    expect(explainInput).toMatchObject({ isAvailable: false, reasonCode: 'OVERLAP' });
    const out = await explainAvailability(explainInput!, mockAdapter);
    expect(out.source).toBe('generated');
    expect(out.explanation).toBe(
      'Room 204 is not available for 10:50–11:40 because it overlaps with an existing booking.'
    );
  });

  it('T3: explains a blocked-room rejection', async () => {
    const result = checkAvailability(700, 760, 540, true, FIXTURE_BOOKINGS);
    const explainInput = toExplainInput(result, 'Room 204', 700, 760);
    expect(explainInput).toMatchObject({ isAvailable: false, reasonCode: 'ROOM_BLOCKED' });
    const out = await explainAvailability(explainInput!, mockAdapter);
    expect(out.source).toBe('generated');
    expect(out.explanation).toBe(
      'Room 204 is not available for 11:40–12:40 because the room is currently blocked.'
    );
  });
});

// T4–T8: input validation gates; every rejection yields a fallback with an error, no adapter call.
describe('input validation (T4–T8)', () => {
  it('T4: rejects a non-boolean isAvailable before calling the adapter', async () => {
    const bad = { ...input(), isAvailable: 'yes' as unknown as boolean };
    const spy = vi.fn(okAdapter);
    const out = await explainAvailability(bad, spy);
    expect(spy).not.toHaveBeenCalled();
    expect(out.source).toBe('fallback');
    expect(out.explanation).toBe('');
    expect(out.error).toBe('isAvailable must be boolean.');
  });

  it('T5: rejects an empty room label', () => {
    expect(validateInput(input({ roomLabel: '   ' }))).toBe('Room label is empty.');
  });

  it('T6: rejects a room label longer than 60 characters', () => {
    const long = 'R'.repeat(61);
    expect(validateInput(input({ roomLabel: long }))).toBe('Room label is too long.');
  });

  it('T7: rejects a room label containing control characters', () => {
    expect(validateInput(input({ roomLabel: 'Room\u0000 204' }))).toBe(
      'Room label has control characters.'
    );
  });

  it('T8: rejects a reason code that contradicts the status', () => {
    expect(validateInput(input({ reasonCode: 'ROOM_BLOCKED' }))).toBe(
      'Reason code does not match status.'
    );
  });
});

// T9–T11: timeout fallback — a slow adapter must lose the race and produce the deterministic text.
describe('timeout fallback (T9–T11)', () => {
  it('T9: falls back when the adapter misses the deadline', async () => {
    vi.useFakeTimers();
    const slow: Adapter = (_i) =>
      new Promise((resolve) => setTimeout(resolve, 5000));
    const pending = explainAvailability(input(), slow, 1000);
    const assertion = expect(pending).resolves.toEqual({
      explanation: 'Room 204 — Lecture Block B is available for 11:40–12:40.',
      source: 'fallback',
      error: 'Timeout',
    });
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it('T10: falls back when the adapter rejects', async () => {
    const failing: Adapter = async () => {
      throw new Error('boom');
    };
    const out = await explainAvailability(input(), failing);
    expect(out).toEqual({
      explanation: 'Room 204 — Lecture Block B is available for 11:40–12:40.',
      source: 'fallback',
      error: 'boom',
    });
  });

  it('T11: reports an unknown rejection as "Unknown error"', async () => {
    const failing: Adapter = async () => {
      throw 'nope';
    };
    const out = await explainAvailability(input(), failing);
    expect(out.source).toBe('fallback');
    expect(out.error).toBe('Unknown error');
  });
});

// T12–T14: untrusted model output is rejected on contradiction or markup.
describe('output validation (T12–T14)', () => {
  it('T12: rejects output claiming availability when the checker says unavailable', () => {
    const out = validateOutput(
      { explanation: 'Room 204 is available for 11:40.' },
      input({ isAvailable: false, reasonCode: 'OVERLAP' })
    );
    expect(out).toBe('Contradicts checker (unavailable).');
  });

  it('T13: rejects output claiming unavailability when the checker says available', () => {
    const out = validateOutput(
      { explanation: 'Unfortunately, the room is not available.' },
      input()
    );
    expect(out).toBe('Contradicts checker (available).');
  });

  it('T14: rejects output containing markup characters', () => {
    const out = validateOutput(
      { explanation: '<b>Room 204 is free.</b>' },
      input()
    );
    expect(out).toBe('Output contains markup.');
  });
});

// T15: a "not ... free" phrasing must be read as a negative, not flip the decision.
describe('negation regression (T15)', () => {
  it('T15: accepts "will not be free" as a valid unavailable explanation', () => {
    const out = validateOutput(
      { explanation: 'Room 204 will not be free at 11:40.' },
      input({ isAvailable: false, reasonCode: 'OVERLAP' })
    );
    expect(out).toBeNull();
  });
});

// T16–T18: fallback text, prompt, and invalid-request mapping.
describe('fallback text and prompt (T16–T18)', () => {
  it('T16: fallback for an unavailable room names the overlap reason', () => {
    expect(fallbackText(input({ isAvailable: false, reasonCode: 'OVERLAP' }))).toBe(
      'Room 204 — Lecture Block B is not available for 11:40–12:40 because it overlaps with an existing booking.'
    );
  });

  it('T17: prompt sends hh:mm times and JSON-encodes the facts', () => {
    const p = buildPrompt(input());
    expect(p.system).toContain('Use ONLY the facts');
    const parsed = JSON.parse(p.user);
    expect(parsed).toEqual({
      room: 'Room 204 — Lecture Block B',
      from: '11:40',
      to: '12:40',
      isAvailable: true,
      reasonCode: 'OK',
    });
  });

  it('T18: maps an invalid checker result to no explain input', () => {
    const invalid = checkAvailability(500, 560, 540, false, FIXTURE_BOOKINGS);
    expect(toExplainInput(invalid, 'Room 204', 500, 560)).toBeNull();
  });
});
