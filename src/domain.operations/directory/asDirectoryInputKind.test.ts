import type {
  DirectoryToPersistTo,
  DirectoryToPersistToInput,
} from '@/src/domain.objects/DirectoryToPersistTo';
import type { SimpleOnDiskCacheCloudAdapter } from '@/src/domain.objects/SimpleOnDiskCacheCloudAdapter';

import { runInNewContext } from 'node:vm';
import { asDirectoryInputKind } from './asDirectoryInputKind';

/**
 * unit coverage for the directory input shape classifier
 *
 * .why = the build-time guard and the failure message both read this one classifier; a promise from
 *        another realm or a thenable must still read as a promise, or its early rejection goes unhandled
 */
const directoryLocal: DirectoryToPersistTo = { local: { path: '/tmp/x' } };
// .note = a fake adapter: the classifier never calls it, so the unit suite needs no network sdk
const viaFake: SimpleOnDiskCacheCloudAdapter = {
  get: async () => null,
  set: async () => undefined,
};
const directoryCloud: DirectoryToPersistTo = {
  cloud: { path: 's3://some-bucket/some/prefix/', via: viaFake },
};

// a fulfilled promise built in another realm: not an instance of this realm's Promise
const promiseCrossRealm: Promise<DirectoryToPersistTo> = runInNewContext(
  '(async () => directory)()',
  { directory: directoryLocal },
);

// a bare thenable, as a non-native promise library would hand in
// .note = a thenable stands in for a promise; it is only classified here, never awaited
const thenable = {
  // biome-ignore lint/suspicious/noThenProperty: the subject under test is a thenable
  then: (onFulfilled: (value: DirectoryToPersistTo) => unknown) =>
    onFulfilled(directoryLocal),
} as unknown as Promise<DirectoryToPersistTo>;

const TEST_CASES: {
  description: string;
  given: { directory: DirectoryToPersistToInput };
  expect: { kind: 'getter' | 'promise' | 'value' };
}[] = [
  {
    description: 'an async getter is a getter',
    given: { directory: async () => directoryLocal },
    expect: { kind: 'getter' },
  },
  {
    description: 'a native promise is a promise',
    given: { directory: (async () => directoryLocal)() },
    expect: { kind: 'promise' },
  },
  {
    description: 'a promise from another realm is a promise',
    given: { directory: promiseCrossRealm },
    expect: { kind: 'promise' },
  },
  {
    description: 'a thenable is a promise',
    given: { directory: thenable },
    expect: { kind: 'promise' },
  },
  {
    description: 'a local directory value is a value',
    given: { directory: directoryLocal },
    expect: { kind: 'value' },
  },
  {
    description: 'a cloud directory value is a value',
    given: { directory: directoryCloud },
    expect: { kind: 'value' },
  },
];

describe('asDirectoryInputKind', () => {
  TEST_CASES.forEach((thisCase) => {
    test(thisCase.description, () => {
      expect(asDirectoryInputKind(thisCase.given)).toEqual(
        thisCase.expect.kind,
      );
    });
  });
});
