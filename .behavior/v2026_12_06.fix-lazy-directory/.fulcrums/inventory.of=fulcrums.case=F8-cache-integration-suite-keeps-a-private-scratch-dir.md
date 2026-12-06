# F8: the `cache › local` integration suite keeps a private scratch dir; the cross-process race is caught as a dream

## .the fork

- **A — restore the shared dir**: the suite shares `src/__tmp__` with `cache.conditionals.integration.test.ts`, so a parallel worker may lose a valid-keys write and fail the run at random
- **B — a private dir, and the race caught for its own fix**: the suite runs in `src/__tmp__/cache.integration`; the lost update across processes goes to a dream with its shape of fix

## .taken

B.

- the lost update is real and older than this branch: `origin/main` already has the shared dir, and the dream `.dream/2026_12_06.valid-keys-index-lost-update-across-processes.dream.md` records the shape of the race (two processes read the old valid-keys index, the later write drops the earlier key) and of its fix
- a run that fails at random on a shared dir says little about this route's cure; ci hit it once (`expected "3", received undefined`)
- the cure for the race is a change to the valid-keys write path: a separate route, with a clean rework and its own proof. the private dir hides no behavior this route changed
- the route claims no coverage of the cross-process case; the dream owes it

## .rework

clean — a revert of the path in one test file.

## .confidence

70%. the reviewer reads the shared dir as an implicit cross-process check; it was an accident of two suites that share a path, with no assertion on the race.

## .where

peer round i004 on `5.3.verification`: r012 blocker.1.

## .verdict

open — for the wisher at the end.
