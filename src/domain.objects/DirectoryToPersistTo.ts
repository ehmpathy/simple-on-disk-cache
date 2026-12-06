import type { SimpleOnDiskCacheCloudAdapter } from './SimpleOnDiskCacheCloudAdapter';

/**
 * the directory to persist your cache to can be either a local disk or a cloud disk
 */
export type DirectoryToPersistTo =
  | { local: { path: string } }
  | { cloud: { path: string; via: SimpleOnDiskCacheCloudAdapter } };

/**
 * .what = every shape a caller may hand `createCache` as its `directory`
 * .why = the directory may need runtime config (an ssm param, an aws region) to compute, so it may
 *        arrive as a value, a promise, or a getter. the cache reads it on the first op, never at build
 */
export type DirectoryToPersistToInput =
  | DirectoryToPersistTo
  | Promise<DirectoryToPersistTo>
  | (() => Promise<DirectoryToPersistTo>);
