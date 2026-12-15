# F4: a failed directory read wraps in a MalfunctionError, with the cause

## .the fork

- **A — rethrow as-is**: the op rejects with the getter's own error
- **B — wrap**: the op rejects with `MalfunctionError('simple-on-disk-cache could not read its directory', { cause, hint })`

## .taken

B.

- the wish asks the failure surface "with its cause" — a wrap that carries `cause` is the literal sense
- an on-call engineer who meets `ssm unreachable` deep in a request cannot tell which cache, or that a cache was involved at all; the wrap names it and its hint names the fix
- `MalfunctionError` (exit 1, retry may help) over `ConstraintError`: the surf-school-app cause is environmental, and F1 makes a retry real. the repo already builds errors from `helpful-errors` (`InvalidOnDiskCacheKeyError`, `throwDirectoryUnsupported`)

## .rework

clean — one wrap site in the memo helper. to revert to A is to rethrow the cause.

## .confidence

80%. a caller that today matches `error instanceof SomeSsmError` on the op's rejection would need `error.cause`; no such caller is known. the radius is narrow but not zero: under node's default the old build-time rejection crashed the process at load, so no op ran; but a process with its own `unhandledRejection` handler survived the load, and its ops then rejected with the raw cause (the clamp proof's red run shows exactly that).

## .where

`1.vision.yield.md` — the solution · `1.vision.experience.case=3.getter-rejects-on-op.md` · `1.vision.experience.case=5.promise-rejects-at-build.md` (the promise variant: same wrap, a hint that names a getter as the cure, since a settled promise cannot retry)

## .verdict

open — for the wisher at the end.
