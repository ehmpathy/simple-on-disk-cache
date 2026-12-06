import { MalfunctionError, UnexpectedCodePathError } from 'helpful-errors';

import { asError } from '../error/asError';
import { asErrorMessage } from '../error/asErrorMessage';
import type { DirectoryInputKind } from './asDirectoryInputKind';

/**
 * .what = fail loud when the `directory` input could not be read on an op
 * .why = the cause (a config read, an absent value) is a fault deep in the caller's getter; the
 *        wrap names the cache, says when it happens, and names the fix. helpful-errors omits `cause`
 *        from the printed message, so the cause's own words are written into the first line
 * .note = a getter can be read again on the next op; a settled promise cannot, so its fix names
 *         the getter shape
 */
export const throwDirectoryReadFailure = (input: {
  kind: DirectoryInputKind;
  cause: unknown;
}): never => {
  // a plain value is awaited as is and cannot reject; reach here and the classifier is wrong
  if (input.kind === 'value')
    throw new UnexpectedCodePathError(
      'simple-on-disk-cache: a plain `directory` value rejected its read, which cannot happen',
      { cause: asError(input.cause) },
    );

  // name the cause, in its own words, on the first line
  const headline = `simple-on-disk-cache could not read its directory — the \`directory\` ${input.kind} rejected: ${asErrorMessage(input.cause)}.`;

  // a getter retries on the next op; a settled promise rejects the same way forever
  const guidance =
    input.kind === 'getter'
      ? [
          'this happens when the getter fails, most often as it reads config the environment cannot yet reach.',
          "to fix: make the getter's source reachable, or repair the getter; the next get or set reads the directory again.",
        ]
      : [
          'a settled promise cannot be read again, so every later get or set rejects the same way.',
          'to fix: pass a getter (`directory: async () => ({ local: { path } })`) so a later get or set can retry.',
        ];

  throw new MalfunctionError([headline, ...guidance].join('\n'), {
    cause: asError(input.cause),
  });
};
