# g001 — a built cache does no i/o

## .surface

`createCache({ directory })` — the public package export

## .promise

a call to `createCache` returns a cache and does no i/o: it calls no `directory` getter, awaits no `directory` promise, and creates no local directory.

the `directory` input is read on the first op (`get`, `set`, `keys`, `version`), once per success, and that op is where a read failure surfaces — never as an unhandled rejection at load.

## .cases

| case | what is true |
|---|---|
| baseline | a module that builds a cache at load imports with no getter call and no local directory created |
| boundary | a getter that rejects: the module still imports; the first op rejects with the cause; the next op reads again |
| boundary | a promise that rejects before any op: no unhandled rejection; every op rejects with the cause |
| boundary | concurrent first ops: one read serves them all |
| boundary | a plain value: behaves as before — the first op creates the local directory |
| boundary | a thenable that is not a native promise: its `then` is not called at build; the first op calls it |
| boundary | a getter that gives a value of neither shape: the op rejects with the fix; the next op calls the getter again, so a getter that stays broken costs one call per op that finds no read in flight |
| boundary | an invalid key: the op rejects on the key, and the directory is not read |

## .since

the next patch after v1.8.1

## .relies on

- `i001-one-directory-read-per-success`

## .exclusions

observable today, promised never — do not build on these:

- the text of the read-failure and create-failure messages; only the error class (`MalfunctionError`) and an attached `cause` are promised
- which op runs the read first among concurrent first ops
- the stack a read failure carries: concurrent ops share one read, so they reject with one error object, and its frames depend on the runtime; the `cause` carries the getter's own stack
- whether a rejected promise input is re-awaited on each op or its failure replayed
