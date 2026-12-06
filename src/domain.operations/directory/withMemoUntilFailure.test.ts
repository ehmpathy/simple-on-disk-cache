import { getError, given, then, when } from 'test-fns';

import { withMemoUntilFailure } from './withMemoUntilFailure';

/**
 * unit coverage for the memo-until-failure wrapper
 *
 * .why = the lazy directory reader composes two stages from it; each must run once per success,
 *        share one run across concurrent calls, and run again after a failure
 */
describe('withMemoUntilFailure', () => {
  given('[case1] logic that succeeds', () => {
    when('[t0] it is wrapped, and not yet called', () => {
      then('the wrap itself runs no logic', () => {
        const logic = jest.fn(async () => 'value');
        withMemoUntilFailure(logic);
        expect(logic).toHaveBeenCalledTimes(0);
      });
    });

    when('[t1] the wrap is called three times at once', () => {
      then('the calls share one run', async () => {
        const logic = jest.fn(async () => 'value');
        const run = withMemoUntilFailure(logic);
        const results = await Promise.all([run(), run(), run()]);
        expect(results).toEqual(['value', 'value', 'value']);
        expect(logic).toHaveBeenCalledTimes(1);
      });
    });

    when('[t2] the wrap is called, then called again', () => {
      then('the later call reuses the fulfilled run', async () => {
        const logic = jest.fn(async () => 'value');
        const run = withMemoUntilFailure(logic);
        await run();
        await run();
        expect(logic).toHaveBeenCalledTimes(1);
      });
    });
  });

  given('[case2] logic whose first run fails and whose second succeeds', () => {
    when('[t0] two calls run at once, then a third runs', () => {
      then(
        'every concurrent caller sees the failure, and the next call runs again',
        async () => {
          const cause = new Error('first run fails');
          const logic = jest
            .fn<Promise<string>, []>()
            .mockImplementationOnce(async () => {
              throw cause;
            })
            .mockImplementationOnce(async () => 'value');
          const run = withMemoUntilFailure(logic);

          // both concurrent callers see the one failure
          const errors = await Promise.all([getError(run()), getError(run())]);
          expect(errors).toEqual([cause, cause]);
          expect(logic).toHaveBeenCalledTimes(1);

          // the next call runs again and succeeds
          expect(await run()).toEqual('value');
          expect(logic).toHaveBeenCalledTimes(2);
        },
      );
    });
  });
});
