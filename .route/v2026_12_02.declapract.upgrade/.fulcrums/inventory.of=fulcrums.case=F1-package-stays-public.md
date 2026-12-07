# F1 · package stays public: `"private": false`

## .the fork

the upgrade added `"private": true`, and the provision wish now reads absent-or-true as private. either:
- **a**: this package is meant public → set `"private": false` explicitly
- **b**: the org now wants it private → keep `true`, and accept that npm publish and the public repo both end

## .taken

**a**. the repo publishes to npm (`.publish-npm.yml`, v1.8.1 released), and with-simple-cache plus declastruct-github depend on it from npm. a private flag would end every release and privatize the github repo on the next provision apply. the practice name (`implicit-package-privacy`) asks for an *explicit* choice; `false` is that explicit choice.

## .whose call it is

declapract-typescript-ehmpathy `rule.forbid.fail-open-publicity` makes the backfill to `true` deliberate: visibility fails closed, and "the opt-in belongs to the repo owner alone". so this edit stands only as the owner's act. the evidence the owner already chose public: the github repo is public today and v1.8.1 sits on npm. a human owner must still confirm it before merge.

## .rework

clean: one field in package.json. reversal = flip it back.

## .confidence

97%. residual doubt: only the org could rule a move to private, and no signal says it wants one.

## .where

`package.json` · `provision/github.repo/resources.ts` (`visibility`)

## .verdict

settled: **a**, by the repo owner (uladkasach) on pr #54, with an approved review. seed S4.
