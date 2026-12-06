import { asError } from './asError';

/**
 * read a human message from an unknown thrown value
 *
 * .what = the `.message` of an Error, else the value cast to a string
 * .why = thrown values are `unknown`; a wrap that names its cause must print that cause's words,
 *        whatever shape was thrown, from whatever realm (see asError)
 */
export const asErrorMessage = (error: unknown): string =>
  asError(error).message;
