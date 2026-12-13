const { BaseValidator, safeParseAsync } = require('../src/index');

function createDeferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('out-of-order async validation', () => {
  it('keeps each safeParseAsync result isolated even when an earlier check resolves last', async () => {
    const checks = {};
    const schema = {
      username: (value) =>
        new BaseValidator(value).customAsync(async (name) => {
          checks[name] = createDeferred();
          const available = await checks[name].promise;
          return available || 'Username is taken';
        })
    };

    const alicePromise = safeParseAsync(schema, { username: 'alice' });
    const bobPromise = safeParseAsync(schema, { username: 'bob' });

    checks.bob.resolve(true);
    checks.alice.resolve(false);

    const [aliceResult, bobResult] = await Promise.all([
      alicePromise,
      bobPromise
    ]);

    expect(aliceResult.success).toBe(false);
    expect(aliceResult.error.fieldErrors.username).toEqual([
      'Username is taken'
    ]);
    expect(bobResult).toEqual({
      success: true,
      data: { username: 'bob' }
    });
  });

  it('keeps only the latest result when slow earlier check resolves after a newer check', async () => {
    const checks = {};
    const schema = {
      username: (value) =>
        new BaseValidator(value).customAsync(async (name) => {
          checks[name] = createDeferred();
          const available = await checks[name].promise;
          return available || 'Username is taken';
        })
    };

    const shown = [];
    const showResult = (result) => {
      shown.push(result);
    };

    let latest = 0;
    async function checkUsername(value) {
      const id = ++latest;
      const result = await safeParseAsync(schema, { username: value });
      if (id !== latest) return; // a newer check has started; ignore this one
      showResult(result);
    }

    const aliceRun = checkUsername('alice');
    const bobRun = checkUsername('bob');

    checks.bob.resolve(true);
    await bobRun;

    checks.alice.resolve(false);
    await aliceRun;

    expect(shown).toEqual([
      {
        success: true,
        data: { username: 'bob' }
      }
    ]);
  });
});
