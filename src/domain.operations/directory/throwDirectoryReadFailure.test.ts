import { MalfunctionError, UnexpectedCodePathError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { throwDirectoryReadFailure } from './throwDirectoryReadFailure';

/**
 * unit coverage for the directory read failure message
 *
 * .why = the message is what an on-call engineer reads when a getter's config is unreachable; it
 *        pins the class, the cause's own words on the first line, and the fix per input shape
 */
describe('throwDirectoryReadFailure', () => {
  given('[case1] a getter that rejected with an Error', () => {
    when('[t0] the failure is thrown', () => {
      then('it names the cause and says the next op retries', async () => {
        const cause = new Error(
          'ssm param /surf-school-app/cache-bucket not found',
        );
        const error = await getError(() =>
          throwDirectoryReadFailure({ kind: 'getter', cause }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          'the `directory` getter rejected: ssm param /surf-school-app/cache-bucket not found.',
        );
        expect(error.message).toContain(
          'the next get or set reads the directory again',
        );
        expect(error.cause).toBe(cause);
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case2] a promise that rejected with an Error', () => {
    when('[t0] the failure is thrown', () => {
      then(
        'it says the promise cannot be read again and names the getter shape',
        async () => {
          const cause = new Error('region is absent');
          const error = await getError(() =>
            throwDirectoryReadFailure({ kind: 'promise', cause }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain(
            'the `directory` promise rejected: region is absent.',
          );
          expect(error.message).toContain(
            'a settled promise cannot be read again',
          );
          expect(error.cause).toBe(cause);
          expect(error.message).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] a plain value kind', () => {
    when('[t0] the failure is thrown', () => {
      then(
        'it fails fast as an unexpected code path, since a value cannot reject',
        async () => {
          const cause = new Error('cannot happen');
          const error = await getError(() =>
            throwDirectoryReadFailure({ kind: 'value', cause }),
          );
          expect(error).toBeInstanceOf(UnexpectedCodePathError);
          expect(error.cause).toBe(cause);
        },
      );
    });
  });

  given('[case4] a getter that rejected with a non-Error', () => {
    when('[t0] the failure is thrown', () => {
      then('it keeps the words in the message and the cause', async () => {
        const error = await getError(() =>
          throwDirectoryReadFailure({ kind: 'getter', cause: 'plain string' }),
        );
        expect(error.message).toContain(
          'the `directory` getter rejected: plain string.',
        );
        expect(error.cause).toBeInstanceOf(Error);
        expect(error.cause).toMatchObject({ message: 'plain string' });
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case5] a promise that rejected with a non-Error', () => {
    when('[t0] the failure is thrown', () => {
      then('it keeps the words and names the getter shape', async () => {
        const error = await getError(() =>
          throwDirectoryReadFailure({ kind: 'promise', cause: 'plain string' }),
        );
        expect(error.message).toContain(
          'the `directory` promise rejected: plain string.',
        );
        expect(error.message).toContain('to fix: pass a getter');
        expect(error.cause).toMatchObject({ message: 'plain string' });
        expect(error.message).toMatchSnapshot();
      });
    });
  });
});
