import { sdkAwsS3 } from 'sdk-aws-s3';
import { getError, given, then, when } from 'test-fns';
import { withSimpleCacheAsync } from 'with-simple-cache';

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
// blackbox: import only through the package's public contract entry (src/index.ts), per
// rule.require.acceptance.blackbox
import {
  createCache,
  type DirectoryToPersistTo,
  InvalidOnDiskCacheKeyError,
} from './index';

jest.setTimeout(60 * 1000);

// every case nests its scratch dir under the gitignored __tmp_acceptance__ parent
const getScratchPath = (): string =>
  join(__dirname, '__tmp_acceptance__', `lazy-directory-${randomUUID()}`);

/**
 * .what = a caller's directory getter that counts its calls and runs its steps in order
 * .why = the getter is the caller's own input to createCache, not a part of the system under test;
 *        a plain counter observes it with no jest mock (rule.forbid.acceptance.mocks)
 * .note = the last step repeats once the list runs out
 */
const genCountedGetter = (input: {
  steps: Array<() => Promise<DirectoryToPersistTo>>;
}): { getter: () => Promise<DirectoryToPersistTo>; getCalls: () => number } => {
  const counter = { calls: 0 }; // .note = deliberate mutation: the count is the observation
  const getter = async (): Promise<DirectoryToPersistTo> => {
    const step = input.steps[Math.min(counter.calls, input.steps.length - 1)]!;
    counter.calls += 1;
    return step();
  };
  return { getter, getCalls: () => counter.calls };
};

/**
 * .what = mask a version token for a snapshot: a found token reads `<version>`, an absent one stays undefined
 * .why = the token differs per run (an etag or a content hash); the mask pins the found-vs-absent shape, not the bytes
 */
const asVersionMasked = (version: string | undefined): string | undefined =>
  version === undefined ? undefined : '<version>';

/**
 * .what = a module that declares caches at load, as surf-school-app does, with a getter that rejects and a
 *         promise that rejects; it exits 3 if any getter was called or any local dir created
 * .why = jest workers may swallow an unhandled rejection; a bare node process crashes on one, so a
 *        child process is the only honest witness of "no rejection at load"
 */
const MODULE_THAT_DECLARES_CACHES_AT_LOAD = `
  const { existsSync } = require('node:fs');
  const { createCache } = require(process.env.DIST_ENTRY);
  const calls = { count: 0 };
  createCache({ directory: async () => { calls.count += 1; throw new Error('ssm param absent'); } });
  createCache({ directory: Promise.reject(new Error('region is absent')) });
  createCache({ directory: { local: { path: process.env.SCRATCH_PATH } } });
  setTimeout(() => {
    if (calls.count !== 0) { console.error('getter called at load: ' + calls.count); process.exit(3); }
    if (existsSync(process.env.SCRATCH_PATH)) { console.error('local dir created at load'); process.exit(3); }
  }, 200);
`;

describe('lazy directory — public contract acceptance', () => {
  given('[g001][case1] a module that declares caches at load', () => {
    when('[t0] it runs in a bare node process', () => {
      then(
        'it imports with no getter call, no i/o, and no unhandled rejection',
        () => {
          // point the child at the built package entry, as a consumer would require it
          // .note = `npm run test:acceptance` runs `build:ifstale` before jest, so dist matches the source
          const scratchPath = getScratchPath();
          const result = spawnSync(
            process.execPath,
            ['-e', MODULE_THAT_DECLARES_CACHES_AT_LOAD],
            {
              env: {
                ...process.env,
                DIST_ENTRY: join(__dirname, '..', 'dist', 'index.js'),
                SCRATCH_PATH: scratchPath,
              },
              timeout: 10_000, // a timer left alive at build would keep the child up; the bound turns that into a kill
            },
          );

          // the child exited on its own (not killed by the bound), cleanly, with no stderr and no local dir
          const observed = {
            signal: result.signal,
            status: result.status,
            stderr: result.stderr.toString(),
            localDirExists: existsSync(scratchPath),
          };
          expect(observed.signal).toEqual(null);
          expect(observed.stderr).toEqual('');
          expect(observed.status).toEqual(0);
          expect(observed.localDirExists).toEqual(false);
          expect(observed).toMatchSnapshot();
        },
      );
    });
  });

  given('[g001][case1] a cache built with a getter', () => {
    when('[t0] it is built, then its first op runs', () => {
      then(
        'no getter runs and no local dir exists until the first op',
        async () => {
          const scratchPath = getScratchPath();
          const { getter, getCalls } = genCountedGetter({
            steps: [async () => ({ local: { path: scratchPath } })],
          });

          // build only: zero calls, no dir
          const cache = createCache({ directory: getter });
          const callsAtBuild = getCalls();
          const dirAtBuild = existsSync(scratchPath);
          expect(callsAtBuild).toEqual(0);
          expect(dirAtBuild).toEqual(false);

          // the first op reads the directory and creates the local dir
          await cache.set('first-op', 'reads-now');
          const callsAfterFirstOp = getCalls();
          const dirAfterFirstOp = existsSync(scratchPath);
          const valueAfterFirstOp = await cache.get('first-op');
          expect(callsAfterFirstOp).toEqual(1);
          expect(dirAfterFirstOp).toEqual(true);
          expect(valueAfterFirstOp).toEqual('reads-now');

          // the build → first-op transition, in one reviewable shape (jest sorts the snap keys, so read them by name)
          expect({
            callsAtBuild,
            dirAtBuild,
            callsAfterFirstOp,
            dirAfterFirstOp,
            valueAfterFirstOp,
          }).toMatchSnapshot();
        },
      );
    });
  });

  given('[i001][case2] a cache built with a getter, not yet read', () => {
    when(
      '[t0] five first ops run at once, across get, set, keys, and version',
      () => {
        then(
          'one read serves all five, and each op returns its value',
          async () => {
            const scratchPath = getScratchPath();
            const { getter, getCalls } = genCountedGetter({
              steps: [async () => ({ local: { path: scratchPath } })],
            });
            const cache = createCache({ directory: getter });

            const [, , valueOfC, versionOfD, keysFirst] = await Promise.all([
              cache.set('a', '1'),
              cache.set('b', '2'),
              cache.get('c'),
              cache.version('d'),
              cache.keys(),
            ]);

            // one read served all five
            expect(getCalls()).toEqual(1);
            expect(valueOfC).toEqual(undefined);
            expect(versionOfD).toEqual(undefined);
            // keysFirst races the two concurrent sets, so it may list none, one, or both keys; only its shape is fixed
            expect(Array.isArray(keysFirst)).toEqual(true);
            const keysAfter = (await cache.keys()).sort();
            const valueOfA = await cache.get('a');
            const valueOfB = await cache.get('b');
            expect(keysAfter).toEqual(['a', 'b']);
            expect(valueOfA).toEqual('1');
            expect(valueOfB).toEqual('2');
            const versionOfA = await cache.version('a');
            expect(typeof versionOfA).toEqual('string');
            expect(versionOfA).not.toEqual('');

            // the found and not-found returns, snapped; the version token is masked, since its bytes differ per run
            expect({
              notFound: { valueOfC, versionOfD: asVersionMasked(versionOfD) },
              found: {
                keysAfter,
                valueOfA,
                valueOfB,
                versionOfA: asVersionMasked(versionOfA),
              },
            }).toMatchSnapshot();
          },
        );
      },
    );
  });

  given(
    '[case3] a getter whose first read rejects and whose second read succeeds',
    () => {
      when('[t0] the first op runs, then the next', () => {
        then(
          'the first op fails loud with its cause, and the next op reads again and works',
          async () => {
            const scratchPath = getScratchPath();
            const cause = new Error(
              'ssm param /surf-school-app/cache-bucket not found',
            );
            const { getter, getCalls } = genCountedGetter({
              steps: [
                async () => {
                  throw cause;
                },
                async () => ({ local: { path: scratchPath } }),
              ],
            });
            const cache = createCache({ directory: getter });

            // the first op fails loud: the error names the cache, the cause, and the fix
            const error = await getError(cache.get('needs-config'));
            expect(error.message).toContain(
              'simple-on-disk-cache could not read its directory — the `directory` getter rejected: ssm param /surf-school-app/cache-bucket not found.',
            );
            expect(error.message).toContain('to fix:');
            expect(error.cause).toBe(cause);
            expect(error.message).toMatchSnapshot();

            // the next op reads again and works
            await cache.set('needs-config', 'now-reachable');
            expect(await cache.get('needs-config')).toEqual('now-reachable');
            expect(getCalls()).toEqual(2);
          },
        );
      });
    },
  );

  given(
    '[case4] a cache built with a plain value, and one built with a promise',
    () => {
      when('[t0] each lists its keys, sets a value, then gets it', () => {
        then('both start empty and round-trip', async () => {
          const cacheByValue = createCache({
            directory: { local: { path: getScratchPath() } },
          });
          const cacheByPromise = createCache({
            directory: (async () => ({ local: { path: getScratchPath() } }))(),
          });

          // a fresh cache lists no keys
          const keysEmptyByValue = await cacheByValue.keys();
          const keysEmptyByPromise = await cacheByPromise.keys();
          expect(keysEmptyByValue).toEqual([]);
          expect(keysEmptyByPromise).toEqual([]);

          await cacheByValue.set('shape', 'value');
          await cacheByPromise.set('shape', 'promise');
          const byValue = await cacheByValue.get('shape');
          const byPromise = await cacheByPromise.get('shape');

          expect(byValue).toEqual('value');
          expect(byPromise).toEqual('promise');
          expect({
            keysEmptyByValue,
            keysEmptyByPromise,
            byValue,
            byPromise,
          }).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case5] a cache built with a promise that rejects before any op',
    () => {
      when('[t0] concurrent first ops run, then a later op', () => {
        then(
          'every op rejects with the cause, and the fix names the getter shape',
          async () => {
            const cause = new Error('region is absent');
            const cache = createCache({
              directory: (async (): Promise<DirectoryToPersistTo> => {
                throw cause;
              })(),
            });

            const errors = await Promise.all([
              getError(cache.get('x')),
              getError(cache.set('y', '1')),
              getError(cache.version('w')),
              getError(cache.keys()),
            ]);
            const errorLater = await getError(cache.get('z'));

            [...errors, errorLater].forEach((error) => {
              expect(error.message).toContain(
                'the `directory` promise rejected: region is absent.',
              );
              expect(error.message).toContain('to fix: pass a getter');
              expect(error.cause).toBe(cause);
            });
            expect({
              get: errors[0]!.message,
              set: errors[1]!.message,
              version: errors[2]!.message,
              keys: errors[3]!.message,
              getLater: errorLater.message,
            }).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case6] the surf-school-app lifecycle: a cache declared at load, whose config arrives later',
    () => {
      when('[t0] ops run before the config arrives, then after', () => {
        then(
          'the early ops share one failed read, and the cache works once the config arrives',
          async () => {
            // a getter that reads "config" which is absent until the process boots
            const scratchPath = getScratchPath();
            const config: { cachePath: string | null } = { cachePath: null }; // .note = deliberate mutation: the config arrives later
            const { getter, getCalls } = genCountedGetter({
              steps: [
                async () => {
                  if (!config.cachePath)
                    throw new Error('cache path config absent');
                  return { local: { path: config.cachePath } };
                },
              ],
            });
            const cache = createCache({ directory: getter });

            // the module load called no getter
            const callsAtLoad = getCalls();
            expect(callsAtLoad).toEqual(0);

            // concurrent ops before config arrives share one failed read, each fails loud
            const errors = await Promise.all([
              getError(cache.get('lesson-123')),
              getError(cache.set('lesson-456', 'reserved')),
            ]);
            errors.forEach((error) => {
              expect(error.message).toContain(
                'getter rejected: cache path config absent',
              );
            });
            const callsBeforeConfig = getCalls();
            expect(callsBeforeConfig).toEqual(1);

            // config arrives; the next op reads again
            config.cachePath = scratchPath;
            await cache.set('lesson-123', 'reserved');
            expect(getCalls()).toEqual(2);

            // the cache works from then on, with no further read
            const valueAfterConfig = await cache.get('lesson-123');
            const keysAfterConfig = await cache.keys();
            const callsAfterConfig = getCalls();
            expect(valueAfterConfig).toEqual('reserved');
            expect(keysAfterConfig).toEqual(['lesson-123']);
            expect(existsSync(scratchPath)).toEqual(true);
            expect(callsAfterConfig).toEqual(2);

            // the lifecycle, snapped as a caller observes it
            expect({
              callsAtLoad,
              errorsBeforeConfig: Array.from(
                errors,
                (error) => error.message.split('\n')[0],
              ),
              callsBeforeConfig,
              valueAfterConfig,
              keysAfterConfig,
              callsAfterConfig,
              localDirExists: existsSync(scratchPath),
            }).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[#22] a getter whose first read gives no directory', () => {
    when('[t0] the first op runs, then the next', () => {
      then(
        'the first op fails with the fix, and the next op reads again and works',
        async () => {
          const scratchPath = getScratchPath();
          const { getter, getCalls } = genCountedGetter({
            steps: [
              async () => undefined as unknown as DirectoryToPersistTo, // .note = a getter bug the type cannot see at runtime
              async () => ({ local: { path: scratchPath } }),
            ],
          });
          const cache = createCache({ directory: getter });

          // the error names the cache and the fix, never a bare TypeError
          const error = await getError(cache.get('k'));
          expect(error.message).toContain(
            'the `directory` getter gave undefined, which is neither { local } nor { cloud }',
          );
          expect(error.message).toContain(
            'the next get or set reads the directory again',
          );
          expect(error.message).toMatchSnapshot();

          // the next op reads again and works
          await cache.set('k', 'v');
          expect(await cache.get('k')).toEqual('v');
          expect(getCalls()).toEqual(2);
        },
      );
    });
  });

  given('[i001][o1] a local path whose parent is a regular file', () => {
    when(
      '[t0] the first op runs, then the file is cleared and the next op runs',
      () => {
        then(
          'the first op fails with the path and the fix, and the retry runs the mkdir, not the getter',
          async () => {
            // a regular file squats where a parent dir must go, so mkdir fails (ENOTDIR) with no
            // dependence on file modes or the uid the suite runs as
            const scratchPath = getScratchPath();
            const blockerPath = join(scratchPath, 'blocker');
            const cachePath = join(blockerPath, 'cache');
            await mkdir(scratchPath, { recursive: true });
            await writeFile(blockerPath, 'not a dir');
            const { getter, getCalls } = genCountedGetter({
              steps: [async () => ({ local: { path: cachePath } })],
            });
            const cache = createCache({ directory: getter });

            // the error names the cache, the path, and the fix
            const error = await getError(cache.set('k', 'v'));
            expect(error.message).toContain(
              `simple-on-disk-cache could not create its local directory at ${cachePath}`,
            );
            expect(error.message).toContain('to fix: grant write access');
            expect(
              error.message.replaceAll(scratchPath, '<scratch>'),
            ).toMatchSnapshot(); // the scratch dir differs per run

            // the blocker is cleared; the next op creates the dir and serves the op
            await rm(blockerPath);
            await cache.set('k', 'v');
            expect(await cache.get('k')).toEqual('v');
            expect(existsSync(cachePath)).toEqual(true);

            // the read stage kept its success, so the getter ran once across the retry
            expect(getCalls()).toEqual(1);
          },
        );
      },
    );
  });

  given(
    '[g001][i001][o3] a getter that gives a cloud directory on real s3',
    () => {
      when('[t0] concurrent first ops run, then a round trip', () => {
        then(
          'the directory is read once, on the first op, and values round-trip through the real adapter',
          async () => {
            // a getter that reads the bucket, as surf-school-app reads it from ssm. real s3, per
            // rule.forbid.acceptance.mocks; the keyrack unlock that precedes the suite supplies the creds
            const { getter, getCalls } = genCountedGetter({
              steps: [
                async () => ({
                  cloud: {
                    path: `s3://ehmpathy-simple-on-disk-cache-test-bucket/test/acceptance/lazydirectory/${randomUUID()}/`,
                    via: sdkAwsS3,
                  },
                }),
              ],
            });
            const cache = createCache({ directory: getter });

            // the build read no bucket
            expect(getCalls()).toEqual(0);

            await Promise.all([cache.set('a', '1'), cache.get('b')]);
            await cache.set('c', '3');
            const valueOfA = await cache.get('a');
            const valueOfC = await cache.get('c');

            // one read served every op, and the values round-trip through s3
            expect(valueOfA).toEqual('1');
            expect(valueOfC).toEqual('3');
            expect(getCalls()).toEqual(1);
            expect({ valueOfA, valueOfC }).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[i001][o4] one cache whose first read works, and one whose read fails',
    () => {
      when('[t0] conditional get and set run as first ops', () => {
        then(
          'the conditional paths run on one read, and surface a failed read with its fix',
          async () => {
            const { getter, getCalls } = genCountedGetter({
              steps: [async () => ({ local: { path: getScratchPath() } })],
            });
            const cache = createCache({ directory: getter });
            const cacheFailed = createCache({
              directory: async (): Promise<DirectoryToPersistTo> => {
                throw new Error('ssm param absent');
              },
            });

            // a put-if-absent as the very first op, then a compare-and-set and a conditional read
            await cache.set('k', 'v1', { condition: { version: null } });
            const versionOfK = await cache.version('k');
            await cache.set('k', 'v2', {
              condition: { version: versionOfK ?? null },
            });
            const versionNext = await cache.version('k');
            const valueRead = await cache.get('k', {
              condition: { version: versionNext ?? null },
            });

            // the conditional paths ran on one read, and the compare-and-set moved the token
            expect(valueRead).toEqual('v2');
            expect(getCalls()).toEqual(1);
            expect(typeof versionOfK).toEqual('string');
            expect(typeof versionNext).toEqual('string');
            expect(versionNext).not.toEqual(versionOfK);

            // snapped with each token masked, since its bytes differ per run
            expect({
              versionOfK: asVersionMasked(versionOfK),
              versionNext: asVersionMasked(versionNext),
              valueRead,
            }).toMatchSnapshot();

            // each op on the failed cache surfaces the failed read with its fix
            const errors = await Promise.all([
              getError(
                cacheFailed.set('k', 'v', { condition: { version: null } }),
              ),
              getError(cacheFailed.get('k', { condition: { version: null } })),
              getError(cacheFailed.version('k')),
              getError(cacheFailed.keys()),
            ]);
            errors.forEach((error) => {
              expect(error.message).toContain(
                'the `directory` getter rejected: ssm param absent.',
              );
              expect(error.message).toContain('to fix:');
            });
            expect({
              conditionalSet: errors[0]!.message,
              conditionalGet: errors[1]!.message,
              version: errors[2]!.message,
              keys: errors[3]!.message,
            }).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[i001][o5] a memory-first cache whose first read fails and whose second works',
    () => {
      when(
        '[t0] a set fails on the read, then a get, a set, and a get run',
        () => {
          then(
            'the failed read leaves no memory copy, and the cache works from then on',
            async () => {
              const scratchPath = getScratchPath();
              const { getter, getCalls } = genCountedGetter({
                steps: [
                  async () => {
                    throw new Error('ssm param absent');
                  },
                  async () => ({ local: { path: scratchPath } }),
                ],
              });
              const cache = createCache({
                directory: getter,
                consistency: 'memory-first',
              });

              // the set fails on the read, before any memory write
              const error = await getError(cache.set('k', 'v'));
              expect(error.message).toContain(
                'getter rejected: ssm param absent',
              );
              expect(getCalls()).toEqual(1);
              expect(error.message).toMatchSnapshot();

              // memory has no copy of the failed write, so the get reads the source
              const valueAfterFailure = await cache.get('k');
              expect(valueAfterFailure).toEqual(undefined);
              expect(getCalls()).toEqual(2);

              // the cache works from then on, with no further read
              await cache.set('k', 'v');
              const valueAfterSet = await cache.get('k');
              expect(valueAfterSet).toEqual('v');
              expect(getCalls()).toEqual(2);
              expect({ valueAfterFailure, valueAfterSet }).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given('[g001][o6] a cache built with a getter', () => {
    when('[t0] get, set, and version run on an invalid key', () => {
      then('each op rejects on the key, and no getter runs', async () => {
        const { getter, getCalls } = genCountedGetter({
          steps: [async () => ({ local: { path: getScratchPath() } })],
        });
        const cache = createCache({ directory: getter });

        const errors = await Promise.all([
          getError(cache.get('bad/key')),
          getError(cache.set('bad/key', 'v')),
          getError(cache.version('bad/key')),
        ]);

        errors.forEach((error) => {
          expect(error).toBeInstanceOf(InvalidOnDiskCacheKeyError);
        });
        expect(getCalls()).toEqual(0);
        expect({
          get: errors[0]!.message,
          set: errors[1]!.message,
          version: errors[2]!.message,
        }).toMatchSnapshot();
      });
    });
  });

  given(
    '[g001][i001][o7] the surf-school-app wrap: a procedure wrapped at module scope, whose config arrives later',
    () => {
      when(
        '[t0] calls run before the config arrives, then two calls after',
        () => {
          then(
            'the early calls fail loud on one read, then the procedure runs once and caches',
            async () => {
              // wrap a procedure at "module scope", as surf-school-app does. withSimpleCacheOnDisk is
              // withSimpleCacheAsync over createCache; it is composed here by hand, since the published
              // with-simple-cache pins its own copy of this package and would test that copy instead
              const scratchPath = getScratchPath();
              const config: { cachePath: string | null } = { cachePath: null }; // .note = deliberate mutation: the config arrives later
              const { getter, getCalls } = genCountedGetter({
                steps: [
                  async () => {
                    if (!config.cachePath)
                      throw new Error('cache path config absent');
                    return { local: { path: config.cachePath } };
                  },
                ],
              });
              const lessonCalls = { count: 0 }; // .note = deliberate mutation: the count is the observation
              const getSurfLesson = async (input: { id: string }) => {
                lessonCalls.count += 1;
                return { id: input.id, status: 'reserved' };
              };
              const getSurfLessonCached = withSimpleCacheAsync(getSurfLesson, {
                cache: createCache({ directory: getter }),
                serialize: {
                  key: (input: { id: string }) => `lesson-${input.id}`,
                  value: (output: { id: string; status: string }) =>
                    JSON.stringify(output),
                },
                deserialize: {
                  value: (cached: string) => JSON.parse(cached),
                },
              });

              // the wrap did no read
              expect(getCalls()).toEqual(0);

              // two concurrent calls before config arrives share one failed read, each fails loud
              const errors = await Promise.all([
                getError(getSurfLessonCached({ id: '123' })),
                getError(getSurfLessonCached({ id: '456' })),
              ]);
              errors.forEach((error) => {
                expect(error.message).toContain(
                  'getter rejected: cache path config absent',
                );
              });
              expect(getCalls()).toEqual(1);

              // config arrives; the next call reads, computes, and caches
              config.cachePath = scratchPath;
              const lessonFirst = await getSurfLessonCached({ id: '123' });
              const lessonSecond = await getSurfLessonCached({ id: '123' });
              expect(lessonFirst).toEqual({ id: '123', status: 'reserved' });
              expect(lessonSecond).toEqual({ id: '123', status: 'reserved' });
              expect({ lessonFirst, lessonSecond }).toMatchSnapshot();

              // one read since the config arrived, and the second call was a cache hit
              expect(getCalls()).toEqual(2);
              expect(lessonCalls.count).toEqual(1);
            },
          );
        },
      );
    },
  );
});
