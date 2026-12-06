# F7: the two unit caselist suites stay data-driven; every scenario suite takes given/when/then

## .the fork

- **A — one form everywhere**: rewrite every new unit suite as `given` / `when` / `then`, the caselists included
- **B — form by shape**: a suite whose cases are scenarios takes `given` / `when` / `then`; a suite whose cases are a table of input and expected output stays a data-driven caselist

## .taken

B.

- `rule.require.given-when-then` requires the form for integration tests and expects it for unit tests; `rule.prefer.data-driven` prefers caselists "especially unit tests of transformers". the two meet only on transformer tables, and there the more specific rule wins
- two new unit suites are tables: `asDirectoryInputKind.test.ts` (`TEST_CASES.forEach`) and `asDirectoryToPersistTo.test.ts` (`BAD_CASES.forEach`, `RETRY_CASES.forEach`). they stay caselists
- the other eight new unit suites are scenarios, and each now uses `given` / `when` / `then`: `asError`, `asErrorMessage`, `withMemoUntilFailure`, `setDirectoryRejectionHandled`, `throwDirectoryReadFailure`, `throwDirectoryCreateFailure`, `asLazyDirectoryToPersistTo`, `getDirectoryToPersistTo`

## .rework

clean — each suite is self-contained; a reshape touches only its own file and changes no assertion.

## .confidence

90%. the round-one form of this fulcrum claimed most of the nine suites were tables; seven were scenarios, so that claim was wrong and those seven were reshaped. the reviewer conceded the two that are tables.

## .where

peer round i001 on `5.3.verification`: r007 nitpick.1; i002: r007 nitpick.1.

## .verdict

open — for the wisher at the end.
