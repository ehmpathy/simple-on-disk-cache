import { sleep } from 'iso-time';
import { given, then, when } from 'test-fns';

import { runInNewContext } from 'node:vm';
import { setDirectoryRejectionHandled } from './setDirectoryRejectionHandled';

/**
 * unit coverage for the build-time rejection guard
 *
 * .why = the guard must keep a rejected promise from an unhandled rejection at load, and must never
 *        call `then` on a thenable at build, since a lazy thenable starts its work there
 */
describe('setDirectoryRejectionHandled', () => {
  const watchUnhandled = (): { seen: unknown[]; stop: () => void } => {
    const seen: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      seen.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);
    return {
      seen,
      stop: () => process.off('unhandledRejection', onUnhandled),
    };
  };

  given('[case1] a native promise that rejects', () => {
    when('[t0] the guard runs, then a tick passes', () => {
      then('the rejection is not unhandled', async () => {
        const watch = watchUnhandled();
        try {
          setDirectoryRejectionHandled({
            directory: Promise.reject(new Error('region is absent')),
          });
          await sleep({ milliseconds: 50 });
          expect(watch.seen).toEqual([]);
        } finally {
          watch.stop();
        }
      });
    });
  });

  given('[case2] a promise from another realm that rejects', () => {
    when('[t0] the guard runs, then a tick passes', () => {
      then('the rejection is not unhandled', async () => {
        const watch = watchUnhandled();
        try {
          setDirectoryRejectionHandled({
            directory: runInNewContext(
              "(async () => { throw new Error('region is absent') })()",
            ),
          });
          await sleep({ milliseconds: 50 });
          expect(watch.seen).toEqual([]);
        } finally {
          watch.stop();
        }
      });
    });
  });

  given('[case3] a thenable', () => {
    when('[t0] the guard runs', () => {
      then('its then is never called at build', () => {
        const thenOfThenable = jest.fn();
        // biome-ignore lint/suspicious/noThenProperty: a thenable is the case under test
        setDirectoryRejectionHandled({ directory: { then: thenOfThenable } });
        expect(thenOfThenable).toHaveBeenCalledTimes(0);
      });
    });
  });

  given('[case4] a getter and a plain value', () => {
    when('[t0] the guard runs on each', () => {
      then('each is left as given, and the getter is not called', () => {
        const getter = jest.fn();
        setDirectoryRejectionHandled({ directory: getter });
        setDirectoryRejectionHandled({
          directory: { local: { path: '/tmp/x' } },
        });
        expect(getter).toHaveBeenCalledTimes(0);
      });
    });
  });
});
