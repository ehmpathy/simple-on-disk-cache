import type { DirectoryToPersistToInput } from '@/src/domain.objects/DirectoryToPersistTo';

/**
 * .what = whether a `directory` input is a getter
 * .why = the one getter test, shared by the classifier and the read, so the two cannot drift
 */
export const isDirectoryGetter = (
  directory: DirectoryToPersistToInput,
): directory is Extract<DirectoryToPersistToInput, () => unknown> =>
  typeof directory === 'function';
