import { types } from 'node:util';

/**
 * .what = mark a native promise `directory` input handled at build, so a rejection before the
 *         first op is never unhandled
 * .why = a promise is already in flight when the caller passes it; if it rejects before any op
 *        awaits it, node reports an unhandled rejection at module load
 * .note = `types.isPromise` reads the engine's own promise slot, so a promise from another realm
 *         counts and a thenable does not. a thenable may be lazy (its `then` starts the work), so
 *         it is never touched at build: its `then` runs on the first op
 * .note = not a failhide: this handler hangs off a side branch. the first op awaits the original
 *         promise, which still rejects, so the error surfaces wrapped on that op
 */
export const setDirectoryRejectionHandled = (input: {
  directory: unknown;
}): void => {
  if (!types.isPromise(input.directory)) return;
  input.directory.catch(() => undefined);
};
