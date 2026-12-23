const {
  MAX_INPUT_LENGTH,
  isText,
  isRegexSafe,
  safeRegexTest,
  safeRegexTestSync
} = require('../src/utils/safeRegex');

describe('MAX_INPUT_LENGTH', () => {
  test('is the single source of truth for the input cap', () => {
    expect(MAX_INPUT_LENGTH).toBe(10000);
  });
});

describe('safeRegexTest', () => {
  test('resolves true for a matching safe regex', async () => {
    await expect(safeRegexTest(/^abc$/, 'abc')).resolves.toBe(true);
  });

  test('resolves false for a non-matching safe regex', async () => {
    await expect(safeRegexTest(/^abc$/, 'xyz')).resolves.toBe(false);
  });

  test('rejects input longer than the limit', async () => {
    await expect(
      safeRegexTest(/^a+$/, 'a'.repeat(MAX_INPUT_LENGTH + 1))
    ).rejects.toThrow('Input too long for regex validation');
  });

  test('accepts input exactly at the limit', async () => {
    await expect(
      safeRegexTest(/^a+$/, 'a'.repeat(MAX_INPUT_LENGTH))
    ).resolves.toBe(true);
  });

  test('rejects with the thrown error when the regex itself throws', async () => {
    // `regex.test` can throw on a hostile object; the wrapper must surface that
    // error rather than swallowing it or leaving the promise pending.
    const exploding = {
      toString: () => '/x/',
      test: () => {
        throw new Error('boom');
      }
    };
    await expect(safeRegexTest(exploding, 'abc')).rejects.toThrow('boom');
  });

  test('rejects an unsafe regex pattern', async () => {
    await expect(safeRegexTest(/(a+)+$/, 'aaa')).rejects.toThrow(
      'Unsafe regex pattern detected'
    );
  });
});

describe('safeRegexTestSync', () => {
  test('returns the match result for a safe regex', () => {
    expect(safeRegexTestSync(/^abc$/, 'abc')).toBe(true);
    expect(safeRegexTestSync(/^abc$/, 'xyz')).toBe(false);
  });

  test('throws when the input is longer than the limit', () => {
    expect(() =>
      safeRegexTestSync(/^a+$/, 'a'.repeat(MAX_INPUT_LENGTH + 1))
    ).toThrow('Input too long for pattern validation');
  });

  test('honours a custom maxLength', () => {
    expect(() => safeRegexTestSync(/^a+$/, 'aaaa', 3)).toThrow(
      'Input too long for pattern validation'
    );
    expect(safeRegexTestSync(/^a+$/, 'aaa', 3)).toBe(true);
  });
});

describe('isText', () => {
  test.each(['', 'abc', 0, -1.5])('accepts %p', (value) => {
    expect(isText(value)).toBe(true);
  });

  test.each([
    [[]],
    [['a']],
    [{}],
    [{ toString: () => 'a' }],
    [true],
    [false],
    [NaN],
    [Infinity],
    [null],
    [undefined],
    [new String('a')]
  ])('rejects %p', (value) => {
    expect(isText(value)).toBe(false);
  });
});

describe('isRegexSafe', () => {
  test('accepts ordinary patterns', () => {
    for (const regex of [/^abc$/, /\d+/, /[a-z]{2,5}/, /^\S+@\S+\.\S+$/]) {
      expect({ regex, safe: isRegexSafe(regex) }).toEqual({
        regex,
        safe: true
      });
    }
  });

  test('over-rejects a lazy quantifier, which the module documents as a known limitation', () => {
    // The `[+*?]{2,}` heuristic cannot tell `*?` (lazy) from a repeated
    // quantifier, so a perfectly safe lazy pattern is flagged. Asserting the
    // current behaviour keeps the limitation visible instead of silently
    // depending on it.
    expect(isRegexSafe(/(?:a)*?/)).toBe(false);
  });

  test('flags known catastrophic-backtracking shapes', () => {
    for (const regex of [/(a+)+$/, /(a|b)+c/, /(.*)*x/, /(a|b)+(c|d)+/]) {
      expect({ regex, safe: isRegexSafe(regex) }).toEqual({
        regex,
        safe: false
      });
    }
  });
});
