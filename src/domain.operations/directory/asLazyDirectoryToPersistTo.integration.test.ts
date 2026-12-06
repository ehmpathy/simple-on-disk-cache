import { given, then, when } from 'test-fns';

import type { DirectoryToPersistTo } from '@/src/domain.objects/DirectoryToPersistTo';
import type { SimpleOnDiskCacheCloudAdapter } from '@/src/domain.objects/SimpleOnDiskCacheCloudAdapter';

import fs from 'node:fs';
import { asLazyDirectoryToPersistTo } from './asLazyDirectoryToPersistTo';

/**
 * integration coverage for the lazy directory reader at the filesystem boundary
 *
 * .why = only the local tier owns a directory on the machine; a cloud directory must reach the
 *        cache with no mkdir, so the reader is observed against the real fs module
 */
describe('asLazyDirectoryToPersistTo', () => {
  given('[case1] a getter that gives a cloud directory', () => {
    when('[t0] the directory is read', () => {
      then(
        'it gives the cloud directory and creates no local directory',
        async () => {
          // .note = a fake adapter: the reader never calls it
          const viaFake: SimpleOnDiskCacheCloudAdapter = {
            get: async () => null,
            set: async () => undefined,
          };
          const directoryCloud: DirectoryToPersistTo = {
            cloud: { path: 's3://some-bucket/some/prefix/', via: viaFake },
          };

          // a call-through spy observes the real fs; it replaces no behavior
          const mkdir = jest.spyOn(fs.promises, 'mkdir');
          try {
            const getDirectory = asLazyDirectoryToPersistTo({
              directory: async () => directoryCloud,
            });
            expect(await getDirectory()).toBe(directoryCloud);
            expect(mkdir).toHaveBeenCalledTimes(0);
          } finally {
            mkdir.mockRestore();
          }
        },
      );
    });
  });
});
