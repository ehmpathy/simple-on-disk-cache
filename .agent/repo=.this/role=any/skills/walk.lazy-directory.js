// .what = walk the critical paths of the lazy directory against the built package, as a caller would
// .why = a byhand proof that a cache built at module scope does no i/o, reads its directory once on
//        the first op, surfaces a read failure on that op, and still takes a value or a promise
// .note = run via walk.lazy-directory.sh, which builds first; reads ./dist from the repo root
const { createCache } = require(`${process.cwd()}/dist/index.js`);
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-lazydir-'));
const log = (line) => console.log(line);

const walkModuleScopeRecovery = async () => {
  log('== path 1: build at module scope, getter fails, then recovers ==');
  let calls = 0;
  let reachable = false;
  const dir = path.join(scratch, 'surf-school-app');
  const cache = createCache({
    directory: async () => {
      calls += 1;
      if (!reachable)
        throw new Error('ssm param /surf-school-app/cache-bucket not found');
      return { local: { path: dir } };
    },
  });
  log(`after build: getter calls = ${calls}, dir exists = ${fs.existsSync(dir)}`);
  const error = await cache.set('k', 'v').catch((caught) => caught);
  log(`first set rejected:\n${error.message}`);
  log(`cause: ${error.cause.message}`);
  reachable = true;
  await cache.set('k', 'v');
  log(`retry set ok; get = ${await cache.get('k')}; getter calls = ${calls}`);
  await cache.get('k');
  log(`warm get; getter calls = ${calls}`);
};

const walkConcurrentFirstOps = async () => {
  log('\n== path 2: five concurrent first ops ==');
  let calls = 0;
  const cache = createCache({
    directory: async () => {
      calls += 1;
      return { local: { path: path.join(scratch, 'shared') } };
    },
  });
  await Promise.all([
    cache.get('a'),
    cache.set('a', '1'),
    cache.get('b'),
    cache.set('b', '2'),
    cache.keys(),
  ]);
  log(`getter calls = ${calls}`);
};

const walkValueAndPromise = async () => {
  log('\n== path 3: a value and a promise ==');
  const cacheValue = createCache({
    directory: { local: { path: path.join(scratch, 'value') } },
  });
  await cacheValue.set('x', 'by-value');
  log(`value: get = ${await cacheValue.get('x')}`);
  const directoryPromise = (async () => ({
    local: { path: path.join(scratch, 'promise') },
  }))();
  const cachePromise = createCache({ directory: directoryPromise });
  await cachePromise.set('x', 'by-promise');
  log(`promise: get = ${await cachePromise.get('x')}`);
};

const walkRejectedPromise = async () => {
  log('\n== path 4: a promise that rejects at load ==');
  const directoryRejected = (async () => {
    throw new Error('region is absent');
  })();
  const cache = createCache({ directory: directoryRejected });
  await new Promise((done) => setTimeout(done, 50));
  log('no unhandled rejection after a tick');
  const error = await cache.get('x').catch((caught) => caught);
  log(`get rejected:\n${error.message}`);
};

const main = async () => {
  await walkModuleScopeRecovery();
  await walkConcurrentFirstOps();
  await walkValueAndPromise();
  await walkRejectedPromise();
};

main()
  .finally(() => fs.rmSync(scratch, { recursive: true, force: true }))
  .catch((error) => {
    console.error('walk failed', error);
    process.exitCode = 1;
  });
