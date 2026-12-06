import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import type { DirectoryToPersistTo } from '@/src/domain.objects/DirectoryToPersistTo';

import { getDirectoryToPersistTo } from './getDirectoryToPersistTo';

/**
 * unit coverage for the directory read, apart from the two-stage memo
 *
 * .why = the read calls a getter and awaits all else as is; a failure must surface as the read
 *        failure for the kind the caller passed, with the cause attached, and never at the call site
 */
const directoryLocal: DirectoryToPersistTo = { local: { path: '/tmp/x' } };

describe('getDirectoryToPersistTo', () => {
  given('[case1] a plain value', () => {
    when('[t0] the directory is read', () => {
      then('it gives the value as is', async () => {
        const directory = await getDirectoryToPersistTo({
          directory: directoryLocal,
          kind: 'value',
        });
        expect(directory).toBe(directoryLocal);
      });
    });
  });

  given('[case2] a promise that fulfills', () => {
    when('[t0] the directory is read', () => {
      then('it gives the fulfilled value', async () => {
        const directory = await getDirectoryToPersistTo({
          directory: (async () => directoryLocal)(),
          kind: 'promise',
        });
        expect(directory).toBe(directoryLocal);
      });
    });
  });

  given('[case3] a getter that gives a directory', () => {
    when('[t0] the directory is read', () => {
      then('it calls the getter once and gives its value', async () => {
        const calls = { count: 0 }; // .note = deliberate mutation: the count is the observation
        const directory = await getDirectoryToPersistTo({
          directory: async () => {
            calls.count += 1;
            return directoryLocal;
          },
          kind: 'getter',
        });
        expect(directory).toBe(directoryLocal);
        expect(calls.count).toEqual(1);
      });
    });
  });

  given('[case4] a getter that rejects', () => {
    when('[t0] the directory is read', () => {
      then(
        'it rejects with the getter read failure and the cause',
        async () => {
          const cause = new Error('ssm param absent');
          const error = await getError(
            getDirectoryToPersistTo({
              directory: async () => {
                throw cause;
              },
              kind: 'getter',
            }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain(
            'the `directory` getter rejected: ssm param absent.',
          );
          expect(error.cause).toBe(cause);
        },
      );
    });
  });

  given('[case5] a getter that throws sync', () => {
    when('[t0] the directory is read', () => {
      then(
        'the throw surfaces as a rejection with the getter read failure, never at the call site',
        async () => {
          const cause = new Error('thrown sync');
          const getterSync = (() => {
            throw cause;
          }) as unknown as () => Promise<DirectoryToPersistTo>; // .note = a sync throw the async type cannot express
          const promise = getDirectoryToPersistTo({
            directory: getterSync,
            kind: 'getter',
          });
          const error = await getError(promise);
          expect(error.message).toContain(
            'the `directory` getter rejected: thrown sync.',
          );
          expect(error.cause).toBe(cause);
        },
      );
    });
  });

  given('[case6] a promise that rejects', () => {
    when('[t0] the directory is read', () => {
      then(
        'it rejects with the promise read failure, which names the getter shape',
        async () => {
          const cause = new Error('region is absent');
          const error = await getError(
            getDirectoryToPersistTo({
              directory: (async (): Promise<DirectoryToPersistTo> => {
                throw cause;
              })(),
              kind: 'promise',
            }),
          );
          expect(error.message).toContain(
            'the `directory` promise rejected: region is absent.',
          );
          expect(error.message).toContain('to fix: pass a getter');
          expect(error.cause).toBe(cause);
        },
      );
    });
  });
});
