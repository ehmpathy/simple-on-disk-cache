import { MalfunctionError } from 'helpful-errors';

import type { DirectoryToPersistTo } from '@/src/domain.objects/DirectoryToPersistTo';

import type { DirectoryInputKind } from './asDirectoryInputKind';

/**
 * .what = parse what a `directory` input gave into a DirectoryToPersistTo, or fail loud
 * .why = a getter or promise is untyped at runtime; one that gives `undefined` or a string would
 *        otherwise reach the tier dispatch and throw a bare TypeError with no cache name and no fix
 */
export const asDirectoryToPersistTo = (input: {
  value: unknown;
  kind: DirectoryInputKind;
}): DirectoryToPersistTo => {
  if (isLocalDirectoryShape(input.value)) return input.value;
  if (isCloudDirectoryShape(input.value)) return input.value;
  throw new MalfunctionError(
    [
      `simple-on-disk-cache could not read its directory — the \`directory\` ${input.kind} gave ${asValueDescription(input.value)}, which is neither { local } nor { cloud }.`,
      'this happens when the directory is built from config that gave no value, or from a value of another shape.',
      `to fix: give \`{ local: { path } }\` or \`{ cloud: { path, via } }\`; ${RETRY_NOTE_BY_KIND[input.kind]}.`,
    ].join('\n'),
  );
};

/**
 * .what = what the caller can expect after a bad shape, per input kind
 * .why = a getter is called again on the next op; a settled promise or a plain value is not
 */
const RETRY_NOTE_BY_KIND: Record<DirectoryInputKind, string> = {
  getter: 'the next get or set reads the directory again',
  promise: 'a settled promise cannot be read again, so pass a getter to retry',
  value:
    'a value is read once, so build the cache again with a valid directory',
};

/**
 * .what = whether a value has the local directory shape
 */
const isLocalDirectoryShape = (
  value: unknown,
): value is { local: { path: string } } =>
  typeof value === 'object' &&
  value !== null &&
  'local' in value &&
  typeof value.local === 'object' &&
  value.local !== null &&
  'path' in value.local &&
  typeof value.local.path === 'string';

/**
 * .what = whether a value has the cloud directory shape
 * .note = `via` may be any non-null object or a function object: an adapter is read only by its
 *         `get` and `set` members, which a function can carry as well as a plain object
 */
const isCloudDirectoryShape = (
  value: unknown,
): value is Extract<DirectoryToPersistTo, { cloud: unknown }> =>
  typeof value === 'object' &&
  value !== null &&
  'cloud' in value &&
  typeof value.cloud === 'object' &&
  value.cloud !== null &&
  'path' in value.cloud &&
  typeof value.cloud.path === 'string' &&
  'via' in value.cloud &&
  isCloudAdapterShape(value.cloud.via);

/**
 * .what = whether a value carries the cloud adapter members: a `set` function, and a `get` that is a
 *         function or a `{ one }` namespace
 */
const isCloudAdapterShape = (via: unknown): boolean => {
  if (!((typeof via === 'object' && via !== null) || typeof via === 'function'))
    return false;
  if (!('set' in via) || typeof via.set !== 'function') return false;
  if (!('get' in via)) return false;
  if (typeof via.get === 'function') return true;
  return (
    typeof via.get === 'object' &&
    via.get !== null &&
    'one' in via.get &&
    typeof via.get.one === 'function'
  );
};

/**
 * .what = name a bad value for the failure message, with no dump of its contents
 */
const asValueDescription = (value: unknown): string => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'object') return 'an object';
  return `a ${typeof value}`;
};
