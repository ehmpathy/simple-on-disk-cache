import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { randomUUID } from 'node:crypto';
import { existsSync, promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { types } from 'node:util';
import { genLocalDirectory } from './genLocalDirectory';

/**
 * integration coverage for the local directory create
 *
 * .why = the local tier writes under this path, so the create must make every absent parent, be a
 *        no-op on a present dir, and fail loud with the create message when the os refuses
 */
describe('genLocalDirectory', () => {
  const getScratchPath = (): string =>
    join(tmpdir(), 'simple-on-disk-cache-genlocaldirectory', randomUUID());

  given('[case1] a path whose parents are all absent', () => {
    when('[t0] the directory is generated', () => {
      then('it creates the directory with every absent parent', async () => {
        const path = join(getScratchPath(), 'a', 'b', 'c');
        await genLocalDirectory({ path });
        expect(existsSync(path)).toEqual(true);
      });
    });
  });

  given('[case2] a path whose directory is present', () => {
    when('[t0] the directory is generated again', () => {
      then('it is a no-op', async () => {
        const path = getScratchPath();
        await genLocalDirectory({ path });
        await genLocalDirectory({ path });
        expect(existsSync(path)).toEqual(true);
      });
    });
  });

  given('[case3] a path whose parent is a regular file', () => {
    when('[t0] the directory is generated', () => {
      then('it fails loud with the create message and the cause', async () => {
        // a file sits where a parent dir must go, so the os refuses with ENOTDIR
        const scratchPath = getScratchPath();
        await fs.mkdir(scratchPath, { recursive: true });
        const blockerPath = join(scratchPath, 'blocker');
        await fs.writeFile(blockerPath, 'a file, not a dir');
        const path = join(blockerPath, 'cache');

        const error = await getError(genLocalDirectory({ path }));
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          `could not create its local directory at ${path} — ENOTDIR`,
        );
        expect(error.message).not.toContain(`(${path})`);
        // .note = an fs error under jest comes from another realm, so check it realm-safe
        expect(types.isNativeError(error.cause)).toEqual(true);
        expect(error.cause).toMatchObject({ code: 'ENOTDIR' });
      });
    });
  });
});
