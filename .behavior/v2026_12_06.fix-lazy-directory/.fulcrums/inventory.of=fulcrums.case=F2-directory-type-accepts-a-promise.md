# F2: widen the directory type to accept a promise

## .the fork

- **A — keep the type**: `DirectoryToPersistTo | (() => Promise<DirectoryToPersistTo>)`; a promise works at runtime but needs a cast
- **B — widen it**: add `| Promise<DirectoryToPersistTo>`

## .taken

B.

- the wish names three shapes — "a value, a promise, or a getter" — and asks that a promise work "as before"
- `getDirectoryToPersistTo` already awaits a non-function input, so a promise works at runtime today; only the type refuses it
- a union widen is additive: no extant caller breaks, and `with-simple-cache` derives its type from ours (`ProcedureInput<typeof createCache>['directory']`), so it gains the shape for free

## .rework

clean — one union member in two signatures (`createCache`, `getDirectoryToPersistTo`).

## .confidence

85%. the wish may have meant "a getter that returns a promise" by "a promise"; B serves both reads.

## .where

`1.vision.yield.md` — the solution · `1.vision.experience.case=4.value-and-promise-unchanged.md`

## .verdict

open — for the wisher at the end.
