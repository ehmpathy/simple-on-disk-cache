# F1: a failed directory read clears the memo

## .the fork

- **A — memoize the rejection**: the first read's promise is kept whatever its outcome; every later op rejects with the same error, forever
- **B — clear on failure**: a rejected read is dropped from the memo; ops that awaited it reject, and the next op starts a fresh read

## .taken

B.

- the surf-school-app cause is environmental (no region, ssm unreachable): transient by nature. A would turn one early request into a process-lifetime outage of the cache
- the wish's "once, and memoized" is met on the success path; it says naught of retry after failure
- concurrent first ops still share one read (the memo keeps the in-flight promise until it settles)

## .rework

clean — one branch in the memo helper (`catch → clear → rethrow`). to revert to A is a delete of that branch; no caller sees a contract change.

the clear must check identity: clear only if the memo still points at the read that failed. else a late clear, run after a newer read already began, would wipe that newer read and start a third.

## .confidence

75%. the wish reads "read once"; a wisher who meant "once, ever, success or failure" would choose A.

## .where

`1.vision.yield.md` — the solution, the evaluation, what is awkward · `1.vision.experience.case=3.getter-rejects-on-op.md`

## .verdict

open — for the wisher at the end.
