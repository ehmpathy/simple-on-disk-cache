import type {
  DirectoryToPersistTo,
  DirectoryToPersistToInput,
} from '@/src/domain.objects/DirectoryToPersistTo';

import { asDirectoryInputKind } from './asDirectoryInputKind';
import { asDirectoryToPersistTo } from './asDirectoryToPersistTo';
import { genLocalDirectory } from './genLocalDirectory';
import { getDirectoryToPersistTo } from './getDirectoryToPersistTo';
import { isLocalDirectory } from './isLocalDirectory';
import { setDirectoryRejectionHandled } from './setDirectoryRejectionHandled';
import { withMemoUntilFailure } from './withMemoUntilFailure';

/**
 * .what = cast a `directory` input into a lazy reader: the first call reads the directory (and, on
 *         the local tier, creates it), every later call reuses that one result
 * .why = a cache built at module load must do no i/o. a getter may need runtime config (an ssm
 *        param, an aws region) that an import-only deploy check lacks, so the read waits for the
 *        first op, where a caller awaits it and a failure has a handler by construction
 * .note = the cast itself calls no getter and does no i/o. the read and the local mkdir are two
 *         stages, each shared by concurrent calls and each run again only after its own failure,
 *         so a mkdir fault never calls the getter twice
 */
export const asLazyDirectoryToPersistTo = (input: {
  directory: DirectoryToPersistToInput;
}): (() => Promise<DirectoryToPersistTo>) => {
  // name the input shape once, for the failure message
  const kind = asDirectoryInputKind({ directory: input.directory });

  // mark a promise input handled at build, so a rejection before the first op is never unhandled
  setDirectoryRejectionHandled({ directory: input.directory });

  // stage one: read the directory and parse what it gave, once per success
  const readDirectory = withMemoUntilFailure(async () => {
    const value = await getDirectoryToPersistTo({
      directory: input.directory,
      kind,
    });
    return asDirectoryToPersistTo({ value, kind });
  });

  // stage two: ensure the local tier exists before any op reads or writes it, once per success
  return withMemoUntilFailure(async () => {
    const directory = await readDirectory();
    if (isLocalDirectory(directory))
      await genLocalDirectory({ path: directory.local.path });
    return directory;
  });
};
