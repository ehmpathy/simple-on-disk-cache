# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| `case=F1-failed-read-clears-the-memo` | a failed directory read is not memoized; the next op reads again | clean | best-guessed, open | 75% |
| `case=F2-directory-type-accepts-a-promise` | widen the `directory` type to accept a promise | clean | best-guessed, open | 85% |
| `case=F3-rejected-promise-marked-handled-at-build` | a caller's promise is marked handled at build; its error replays on the first op | clean | best-guessed, open | 80% |
| `case=F4-directory-read-failure-wraps-in-malfunction` | a failed directory read rejects the op with a `MalfunctionError` that carries the cause + a hint | clean | best-guessed, open | 80% |
| `case=F5-directory-create-failure-stays-malfunction` | a failed local directory create stays one `MalfunctionError` class, not split by errno | clean | best-guessed, open | 70% |
| `case=F6-practs-bump-concerns-belong-to-their-route` | peer concerns on the practs-bump files are disputed here and reseeded to the template | clean | best-guessed, open | 85% |
| `case=F7-unit-transformer-suites-stay-caselists` | the two unit caselist suites stay data-driven; every scenario suite takes given/when/then | clean | best-guessed, open | 90% |
| `case=F8-cache-integration-suite-keeps-a-private-scratch-dir` | the `cache › local` integration suite keeps a private scratch dir; the cross-process race is caught as a dream | clean | best-guessed, open | 70% |
| `case=F9-residual-acceptance-nitpicks-stay-out-of-scope` | acceptance nitpicks that ask for a product or tool change stay out of this route | clean | best-guessed, open | 75% |
