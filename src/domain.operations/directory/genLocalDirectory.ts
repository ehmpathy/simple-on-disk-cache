import { promises as fs } from 'node:fs';
import { throwDirectoryCreateFailure } from './throwDirectoryCreateFailure';

/**
 * .what = ensure the local directory exists, created with its parents if absent
 * .why = the local tier writes files under this path, so it must exist before the first op;
 *        a failure surfaces with the path, its absolute form, and the fix
 * .note = idempotent: a directory already present is a no-op
 */
export const genLocalDirectory = async (input: {
  path: string;
}): Promise<void> => {
  await fs.mkdir(input.path, { recursive: true }).catch((cause: unknown) =>
    throwDirectoryCreateFailure({
      path: input.path,
      cwd: process.cwd(),
      cause,
    }),
  );
};
