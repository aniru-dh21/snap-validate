/**
 * Keeps docs/messages.md and the messages the code produces the same.
 *
 * Every row in the doc needs a case below, and every case needs a row in the
 * matching table. To document a new message, add both. A message that has
 * neither is not detected.
 */
const fs = require('fs');
const path = require('path');
const {
  BaseValidator,
  validators,
  validate,
  validateAsync,
  safeParse,
  safeParseAsync,
  toStandardSchema,
  safeRegexTest,
  safeRegexTestSync
} = require('../src/index');

const tooLong = '1'.repeat(10001);
const unsafeRegex = /(a+)+$/;
const check = (value) => new BaseValidator(value);
const boom = () => {
  throw new Error('boom');
};
const throwingRegex = { test: boom, toString: () => '/a/' };

// message in the doc: [values for its {placeholders}, ...calls producing it]

// Each call gets the preset its table is named after.
const presetCases = {
  email: {
    'Email is required': [{}, (preset) => preset('')],
    'Invalid email format': [{}, (preset) => preset('nope')],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  },
  phone: {
    'Phone number is required': [{}, (preset) => preset('')],
    'Invalid phone number format': [{}, (preset) => preset('123')],
    'Unsupported phone format: {format}': [
      { format: 'zz' },
      (preset) => preset('1234567890', 'zz')
    ],
    'Custom validation error: Input too long for pattern validation': [
      {},
      (preset) => preset(tooLong)
    ]
  },
  creditCard: {
    'Credit card number is required': [{}, (preset) => preset('')],
    'Credit card must be 13-19 digits': [{}, (preset) => preset('4111')],
    'Invalid card number length': [{}, (preset) => preset('5555555555554')],
    'Invalid credit card number': [
      {},
      (preset) => preset('4111111111111112'),
      (preset) => preset('0000000000000')
    ],
    'Custom validation error: Input too long for pattern validation': [
      {},
      (preset) => preset(tooLong)
    ]
  },
  cardExpiry: {
    'Expiry date is required': [{}, (preset) => preset('')],
    'Invalid expiry date': [
      {},
      (preset) => preset('nope'),
      (preset) => preset('13/30'),
      (preset) => preset('02/2050', { now: '2030-01-15' })
    ],
    'Card has expired': [
      {},
      (preset) => preset('12/29', { now: '2030-01-15' })
    ],
    'Custom validation error: Input too long for pattern validation': [
      {},
      (preset) => preset(tooLong)
    ]
  },
  cvv: {
    'CVV is required': [{}, (preset) => preset('')],
    'Invalid CVV': [{}, (preset) => preset('12')],
    'Unsupported card brand: {brand}': [
      { brand: 'zz' },
      (preset) => preset('123', { brand: 'zz' })
    ],
    'Custom validation error: Input too long for pattern validation': [
      {},
      (preset) => preset(tooLong)
    ]
  },
  url: {
    'URL is required': [{}, (preset) => preset('')],
    'Invalid URL format': [
      {},
      (preset) => preset('nope'),
      (preset) => preset('http://example.com:99999')
    ],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  },
  password: {
    'Password is required': [{}, (preset) => preset('')],
    'Invalid password': [
      {},
      (preset) =>
        preset(Array(8).fill('x'), {
          requireUppercase: false,
          requireLowercase: false,
          requireNumbers: false
        })
    ],
    'Password must be at least {minLength} characters': [
      { minLength: 8 },
      (preset) => preset('Abc1')
    ],
    'Password must be at most {maxLength} characters': [
      { maxLength: 9 },
      (preset) => preset('Abcdefgh12', { maxLength: 9 })
    ],
    'Password must contain at least one uppercase letter': [
      {},
      (preset) => preset('abcdefg1')
    ],
    'Password must contain at least one lowercase letter': [
      {},
      (preset) => preset('ABCDEFG1')
    ],
    'Password must contain at least one number': [
      {},
      (preset) => preset('Abcdefgh')
    ],
    'Password must contain at least one special character': [
      {},
      (preset) => preset('Abcdefg1', { requireSpecialChars: true })
    ],
    'Value must be a string, array, or number': [{}, (preset) => preset({})],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  },
  alphanumeric: {
    'Value is required': [{}, (preset) => preset('')],
    'Only letters and numbers are allowed': [{}, (preset) => preset('a-b')],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  },
  numeric: {
    'Number is required': [{}, (preset) => preset('')],
    'Only numbers are allowed': [{}, (preset) => preset('1.5')],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  },
  zipCode: {
    'Zip code is required': [{}, (preset) => preset('')],
    'Invalid zip code format': [{}, (preset) => preset('123')],
    'Unsupported country code: {country}': [
      { country: 'zz' },
      (preset) => preset('12345', 'zz')
    ],
    'Custom validation error: Input too long for pattern validation': [
      {},
      (preset) => preset(tooLong)
    ]
  },
  uuid: {
    'UUID is required': [{}, (preset) => preset('')],
    'Invalid UUID format': [{}, (preset) => preset('nope')],
    'Input too long for pattern validation': [{}, (preset) => preset(tooLong)]
  }
};

const needsTwo = (item) => check(item).min(2);
const nested = { age: (value) => check(value).between(1, 5) };

// Each call returns a validator, which the test runs.
const ruleCases = {
  'This field is required': [{}, () => check('').required()],
  'Transform function failed: {error}': [
    { error: 'boom' },
    () => check('a').transform(boom)
  ],
  'Must equal {value}': [{ value: 5 }, () => check(1).equals(5)],
  'Must be one of: {values}': [
    { values: 'a, b' },
    () => check('c').oneOf(['a', 'b'])
  ],
  'Must be between {min} and {max}': [
    { min: 1, max: 5 },
    () => check(9).between(1, 5)
  ],
  'Minimum length is {length}': [
    { length: 3 },
    () => check('ab').min(3),
    () => check(2).min(3)
  ],
  'Maximum length is {length}': [
    { length: 1 },
    () => check('ab').max(1),
    () => check(2).max(1)
  ],
  'Value must be a string, array, or number': [
    {},
    () => check({}).min(1),
    () => check({}).max(1)
  ],
  'Must be an array': [{}, () => check('a').array()],
  'Value must be an array': [
    {},
    () => check('a').arrayOf(needsTwo),
    () => check('a').arrayOfAsync(needsTwo)
  ],
  'Invalid array items: [{index}]: {errors}': [
    { index: 1, errors: 'Minimum length is 2' },
    () => check([2, 1]).arrayOf(needsTwo),
    () => check([2, 1]).arrayOfAsync(needsTwo)
  ],
  'Invalid array items: [{index}]: Validation error - {error}': [
    { index: 0, error: 'boom' },
    () => check([1]).arrayOf(boom),
    () => check([1]).arrayOfAsync(boom)
  ],
  'Invalid object structure': [
    {},
    () => check('a').object(nested),
    () => check('a').objectAsync(nested)
  ],
  'Object validation failed - {field}: {errors}': [
    { field: 'age', errors: 'age: Must be between 1 and 5' },
    () => check({ age: 9 }).object(nested),
    () => check({ age: 9 }).objectAsync(nested)
  ],
  'Object validation error: {error}': [
    { error: 'Schema must be a valid object' },
    () => check({}).object(null),
    () => check({}).objectAsync(null)
  ],
  'Invalid format': [
    {},
    () => check('a').pattern(/b/),
    () => check('a').patternAsync(/b/)
  ],
  'Input too long for pattern validation': [
    {},
    () => check(tooLong).pattern(/1/),
    () => check(tooLong).patternAsync(/1/)
  ],
  'Pattern validation failed': [
    {},
    () => check('a').pattern(throwingRegex),
    () => check('a').patternAsync(throwingRegex)
  ],
  'Validation error: {error}': [
    { error: 'boom' },
    () => check('a').when(boom, check('a')),
    () => check('a').when(true, boom)
  ],
  'Custom validation failed': [{}, () => check('a').custom(() => false)],
  'Custom validation error: {error}': [
    { error: 'boom' },
    () => check('a').custom(boom)
  ],
  'Async validation failed': [
    {},
    () => check('a').customAsync(async () => false)
  ],
  'Async validation error: {error}': [
    { error: 'boom' },
    () => check('a').customAsync(boom)
  ]
};

const issueMessages = (result) => result.issues.map(({ message }) => message);

// Each call returns the messages.
const schemaCases = {
  '{field}: Validation setup error - {error}': [
    { field: 'age', error: 'boom' },
    () => validate({ age: boom }, {}).getErrors().age,
    async () => (await validateAsync({ age: boom }, {})).getErrors().age
  ],
  'Validation setup error - {error}': [
    { error: 'boom' },
    () => safeParse({ age: boom }, {}).error.fieldErrors.age,
    async () => (await safeParseAsync({ age: boom }, {})).error.fieldErrors.age,
    () =>
      issueMessages(toStandardSchema({ age: boom })['~standard'].validate({}))
  ],
  'Validator setup error: {error}': [
    { error: 'boom' },
    () => safeParse(boom, 1).error.formErrors,
    async () => (await safeParseAsync(boom, 1)).error.formErrors,
    () => issueMessages(toStandardSchema(boom)['~standard'].validate(1))
  ],
  'Expected an object': [
    {},
    () => safeParse({}, 'a').error.formErrors,
    async () => (await safeParseAsync({}, 'a')).error.formErrors,
    () => issueMessages(toStandardSchema({})['~standard'].validate('a'))
  ]
};

// Each call throws, or returns a promise that rejects.
const thrownCases = {
  'Potentially unsafe regex pattern detected. Please use a simple pattern.': [
    {},
    () => check('a').pattern(unsafeRegex),
    () => check('a').patternAsync(unsafeRegex)
  ],
  'between(): min must be a number, got {value}': [
    { value: "'1'" },
    () => check(1).between('1', 5)
  ],
  'between(): max must be a number, got {value}': [
    { value: 'NaN' },
    () => check(1).between(1, NaN)
  ],
  'between(): min ({min}) is greater than max ({max})': [
    { min: 5, max: 1 },
    () => check(1).between(5, 1)
  ],
  'min(): length must be a number, got {value}': [
    { value: "'3'" },
    () => check('a').min('3'),
    () => validators.password('a', { minLength: '3' })
  ],
  'max(): length must be a number, got {value}': [
    { value: 'null' },
    () => check('a').max(null)
  ],
  'password(): maxLength must be a number, got {value}': [
    { value: "'9'" },
    () => validators.password('a', { maxLength: '9' })
  ],
  'password(): maxLength ({maxLength}) is smaller than minLength ({minLength})':
    [
      { maxLength: 3, minLength: 8 },
      () => validators.password('a', { maxLength: 3 })
    ],
  'Schema must be a valid object': [
    {},
    () => validate(null, {}),
    () => validateAsync(null, {})
  ],
  'Data must be a valid object': [
    {},
    () => validate({}, null),
    () => validateAsync({}, null)
  ],
  'safeParse: this schema has async rules; use safeParseAsync instead': [
    {},
    () => safeParse((value) => check(value).customAsync(async () => true), 1)
  ],
  'toStandardSchema expects a validator factory function or a schema object': [
    {},
    () => toStandardSchema(null),
    () => safeParse(null, {}),
    () => safeParseAsync(null, {})
  ],
  'Input too long for regex validation': [
    {},
    () => safeRegexTest(/1/, tooLong)
  ],
  'Unsafe regex pattern detected': [{}, () => safeRegexTest(unsafeRegex, 'a')],
  'Input too long for pattern validation': [
    {},
    () => safeRegexTestSync(/1/, tooLong)
  ]
};

const casesByTable = {
  ...presetCases,
  'BaseValidator rules': ruleCases,
  'Schema errors': schemaCases,
  'Thrown errors': thrownCases
};

// Returns { heading: [message, ...] } for every table. A row that can't be read
// is kept with a wrong message, so the comparison with the cases fails.
const readTables = (markdown) => {
  const tables = {};
  let heading;
  let messageColumn;

  markdown.split(/\r?\n/).forEach((line) => {
    if (line.startsWith('#')) {
      heading = line.replace(/^#+ /, '').replace(/`/g, '');
    }
    // As in Markdown, a row inside a table doesn't need the leading |
    const inTable = messageColumn !== undefined && line.trim() !== '';
    if (!inTable && !line.startsWith('|')) {
      messageColumn = undefined;
      return;
    }

    const cells = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim());
    if (messageColumn === undefined) {
      messageColumn = cells.indexOf('Message');
      return;
    }
    if (/^[-|: ]+$/.test(line)) return;

    // A cell that isn't one code span is kept as it is, so it matches no case
    const [, message = cells[messageColumn]] =
      /^`([^`]+)`$/.exec(cells[messageColumn]) || [];
    tables[heading] = [...(tables[heading] || []), message];
  });

  return tables;
};

const fill = (template, values) =>
  template.replace(/\{(\w+)\}/g, (_, name) => values[name]);

const listCalls = (cases) =>
  Object.entries(cases).flatMap(([template, [values, ...calls]]) =>
    calls.map((call) => [fill(template, values), call])
  );

describe('docs/messages.md', () => {
  const tables = readTables(
    fs.readFileSync(path.join(__dirname, '../docs/messages.md'), 'utf8')
  );

  it('has a table for every preset and no unknown tables', () => {
    expect(Object.keys(presetCases).sort()).toEqual(
      Object.keys(validators).sort()
    );
    expect(Object.keys(tables).sort()).toEqual(
      Object.keys(casesByTable).sort()
    );
  });

  it.each(Object.keys(casesByTable))('%s: lists every message once', (name) => {
    // toEqual() would ignore an undefined message
    expect([...(tables[name] || [])].sort()).toStrictEqual(
      Object.keys(casesByTable[name]).sort()
    );
  });
});

describe('documented messages are what the code produces', () => {
  describe.each(Object.keys(presetCases))('%s', (name) => {
    it.each(listCalls(presetCases[name]))('%s', (message, call) => {
      expect(call(validators[name]).validate().errors).toContain(message);
    });
  });

  it.each(listCalls(ruleCases))('rule: %s', async (message, call) => {
    expect((await call().validateAsync()).errors).toEqual([message]);
  });

  it.each(listCalls(schemaCases))('schema: %s', async (message, call) => {
    expect(await call()).toEqual([message]);
  });

  it.each(listCalls(thrownCases))('thrown: %s', async (message, call) => {
    // toThrow() with an Error compares the whole message, not a part of it
    await expect(async () => call()).rejects.toThrow(new Error(message));
  });
});

describe('field name prefix described in docs/messages.md', () => {
  const required = (value) => check(value).required();

  it('is added by validate() and not by safeParse()', () => {
    const schema = { age: required };

    expect(validate(schema, {}).getErrors().age).toEqual([
      'age: This field is required'
    ]);
    expect(safeParse(schema, {}).error.fieldErrors.age).toEqual([
      'This field is required'
    ]);
  });

  it('is skipped when the message already names the field', () => {
    const { errors } = validate({ email: validators.email }, { email: '' });

    expect(errors.email.errors).toContain('Email is required');
  });

  it('stays on the inner fields of object() with safeParse()', () => {
    const schema = { user: (value) => check(value).object({ age: required }) };

    expect(safeParse(schema, { user: {} }).error.fieldErrors.user).toEqual([
      'Object validation failed - age: age: This field is required'
    ]);
  });

  it('is not added to errors from a validator inside when()', () => {
    const schema = { age: (value) => check(value).when(true, required(value)) };

    expect(validate(schema, {}).getErrors().age).toEqual([
      'This field is required'
    ]);
  });
});
