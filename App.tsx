import { useMemo, useRef, useState } from 'react';

const parseTime = (input: string): number | null => {
  const trimmed = input.trim();
  if (trimmed === '') return null;
  return Number(trimmed);
};
import {
  DoorClosed,
  DoorOpen,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { checkAvailability, toHHMM } from '@/booking';
import type { Booking, Result } from '@/booking';
import { explainAvailability, toExplainInput } from '@/explain';
import type { ExplainResult } from '@/explain';

const ROOM_LABEL = 'Room 204 — Lecture Block B';

const formatDuration = (mins: number): string => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
};

export default function App() {
  const [bookings] = useState<Booking[]>([
    { start: 600, end: 660 },
    { start: 840, end: 930 },
    { start: 1140, end: 1200 },
  ]);
  const [blocked, setBlocked] = useState(false);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [nowInput, setNowInput] = useState('');
  const [snapshot, setSnapshot] = useState<{
    start: number | null;
    end: number | null;
    now: number | null;
    blocked: boolean;
  } | null>(null);

  const [explain, setExplain] = useState<ExplainResult | null>(null);
  const [explaining, setExplaining] = useState(false);
  const requestId = useRef(0);

  const result = useMemo(
    () =>
      snapshot
        ? checkAvailability(
            snapshot.start,
            snapshot.end,
            snapshot.now,
            snapshot.blocked,
            bookings
          )
        : null,
    [snapshot, bookings]
  );

  const explainInput = useMemo(
    () =>
      snapshot && result
        ? toExplainInput(result, ROOM_LABEL, snapshot.start, snapshot.end)
        : null,
    [snapshot, result]
  );

  const handleExplain = async () => {
    if (!explainInput || explaining) return;
    const id = ++requestId.current;
    setExplaining(true);
    const res = await explainAvailability(explainInput);
    if (id !== requestId.current) return; // stale: a newer check/reset happened
    setExplain(res);
    setExplaining(false);
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    requestId.current++;
    setExplaining(false);
    setExplain(null);
    setSnapshot({
      start: parseTime(startInput),
      end: parseTime(endInput),
      now: parseTime(nowInput),
      blocked,
    });
  };

  const handleReset = () => {
    setStartInput('');
    setEndInput('');
    setNowInput('');
    setBlocked(false);
    setSnapshot(null);
    requestId.current++;
    setExplaining(false);
    setExplain(null);
  };

  const sortedBookings = useMemo(
    () => [...bookings].sort((a, b) => a.start - b.start),
    [bookings]
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-lg">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
              <DoorClosed className="h-6 w-6 text-teal-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Smart Campus
              </h1>
              <p className="text-sm text-slate-400">Room Availability Checker</p>
            </div>
          </div>
        </header>

        {/* Room status card */}
        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {blocked ? (
                <Lock className="h-5 w-5 text-rose-400 shrink-0" />
              ) : (
                <Unlock className="h-5 w-5 text-emerald-400 shrink-0" />
              )}
              <div>
                <p className="text-sm font-semibold">Room 204 — Lecture Block B</p>
                <p
                  className={`text-xs ${
                    blocked ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {blocked ? 'Blocked' : 'Open'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={blocked}
              onClick={() => setBlocked((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                blocked ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              aria-label="Toggle room blocked status"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  blocked ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Form */}
        <form
          onSubmit={handleCheck}
          className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4"
        >
          <TimeField
            label="Current time (now)"
            hint="Minutes after midnight, 0–1440"
            value={nowInput}
            onChange={setNowInput}
            example="e.g. 540 for 09:00"
          />
          <TimeField
            label="Requested start"
            hint="Must be after now, 0–1440"
            value={startInput}
            onChange={setStartInput}
            example="e.g. 700 for 11:40"
          />
          <TimeField
            label="Requested end"
            hint="Must be after start, max 120 min later"
            value={endInput}
            onChange={setEndInput}
            example="e.g. 760 for 12:40"
          />

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-teal-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-teal-400 active:scale-[0.98]"
            >
              Check availability
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 active:scale-[0.98]"
            >
              Reset
            </button>
          </div>
        </form>

        {/* Result */}
        {result && <ResultCard result={result} />}
        {explainInput && (
          <ExplainPanel
            onExplain={handleExplain}
            loading={explaining}
            data={explain}
          />
        )}

        {/* Existing bookings */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold">Existing bookings (read-only)</h2>
          </div>
          <ul className="space-y-2">
            {sortedBookings.map((b, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg bg-slate-800/50 px-3 py-2 text-sm"
              >
                <span className="font-mono text-slate-200">
                  {toHHMM(b.start)} – {toHHMM(b.end)}
                </span>
                <span className="text-xs text-slate-400">
                  {formatDuration(b.end - b.start)} · {b.start}–{b.end} min
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Bookings are fixed for this demo and cannot be changed. Touching
            endpoints are not treated as overlaps.
          </p>
        </section>
      </div>
    </div>
  );
}

function TimeField({
  label,
  hint,
  value,
  onChange,
  example,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  example: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-200">
        {label}
      </label>
      <input
        type="number"
        min={0}
        max={1440}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={example}
        className="w-full rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/30"
      />
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function ResultCard({ result }: { result: Result }) {
  if (result.kind === 'invalid') {
    return (
      <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
          <h2 className="text-sm font-semibold text-amber-300">
            Please fix the following:
          </h2>
        </div>
        <ul className="list-disc pl-5 text-sm text-amber-200/90 space-y-1">
          {result.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>
    );
  }

  const available = result.kind === 'available';

  return (
    <div
      className={`mb-6 rounded-2xl border p-4 sm:p-5 ${
        available
          ? 'border-emerald-500/40 bg-emerald-500/10'
          : 'border-rose-500/40 bg-rose-500/10'
      }`}
    >
      <div className="flex items-center gap-3 mb-1">
        {available ? (
          <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />
        ) : (
          <XCircle className="h-7 w-7 text-rose-400 shrink-0" />
        )}
        <div>
          <p
            className={`text-lg font-bold ${
              available ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {available ? 'Available' : 'Unavailable'}
          </p>
          <p className="text-xs text-slate-400">
            {available ? (
              <span className="inline-flex items-center gap-1">
                <DoorOpen className="h-3.5 w-3.5" /> Room is free for your window
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <DoorClosed className="h-3.5 w-3.5" /> Room cannot be booked
              </span>
            )}
          </p>
        </div>
      </div>
      {!available && (
        <ul className="mt-2 list-disc pl-5 text-sm text-rose-200/90 space-y-1">
          {result.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExplainPanel({
  onExplain,
  loading,
  data,
}: {
  onExplain: () => void;
  loading: boolean;
  data: ExplainResult | null;
}) {
  return (
    <div className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
      <button
        type="button"
        onClick={onExplain}
        disabled={loading}
        className="w-full rounded-xl border border-teal-500/50 px-4 py-2.5 text-sm font-semibold text-teal-300 transition hover:bg-teal-500/10 disabled:opacity-60"
      >
        {loading ? 'Explaining…' : 'Explain availability'}
      </button>
      {data && (
        <div className="mt-3" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {data.source === 'generated'
              ? 'Generated explanation (mock AI)'
              : 'Automatic explanation (AI unavailable)'}
          </p>
          {data.explanation ? (
            <p className="mt-1 text-sm text-slate-200">{data.explanation}</p>
          ) : (
            <p className="mt-1 text-sm text-amber-300">
              Could not explain: {data.error}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">
            This text is not a booking confirmation. The status above comes
            from the booking rules.
          </p>
        </div>
      )}
    </div>
  );
}