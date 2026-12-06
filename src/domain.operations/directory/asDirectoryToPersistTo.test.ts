import { MalfunctionError } from 'helpful-errors';
import { getError } from 'test-fns';

import type { DirectoryToPersistTo } from '@/src/domain.objects/DirectoryToPersistTo';
import type { SimpleOnDiskCacheCloudAdapter } from '@/src/domain.objects/SimpleOnDiskCacheCloudAdapter';

import { asDirectoryToPersistTo } from './asDirectoryToPersistTo';

/**
 * unit coverage for the directory parse
 *
 * .why = a getter or promise is untyped at runtime; a bad value must fail loud with the fix, never
 *        reach the tier dispatch as a bare TypeError
 */
const directoryLocal: DirectoryToPersistTo = { local: { path: '/tmp/x' } };
// .note = a fake adapter: the parse checks its shape and never calls it, so the unit suite needs no network sdk
const viaFake: SimpleOnDiskCacheCloudAdapter = {
  get: async () => null,
  set: async () => undefined,
};
const directoryCloud: DirectoryToPersistTo = {
  cloud: { path: 's3://some-bucket/some/prefix/', via: viaFake },
};

describe('asDirectoryToPersistTo', () => {
  test('a local directory passes through as is', () => {
    expect(
      asDirectoryToPersistTo({ value: directoryLocal, kind: 'getter' }),
    ).toBe(directoryLocal);
  });

  test('a cloud directory passes through as is', () => {
    expect(
      asDirectoryToPersistTo({ value: directoryCloud, kind: 'promise' }),
    ).toBe(directoryCloud);
  });

  test('a cloud directory whose adapter is a function object passes through as is', () => {
    const via = Object.assign(() => undefined, {
      get: viaFake.get,
      set: viaFake.set,
    });
    const directory = { cloud: { path: 's3://b/p/', via } };
    expect(asDirectoryToPersistTo({ value: directory, kind: 'getter' })).toBe(
      directory,
    );
  });

  const BAD_CASES: { description: string; value: unknown; named: string }[] = [
    { description: 'undefined', value: undefined, named: 'undefined' },
    { description: 'null', value: null, named: 'null' },
    { description: 'a string', value: '/tmp/x', named: 'a string' },
    {
      description: 'an object with neither key',
      value: { path: '/tmp/x' },
      named: 'an object',
    },
    {
      description: 'a local directory with no path',
      value: { local: {} },
      named: 'an object',
    },
    {
      description: 'a cloud directory with no adapter',
      value: { cloud: { path: 's3://b/p/' } },
      named: 'an object',
    },
    {
      description: 'a cloud directory whose adapter lacks set',
      value: { cloud: { path: 's3://b/p/', via: { get: async () => null } } },
      named: 'an object',
    },
    {
      description: 'a cloud directory whose adapter lacks get',
      value: { cloud: { path: 's3://b/p/', via: { set: async () => {} } } },
      named: 'an object',
    },
  ];
  BAD_CASES.forEach((thisCase) => {
    test(`${thisCase.description} fails loud and names the fix`, async () => {
      const error = await getError(() =>
        asDirectoryToPersistTo({ value: thisCase.value, kind: 'getter' }),
      );
      expect(error).toBeInstanceOf(MalfunctionError);
      expect(error.message).toContain(
        `the \`directory\` getter gave ${thisCase.named}, which is neither { local } nor { cloud }.`,
      );
      expect(error.message).toContain('to fix: give');
      expect(error.message).toContain(
        'the next get or set reads the directory again',
      );
    });
  });

  const RETRY_CASES: { kind: 'getter' | 'promise' | 'value'; note: string }[] =
    [
      { kind: 'getter', note: 'the next get or set reads the directory again' },
      {
        kind: 'promise',
        note: 'a settled promise cannot be read again, so pass a getter to retry',
      },
      {
        kind: 'value',
        note: 'a value is read once, so build the cache again with a valid directory',
      },
    ];
  RETRY_CASES.forEach((thisCase) => {
    test(`a bad shape from a ${thisCase.kind} says what the next op does, and the message is snapped`, async () => {
      const error = await getError(() =>
        asDirectoryToPersistTo({ value: undefined, kind: thisCase.kind }),
      );
      expect(error.message).toContain('this happens when');
      expect(error.message).toContain(thisCase.note);
      expect(error.message).toMatchSnapshot();
    });
  });
});
