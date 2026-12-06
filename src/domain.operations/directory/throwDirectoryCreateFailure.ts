import { MalfunctionError } from 'helpful-errors';

import { dirname, isAbsolute, join } from 'node:path';
import { asError } from '../error/asError';
import { asErrorMessage } from '../error/asErrorMessage';

/**
 * .what = fail loud when the local directory could not be created on an op
 * .why = the os error echoes the path as the caller passed it; the absolute form names where on
 *        the local disk the process stood, which is what the fix needs. helpful-errors omits `cause`
 *        from the printed message, so the cause's own words are written into the first line
 * .note = `cwd` is an input, so the message is a pure function of its inputs
 */
export const throwDirectoryCreateFailure = (input: {
  path: string;
  cwd: string;
  cause: unknown;
}): never => {
  // cast the path to its absolute form against the cwd, and name its parent outright
  const pathAbsolute = isAbsolute(input.path)
    ? input.path
    : join(input.cwd, input.path);
  const pathParent = dirname(pathAbsolute);

  // name the absolute form beside the path only when the two differ
  const pathLabel =
    pathAbsolute === input.path
      ? input.path
      : `${input.path} (${pathAbsolute})`;

  throw new MalfunctionError(
    [
      `simple-on-disk-cache could not create its local directory at ${pathLabel} — ${asErrorMessage(input.cause)}.`,
      'this happens when the process lacks write access to the parent of the local path, or a file sits where a parent dir must go.',
      `to fix: grant write access to ${pathParent} and clear any file in the path, or point the local path at a writable dir; the next get or set tries again.`,
    ].join('\n'),
    { cause: asError(input.cause) },
  );
};
