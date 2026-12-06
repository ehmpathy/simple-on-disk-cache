import type {
  DirectoryToPersistTo,
  DirectoryToPersistToInput,
} from '@/src/domain.objects/DirectoryToPersistTo';

import type { DirectoryInputKind } from './asDirectoryInputKind';
import { isDirectoryGetter } from './isDirectoryGetter';
import { throwDirectoryReadFailure } from './throwDirectoryReadFailure';

/**
 * .what = read the directory from any input shape: a value, a promise, or an async getter
 * .why = the lazy reader stays shape-agnostic: a getter is called, and all else is awaited as is
 * .note = async, so a getter that throws sync surfaces as a rejection, never at the call site
 * .note = the wrap is built in this async body, after the await, so a runtime with native async
 *         stack traces can carry the frames of the op that asked; no stack is promised (g001), and
 *         the cause carries the getter's own stack
 */
export const getDirectoryToPersistTo = async (input: {
  directory: DirectoryToPersistToInput;
  kind: DirectoryInputKind;
}): Promise<DirectoryToPersistTo> => {
  try {
    return isDirectoryGetter(input.directory)
      ? await input.directory()
      : await input.directory;
  } catch (cause: unknown) {
    return throwDirectoryReadFailure({ kind: input.kind, cause });
  }
};
