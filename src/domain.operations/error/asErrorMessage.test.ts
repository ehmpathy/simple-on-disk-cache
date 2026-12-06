import { given, then, when } from 'test-fns';

import { runInNewContext } from 'node:vm';
import { asErrorMessage } from './asErrorMessage';

/**
 * unit coverage for the thrown-value message read
 *
 * .why = a wrap prints its cause's words on line one; an error from another realm must yield its
 *        bare message, with no stray "Error: " prefix from a string cast
 */
describe('asErrorMessage', () => {
  given('[case1] an Error from another realm', () => {
    when('[t0] its message is read', () => {
      then('it yields the bare message', () => {
        const errorForeign: unknown = runInNewContext('new Error("EACCES")');
        expect(asErrorMessage(errorForeign)).toEqual('EACCES');
      });
    });
  });

  given('[case2] a non-Error value', () => {
    when('[t0] its message is read', () => {
      then('it yields the string form', () => {
        expect(asErrorMessage('plain string')).toEqual('plain string');
      });
    });
  });
});
