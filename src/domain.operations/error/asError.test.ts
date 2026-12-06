import { given, then, when } from 'test-fns';

import { runInNewContext } from 'node:vm';
import { asError } from './asError';

/**
 * unit coverage for the thrown-value cast
 *
 * .why = an error from another realm (node internals under jest, a vm context) fails an
 *        `instanceof Error` guard; the cast must keep such an error whole, else a cause loses its
 *        identity and its `.code`
 */
describe('asError', () => {
  given('[case1] an Error from this realm', () => {
    when('[t0] it is cast', () => {
      then('it is returned as-is', () => {
        const error = new Error('local');
        expect(asError(error)).toBe(error);
      });
    });
  });

  given('[case2] an Error from another realm', () => {
    when('[t0] it is cast', () => {
      then('it is returned as-is, not rebuilt', () => {
        const errorForeign: unknown = runInNewContext(
          'Object.assign(new Error("EACCES: permission denied"), { code: "EACCES" })',
        );
        expect(asError(errorForeign)).toBe(errorForeign);
      });
    });
  });

  given('[case3] a non-Error value', () => {
    when('[t0] it is cast', () => {
      then('it becomes an Error that carries its words', () => {
        expect(asError('plain string')).toMatchObject({
          message: 'plain string',
        });
      });
    });
  });
});
