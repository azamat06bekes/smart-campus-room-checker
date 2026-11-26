# AGENTS.md

## Project
Smart Campus room availability checker; one room, fictional data (React + TypeScript + Tailwind).
User story: as a student, I want to check a room's availability so I can choose a valid booking time.

## Structure
- src/App.tsx: main screen and UI
- src/booking.ts: pure booking rules (to be extracted)

## Constraints
- Preserve AC1-AC6; no backend, login, database or booking creation.
- AC1: reject start >= end and past requests.
- AC2: reject durations longer than 120 minutes.
- AC3: reject a blocked room.
- AC4: reject overlaps; allow bookings touching only at endpoints.
- AC5: do not mutate booking data.
- AC6: keep clear desktop/mobile feedback.

## Engineering rules
- Prefer pure functions and minimal changes; use at most 2 justified patterns.
- No Singleton, Factory or unnecessary class hierarchies.
- Do not change the existing UI, texts, styling or fixture data.

## Commands
- Install: npm install
- Test: npm test
- Build: npm run build

## Verification
- Run existing tests and add focused regression tests.
- Do not weaken or delete existing assertions.
- Report changed files, rationale and test evidence.