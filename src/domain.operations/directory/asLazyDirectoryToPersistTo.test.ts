import { MalfunctionError } from 'helpful-errors';
import { sleep } from 'iso-time';
import { getError, given, then, when } from 'test-fns';

import type { DirectoryToPersistTo } from '@/src/domain.objects/DirectoryToPersistTo';
import type { SimpleOnDiskCacheCloudAdapter } from '@/src/domain.objects/SimpleOnDiskCacheCloudAdapter';

import { runInNewContext } from 'node:vm';
import { asLazyDirectoryToPersistTo } from './asLazyDirectoryToPersistTo';

/**
 * unit coverage for the lazy directory reader
 *
 * .why = the reader owns the guarantee that a cache built at module load calls no getter, and that
 *        the first op reads once, shares the read, and retries after a failure. a cloud-tier value
 *        needs no mkdir and the reader never calls its adapter, so these cases do no i/o
 */
// .note = a fake adapter: the reader never calls it, so the unit suite needs no network sdk
const viaFake: SimpleOnDiskCacheCloudAdapter = {
  get: async () => null,
  set: async () => undefined,
};
const directoryCloud: DirectoryToPersistTo = {
  cloud: { path: 's3://some-bucket/some/prefix/', via: viaFake },
};

/**
 * .what = watch for an unhandled rejection while a promise sits unread
 */
const watchUnhandled = (): { seen: unknown[]; stop: () => void } => {
  const seen: unknown[] = [];
  const onUnhandled = (reason: unknown): void => {
    seen.push(reason);
  };
  process.on('unhandledRejection', onUnhandled);
  return { seen, stop: () => process.off('unhandledRejection', onUnhandled) };
};

describe('asLazyDirectoryToPersistTo', () => {
  given('[case1] a getter that gives a directory', () => {
    when('[t0] the reader is cast, and not yet called', () => {
      then('no getter runs', () => {
        const getter = jest.fn(async () => directoryCloud);
        asLazyDirectoryToPersistTo({ directory: getter });
        expect(getter).toHaveBeenCalledTimes(0);
      });
    });

    when('[t1] the reader is called, then called again', () => {
      then(
        'the getter runs once, and the later call reuses its read',
        async () => {
          const getter = jest.fn(async () => directoryCloud);
          const getDirectory = asLazyDirectoryToPersistTo({
            directory: getter,
          });
          expect(await getDirectory()).toBe(directoryCloud);
          expect(await getDirectory()).toBe(directoryCloud);
          expect(getter).toHaveBeenCalledTimes(1);
        },
      );
    });

    when('[t2] three first calls run at once', () => {
      then('they share one read', async () => {
        const getter = jest.fn(async () => directoryCloud);
        const getDirectory = asLazyDirectoryToPersistTo({ directory: getter });
        const directories = await Promise.all([
          getDirectory(),
          getDirectory(),
          getDirectory(),
        ]);
        expect(directories).toEqual([
          directoryCloud,
          directoryCloud,
          directoryCloud,
        ]);
        expect(getter).toHaveBeenCalledTimes(1);
      });
    });
  });

  given(
    '[case2] a getter whose first read rejects and whose second succeeds',
    () => {
      when('[t0] the reader is called, then called again', () => {
        then(
          'the first call fails loud with the cause, and the next call reads again',
          async () => {
            const cause = new Error('ssm param absent');
            const getter = jest
              .fn<Promise<DirectoryToPersistTo>, []>()
              .mockImplementationOnce(async () => {
                throw cause;
              })
              .mockImplementationOnce(async () => directoryCloud);
            const getDirectory = asLazyDirectoryToPersistTo({
              directory: getter,
            });

            // the first call fails loud, with the cause attached
            const error = await getError(getDirectory());
            expect(error).toBeInstanceOf(MalfunctionError);
            expect(error.message).toContain(
              'getter rejected: ssm param absent',
            );
            expect(error.cause).toBe(cause);

            // the next call reads again and succeeds
            expect(await getDirectory()).toBe(directoryCloud);
            expect(getter).toHaveBeenCalledTimes(2);
          },
        );
      });
    },
  );

  given('[case3] a getter that throws sync', () => {
    when('[t0] the reader is cast, then called', () => {
      then('the throw surfaces on the call, not at the cast', async () => {
        const getter = jest.fn((): Promise<DirectoryToPersistTo> => {
          throw new Error('sync throw');
        });
        const getDirectory = asLazyDirectoryToPersistTo({ directory: getter });
        expect(getter).toHaveBeenCalledTimes(0);
        const error = await getError(getDirectory());
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('getter rejected: sync throw');
      });
    });
  });

  given('[case4] a plain value', () => {
    when('[t0] the reader is called', () => {
      then('it gives the value as given', async () => {
        const getDirectory = asLazyDirectoryToPersistTo({
          directory: directoryCloud,
        });
        expect(await getDirectory()).toBe(directoryCloud);
      });
    });
  });

  given('[case5] a promise that fulfills', () => {
    when('[t0] the reader is called', () => {
      then('it gives the fulfilled value', async () => {
        const getDirectory = asLazyDirectoryToPersistTo({
          directory: (async () => directoryCloud)(),
        });
        expect(await getDirectory()).toBe(directoryCloud);
      });
    });
  });

  given('[case6] a promise that rejects before the first call', () => {
    when(
      '[t0] a tick passes, then concurrent calls run, then a later call',
      () => {
        then(
          'the rejection is not unhandled, and every call surfaces it',
          async () => {
            const watch = watchUnhandled();
            try {
              const cause = new Error('region is absent');
              const directoryRejected =
                (async (): Promise<DirectoryToPersistTo> => {
                  throw cause;
                })();
              const getDirectory = asLazyDirectoryToPersistTo({
                directory: directoryRejected,
              });

              // let the rejection settle with no op in flight
              await sleep({ milliseconds: 50 });
              expect(watch.seen).toEqual([]);

              // concurrent first calls each surface the wrapped error
              const errors = await Promise.all([
                getError(getDirectory()),
                getError(getDirectory()),
              ]);
              errors.forEach((error) => {
                expect(error).toBeInstanceOf(MalfunctionError);
                expect(error.message).toContain(
                  'promise rejected: region is absent',
                );
                expect(error.cause).toBe(cause);
              });

              // a later call surfaces it again, since a settled promise cannot be read again
              const errorLater = await getError(getDirectory());
              expect(errorLater.message).toContain(
                'promise rejected: region is absent',
              );
            } finally {
              watch.stop();
            }
          },
        );
      },
    );
  });

  given(
    '[case7] a promise from another realm that rejects before the first call',
    () => {
      when('[t0] a tick passes, then the reader is called', () => {
        then(
          'the rejection is not unhandled, and the call surfaces it as a promise',
          async () => {
            const watch = watchUnhandled();
            try {
              // a rejected promise built in another realm: not an instance of this realm's Promise
              const directoryRejected: Promise<DirectoryToPersistTo> =
                runInNewContext(
                  "(async () => { throw new Error('region is absent') })()",
                );
              const getDirectory = asLazyDirectoryToPersistTo({
                directory: directoryRejected,
              });

              // let the rejection settle with no op in flight
              await sleep({ milliseconds: 50 });
              expect(watch.seen).toEqual([]);

              // the first call surfaces the wrapped error, named as a promise
              const error = await getError(getDirectory());
              expect(error).toBeInstanceOf(MalfunctionError);
              expect(error.message).toContain(
                'promise rejected: region is absent',
              );
            } finally {
              watch.stop();
            }
          },
        );
      });
    },
  );

  given('[case8] a lazy thenable', () => {
    when('[t0] the reader is cast, then called', () => {
      then(
        'its then is not called at the cast, and is called once on the first call',
        async () => {
          const thenOfThenable = jest.fn(
            (onFulfilled: (value: DirectoryToPersistTo) => void) =>
              onFulfilled(directoryCloud),
          );
          const thenable = {
            then: thenOfThenable,
          } as unknown as Promise<DirectoryToPersistTo>; // .note = a lazy thenable the type admits only as a promise
          const getDirectory = asLazyDirectoryToPersistTo({
            directory: thenable,
          });
          expect(thenOfThenable).toHaveBeenCalledTimes(0);
          expect(await getDirectory()).toBe(directoryCloud);
          expect(thenOfThenable).toHaveBeenCalledTimes(1);
        },
      );
    });
  });
});
