# F6: concerns on the practs bump belong to its route and its template, not to this fix

## .the fork

- **A — fix here**: refactor `.husky/*`, `jest.*.ts`, `src/.test/*`, `provision/github.repo/resources.ts`, and `.github/actions/report-slow-tests/*` inside this route
- **B — dispute here, reseed upstream**: these files arrived whole in commit `1d15656 feat(practs): bump to latest best`, from the `declapract-typescript-ehmpathy` template, under the prior route `v2026_12_02.declapract.upgrade`. the peer lanes see them only because `since-main` spans both routes on this branch

## .taken

B.

- the wish bounds this route to the lazy directory read; none of these files touches it
- each file is template-owned: a local edit drifts from the template and the next `declapract upgrade` overwrites it, so the fix that lasts lands in the template
- the prior route ran its own review ladder over these files
- the concerns are caught whole as a reseed dream to the template repo, so none is lost

## .rework

clean — every concern is a local refactor; any of them can land here later with no ripple into the cache code.

## .confidence

85%. the counter-case: the PR ships these files, so a reader of the PR sees them. but they ship from the prior route's commit, which the PR already names as a practs bump.

## .where

peer round i001 on `5.1.execution.from_vision`: r002 b1 n1 n2 · r003 b1 n1 · r004 b1 b2 n2 · r005 b1 b2 n1 n2 · r006 b1 n4 · r007 b1 b2 n1 n2 n3 n5 · r008 n4 · r009 b1 b2 b3 n1 n2. peer round i001 on `5.3.verification`: r002 b2 n1 (no tests on the harness modules) · r003 b1 (no real github integration test for `provision/github.repo`) · r003 b2 (no real aws, keyrack, rhx, psql tests for the harness) · r004 b1 (no tests on the harness modules). dream: `dreams/v2026_12_06.reseed.declapract-template-review-concerns.md`

## .better lever, owned by a human

a guard edit `--paths-wout` over these files would keep them out of this route's lanes; it needs `rhx route.mutate grant allow`.

## .verdict

open — for the wisher at the end.
