# F3: a caller's promise is marked handled at build

## .the fork

when a caller passes a promise (F2) that rejects, and no op runs before it settles:

- **A — leave it**: the cache attaches no handler until the first op; node reports an unhandled rejection on the caller's promise
- **B — mark it handled**: at build, attach a no-op `.catch` to a promise input (no i/o, no getter call); the first op still awaits the original promise and rejects with its error

## .taken

B.

- the wish forbids "an unhandled rejection at load"; under A, a rejected promise input reproduces the exact surf-school-app crash through a different shape
- the attach is a pure in-memory act; the "no i/o at build" outcome stands
- the mark applies to a native promise only (`util.types.isPromise`, true across realms). a thenable is never touched at build: a lazy thenable starts its work in `then`, so its `then` waits for the first op, and `[g001]` stands for it too
- bound: it works only for a promise passed in the tick it was made. one that rejected in an earlier tick was already flagged by node; no cache can undo that. case=5's hint routes such a caller to a getter

## .rework

clean — one line at build, guarded by the promise branch.

## .confidence

80%. one could argue a caller who built a rejected promise owns its handler; B absorbs a fault the caller's own code left open.

## .where

`1.vision.yield.md` — evaluation, edgecases · `1.vision.experience.case=5.promise-rejects-at-build.md`

## .verdict

open — for the wisher at the end.
