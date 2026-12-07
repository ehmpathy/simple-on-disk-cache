# F2 · local acceptance keyrack mode: `lenient`

## .the fork

`jest.acceptance.prepare.ts` (template) calls `useKeyrack({ mode: 'strict' })`. the extended mechanic role keyrack (`rhachet-roles-ehmpathy` 1.46.0) lists `OPENROUTER_API_KEY` under `env.test`, a key this cache never uses. either:
- **a**: switch the call to `mode: 'lenient'` in this repo
- **b**: keep `strict`; a human fills `OPENROUTER_API_KEY` on every dev machine
- **c**: drop the mechanic extend from `.agent/keyrack.yml`

## .taken

**a**. `useKeyrack` documents `lenient` as the org default, and already forces `strict` where the repo declares aws auth, so the strictness that matters survives. **b** pushes an irrelevant secret onto every dev machine. **c** fights `rhachet init --keys`, which re-adds the extend on every prepare, and drops keys the mechanic role's own skills need.

the strict call is deliberate upstream (declapract-typescript-ehmpathy behavior `fix-test-creds`: "all declared keys must be present"). the defect sits at the seam: a role's skill key lands in the test env that tests source strictly. both upstream owners get a reseed dream.

## .rework

clean: one argument in one file. caveat: the next declapract upgrade may rewrite `jest.acceptance.prepare.ts` back to `strict`. the cause sits upstream in the declapract-typescript-ehmpathy template; a dream should carry it there.

## .confidence

85%. doubt: the template author may want strict on purpose for test-env keys; and a repo-local override drifts from the template.

## .where

`jest.acceptance.prepare.ts` · `src/.test/useKeyrack.ts` (mode default) · `.agent/keyrack.yml`

## .verdict

awaits human review.
