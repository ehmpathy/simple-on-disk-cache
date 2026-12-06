import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { throwDirectoryCreateFailure } from './throwDirectoryCreateFailure';

/**
 * unit coverage for the local directory create failure message
 *
 * .why = the os error echoes the path as passed; the message must also name the absolute path, so
 *        the fix points at where on the local disk the process stood
 */
describe('throwDirectoryCreateFailure', () => {
  given('[case1] an absolute path whose mkdir failed', () => {
    when('[t0] the failure is thrown', () => {
      then('it names the path once, the cause, and the fix', async () => {
        const cause = new Error(
          "EACCES: permission denied, mkdir '/var/cache/app'",
        );
        const error = await getError(() =>
          throwDirectoryCreateFailure({
            path: '/var/cache/app',
            cwd: '/srv/app',
            cause,
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          'could not create its local directory at /var/cache/app — EACCES',
        );
        expect(error.message).not.toContain('(/var/cache/app)');
        expect(error.message).toContain('EACCES: permission denied');
        expect(error.message).toContain(
          'to fix: grant write access to /var/cache and',
        );
        expect(error.cause).toBe(cause);
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case2] a relative path whose mkdir failed', () => {
    when('[t0] the failure is thrown', () => {
      then(
        'it names the absolute form, and the fix names its parent outright',
        async () => {
          const error = await getError(() =>
            throwDirectoryCreateFailure({
              path: '.cache/app',
              cwd: '/srv/app',
              cause: new Error("EACCES: permission denied, mkdir '.cache/app'"),
            }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain(
            'at .cache/app (/srv/app/.cache/app)',
          );
          expect(error.message).toContain(
            'to fix: grant write access to /srv/app/.cache and',
          );
          expect(error.message).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] a non-Error cause', () => {
    when('[t0] the failure is thrown', () => {
      then('it keeps the words in the message and the cause', async () => {
        const error = await getError(() =>
          throwDirectoryCreateFailure({
            path: '/var/cache/app',
            cwd: '/srv/app',
            cause: 'plain string',
          }),
        );
        expect(error.message).toContain('— plain string.');
        expect(error.cause).toBeInstanceOf(Error);
        expect(error.cause).toMatchObject({ message: 'plain string' });
        expect(error.message).toMatchSnapshot();
      });
    });
  });
});
