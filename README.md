# Smart Campus — Room Availability Checker

Single-page demo (React + TypeScript + Tailwind, Vite). One fictional room, fixed fictional bookings,
no login, no database, no backend. The user enters "now", a requested start and end
(minutes after midnight, 0–1440) and sees whether the room is available.

## Rules (acceptance criteria)
- AC1 reject start >= end and requests not strictly after "now"
- AC2 reject durations over 120 minutes
- AC3 reject when the room is blocked
- AC4 reject overlaps with existing bookings; touching endpoints are allowed
- AC5 booking data is never mutated
- AC6 clear feedback on desktop and mobile

## Commands
| Purpose | Command |
|---|---|
| Install | `npm install` |
| Dev server | `npm run dev` |
| Tests | `npm test` |
| Lint | `npm run lint` |
| Type-check | `npm run typecheck` |
| Build | `npm run build` |

## Layout
- `src/booking.ts` — pure rules (`checkAvailability`, `overlaps`, `toHHMM`)
- `src/booking.test.ts` — unit tests
- `src/App.tsx` — UI and fixture bookings
- `AGENTS.md` — rules and boundaries for AI coding agents

## Environment
No environment variables or secrets are needed.
