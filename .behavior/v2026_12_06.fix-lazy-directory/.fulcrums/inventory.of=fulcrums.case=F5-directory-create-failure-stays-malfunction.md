# F5: a failed local directory create stays a MalfunctionError

## .the fork

- **A — classify**: `EACCES` / `ENOTDIR` → `ConstraintError` (exit 2, caller fixes), all else → `MalfunctionError`
- **B — one class**: every mkdir fault → `MalfunctionError` (exit 1), with the cause attached and the fix named

## .taken

B.

- the mkdir runs on the first op of a live process, not at a call the caller made with a bad argument. the `directory` input was valid at build; the fault is the host's file permissions, which an operator fixes, not the code that called `get`
- the next op retries the mkdir (the memo clears on a failure), so "a retry may help" — exit 1 semantics — is literally true once the operator grants access
- one class per failure site matches F4 (the read failure), so a caller handles both directory faults the same way
- the message already names the fix (the parent path to grant), so the class is not what carries the remedy

## .rework

clean — one throw site in `throwDirectoryCreateFailure`; a classifier on `asErrorCode(cause)` would split it in place.

## .confidence

70%. the counter-case is fair: a relative path a caller typed wrong is a caller-fix. no caller is known to branch on the class of this error.

## .where

`src/domain.operations/directory/throwDirectoryCreateFailure.ts` · raised by peer review r006 nitpick.1 (arch-hazards-maintenance)

## .verdict

open — for the wisher at the end.
