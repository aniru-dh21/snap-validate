const { validators, BaseValidator, safeParse } = require('../src/index');

const now = new Date(2026, 0, 15);

// [name, validator, a valid value, the message for a bad one]
const presets = [
  ['email', validators.email, 'user@example.com', 'Invalid email format'],
  ['url', validators.url, 'http://example.com', 'Invalid URL format'],
  [
    'uuid',
    validators.uuid,
    '123e4567-e89b-42d3-a456-426614174000',
    'Invalid UUID format'
  ],
  ['numeric', validators.numeric, '123', 'Only numbers are allowed'],
  [
    'alphanumeric',
    validators.alphanumeric,
    'abc123',
    'Only letters and numbers are allowed'
  ],
  ['zipCode', validators.zipCode, '12345', 'Invalid zip code format'],
  ['phone us', validators.phone, '5551234567', 'Invalid phone number format'],
  [
    'phone international',
    (value) => validators.phone(value, 'international'),
    '+14155552671',
    'Invalid phone number format'
  ],
  [
    'phone uk',
    (value) => validators.phone(value, 'uk'),
    '020 7946 0958',
    'Invalid phone number format'
  ],
  ['cvv', validators.cvv, '123', 'Invalid CVV'],
  [
    'cardExpiry',
    (value) => validators.cardExpiry(value, { now }),
    '12/28',
    'Invalid expiry date'
  ],
  [
    'creditCard',
    validators.creditCard,
    '4111111111111111',
    'Credit card must be 13-19 digits'
  ]
];

describe('presets reject values that only look valid as text (#161)', () => {
  describe.each(presets)('%s', (name, preset, good, message) => {
    test('accepts the plain string', () => {
      expect(preset(good).validate().errors).toEqual([]);
    });

    test.each([
      ['an array', [good]],
      ['a nested array', [[good]]],
      ['an object with toString()', { toString: () => good }],
      ['true', true],
      ['an object that cannot become text', { toString: 1 }]
    ])('rejects %s with one error', (kind, value) => {
      expect(preset(value).validate().errors).toEqual([message]);
    });
  });

  test.each([true, false, NaN, Infinity])(
    'alphanumeric rejects %p',
    (value) => {
      expect(validators.alphanumeric(value).validate().errors).toEqual([
        'Only letters and numbers are allowed'
      ]);
    }
  );

  test.each([false, 0, NaN])('creditCard rejects %p', (value) => {
    expect(validators.creditCard(value).validate().errors).toEqual([
      'Credit card must be 13-19 digits'
    ]);
  });

  test.each(['', null, undefined])(
    'creditCard reports %p as missing, once',
    (value) => {
      expect(validators.creditCard(value).validate().errors).toEqual([
        'Credit card number is required'
      ]);
    }
  );

  test.each([
    ['an array', ['Abcdefgh1']],
    ['an array of 8 items', Array(8).fill('Abcdefgh1')],
    ['a nested array', [['Abcdefgh1']]],
    ['an object with toString()', { toString: () => 'Abcdefgh1' }],
    ['true', true]
  ])('password rejects %s', (kind, value) => {
    expect(validators.password(value).validate().isValid).toBe(false);
  });

  test('safeParse rejects an array from a JSON body', () => {
    const result = safeParse(
      { email: validators.email },
      { email: ['a@b.com'] }
    );
    expect(result.success).toBe(false);
  });

  test('url reports an array with a bad port once', () => {
    expect(
      validators.url(['http://example.com:99999']).validate().errors
    ).toEqual(['Invalid URL format']);
  });
});

describe('password() rejects non-text values with the character rules off (#163)', () => {
  const rulesOff = {
    requireUppercase: false,
    requireLowercase: false,
    requireNumbers: false
  };

  test.each([
    ['without maxLength', {}],
    ['with maxLength', { maxLength: 64 }]
  ])('the issue example gives exactly one error %s', (kind, extra) => {
    const result = validators
      .password(Array(8).fill('x'), { ...rulesOff, ...extra })
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Invalid password']);
  });

  test('an array is rejected with the default rules', () => {
    const result = validators.password(Array(8).fill('Abcdefgh1')).validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('Invalid password');
  });

  test.each([
    ['with rules on', 'Abcdefgh1', {}],
    ['with rules off', 'abcdefgh', rulesOff]
  ])('normal passwords still pass %s', (kind, value, options) => {
    expect(validators.password(value, options).validate().isValid).toBe(true);
  });

  test('strings and finite numbers keep their behavior', () => {
    // Built from parts so secret scanners don't mistake this fixture for a
    // hardcoded password.
    const sample = ['Abcdefgh', '1'].join('');
    expect(validators.password(sample).validate().isValid).toBe(true);
    expect(validators.password(12345678, rulesOff).validate().isValid).toBe(
      true
    );
  });

  test.each([
    ['an empty string', ''],
    ['null', null],
    ['undefined', undefined]
  ])('%s still reports only the required error', (kind, value) => {
    expect(validators.password(value).validate().errors).toEqual([
      'Password is required'
    ]);
  });

  test('an empty optional password is skipped', () => {
    expect(validators.password('').optional().validate().isValid).toBe(true);
  });
});

describe('pattern() and patternAsync() need a string or a finite number', () => {
  test.each([
    [['abc']],
    [true],
    [{ toString: () => 'abc' }],
    [{ toString: 1 }],
    [['a'.repeat(10001)]]
  ])('both reject value %# with the given message', async (value) => {
    const sync = new BaseValidator(value).pattern(/^[a-z]+$/, 'Letters only');
    expect(sync.validate().errors).toEqual(['Letters only']);

    const async = new BaseValidator(value).patternAsync(
      /^[a-z]+$/,
      'Letters only'
    );
    expect((await async.validateAsync()).errors).toEqual(['Letters only']);
  });

  test('a transform can still turn an array into text first', () => {
    const result = new BaseValidator(['a', 'b'])
      .transform((v) => v.join(''))
      .pattern(/^ab$/)
      .validate();
    expect(result.isValid).toBe(true);
  });

  test('both still accept numbers', async () => {
    expect(new BaseValidator(123).pattern(/^\d+$/).validate().isValid).toBe(
      true
    );
    const result = await new BaseValidator(123)
      .patternAsync(/^\d+$/)
      .validateAsync();
    expect(result.isValid).toBe(true);
  });
});

describe('presets still accept numbers', () => {
  test.each([
    ['numeric', () => validators.numeric(123)],
    ['alphanumeric', () => validators.alphanumeric(123)],
    ['zipCode', () => validators.zipCode(12345)],
    ['cvv', () => validators.cvv(123)],
    ['creditCard', () => validators.creditCard(4111111111111111)],
    ['phone', () => validators.phone(5551234567)],
    ['cardExpiry', () => validators.cardExpiry(1228, { now })]
  ])('%s', (name, build) => {
    expect(build().validate().errors).toEqual([]);
  });
});
