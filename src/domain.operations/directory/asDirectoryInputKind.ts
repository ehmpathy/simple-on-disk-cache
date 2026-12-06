import type { DirectoryToPersistToInput } from '@/src/domain.objects/DirectoryToPersistTo';

import { isDirectoryGetter } from './isDirectoryGetter';

/**
 * .what = the shape a `directory` input arrived in
 * .why = one type names the shape for the classifier, the parse, and the failure message, so a new
 *        shape cannot compile in one and miss the rest
 */
export type DirectoryInputKind = 'getter' | 'promise' | 'value';

/**
 * .what = name the shape of a `directory` input: a getter, a promise, or a plain value
 * .why = one place classifies the input, so the read and the failure message never disagree on its
 *        shape
 * .note = a promise is detected by a callable `then`, not by `instanceof Promise`, so a promise
 *         from another realm or a thenable is still a promise
 */
export const asDirectoryInputKind = (input: {
  directory: DirectoryToPersistToInput;
}): DirectoryInputKind => {
  if (isDirectoryGetter(input.directory)) return 'getter';
  if (isThenable(input.directory)) return 'promise';
  return 'value';
};

/**
 * .what = whether a value has a callable `then`, the promise contract
 */
const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  'then' in value &&
  typeof value.then === 'function';
