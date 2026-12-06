import { types } from 'node:util';

/**
 * .what = cast any thrown value into an Error
 * .why = a getter may reject with a non-Error (a string, an object); the `cause` slot of a
 *        helpful-error needs an Error, so the original value is kept as its message
 * .note = `isNativeError` over `instanceof Error`: an error from another realm (node internals under
 *         jest, a vm context) fails `instanceof`, and a rebuild would drop its identity and `.code`
 */
export const asError = (thrown: unknown): Error =>
  types.isNativeError(thrown) ? thrown : new Error(String(thrown));
