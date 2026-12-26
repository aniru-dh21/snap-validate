const { BaseValidator, safeParse, validate } = require('../src/index');

// Bounds are part of the schema, so a bad one should throw when the rule is
// added instead of failing every value later (issue #122).
describe('between() / min() / max() bound checks', () => {
  describe('between()', () => {
    test('throws a TypeError when min is greater than max', () => {
      expect(() => new BaseValidator(5).between(10, 1)).toThrow(TypeError);
      expect(() => new BaseValidator(5).between(10, 1)).toThrow(
        'between(): min (10) is greater than max (1)'
      );
      expect(() => new BaseValidator(5).between(0, -Infinity)).toThrow(
        'between(): min (0) is greater than max (-Infinity)'
      );
    });

    test('reports the setup error for the field inside a schema', () => {
      const result = safeParse(
        { age: (v) => new BaseValidator(v).between(10, 1) },
        { age: 5 }
      );
      expect(result.success).toBe(false);
      expect(result.error.fieldErrors.age).toEqual([
        'Validation setup error - between(): min (10) is greater than max (1)'
      ]);

      const legacy = validate(
        { age: (v) => new BaseValidator(v).between(10, 1) },
        { age: 5 }
      );
      expect(legacy.isValid).toBe(false);
      expect(legacy.getErrors().age).toEqual([
        'age: Validation setup error - between(): min (10) is greater than max (1)'
      ]);
    });

    test.each([
      ['NaN', NaN, 'NaN'],
      ['a numeric string', '1', "'1'"],
      ['undefined', undefined, 'undefined'],
      ['null', null, 'null'],
      ['an object', {}, '[object Object]']
    ])('throws a TypeError when min is %s', (_label, bound, shown) => {
      expect(() => new BaseValidator(5).between(bound, 10)).toThrow(TypeError);
      expect(() => new BaseValidator(5).between(bound, 10)).toThrow(
        'between(): min must be a number, got ' + shown
      );
    });

    test.each([
      ['NaN', NaN],
      ['a numeric string', '10'],
      ['undefined', undefined]
    ])('throws a TypeError when max is %s', (_label, bound) => {
      expect(() => new BaseValidator(5).between(1, bound)).toThrow(TypeError);
      expect(() => new BaseValidator(5).between(1, bound)).toThrow(
        /^between\(\): max must be a number, got /
      );
    });

    test('throws even when the field is optional', () => {
      expect(() =>
        new BaseValidator(undefined).optional().between(10, 1)
      ).toThrow(TypeError);
    });

    test('accepts min equal to max', () => {
      expect(new BaseValidator(5).between(5, 5).validate().isValid).toBe(true);
      expect(new BaseValidator(6).between(5, 5).validate().errors).toEqual([
        'Must be between 5 and 5'
      ]);
    });

    test('accepts infinite bounds', () => {
      expect(
        new BaseValidator(1e9).between(0, Infinity).validate().isValid
      ).toBe(true);
      expect(
        new BaseValidator(-1).between(0, Infinity).validate().isValid
      ).toBe(false);
      expect(
        new BaseValidator(-1e9).between(-Infinity, 0).validate().isValid
      ).toBe(true);
    });

    test('accepts negative and fractional bounds', () => {
      expect(new BaseValidator(-1.5).between(-2, -1).validate().isValid).toBe(
        true
      );
      expect(new BaseValidator(0.25).between(0, 0.5).validate().isValid).toBe(
        true
      );
    });

    test('still reports out-of-range values as validation errors', () => {
      const result = new BaseValidator(100).between(1, 10).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual(['Must be between 1 and 10']);
    });
  });

  describe.each(['min', 'max'])('%s()', (method) => {
    test.each([
      ['NaN', NaN, 'NaN'],
      ['a numeric string', '3', "'3'"],
      ['undefined', undefined, 'undefined'],
      ['null', null, 'null']
    ])('throws a TypeError when the length is %s', (_label, bound, shown) => {
      expect(() => new BaseValidator('abc')[method](bound)).toThrow(TypeError);
      expect(() => new BaseValidator('abc')[method](bound)).toThrow(
        method + '(): length must be a number, got ' + shown
      );
    });

    test('reports the setup error for the field inside a schema', () => {
      const result = safeParse(
        { name: (v) => new BaseValidator(v)[method]('3') },
        { name: 'abc' }
      );
      expect(result.error.fieldErrors.name).toEqual([
        'Validation setup error - ' +
          method +
          "(): length must be a number, got '3'"
      ]);
    });

    test('accepts 0, negative numbers and Infinity', () => {
      expect(new BaseValidator('')[method](0).validate().isValid).toBe(true);
      // min()/max() also bound numbers, so a negative bound is meaningful.
      expect(new BaseValidator(-3)[method](-3).validate().isValid).toBe(true);
      expect(() => new BaseValidator('abc')[method](Infinity)).not.toThrow();
    });
  });
});

// Every comparison with NaN is false, so a plain < or > check lets it through
// (issue #170).
describe('min() / max() with a NaN value (#170)', () => {
  describe.each([
    ['min', 18, 'Minimum length is 18'],
    ['max', 120, 'Maximum length is 120']
  ])('%s()', (method, bound, message) => {
    test('rejects NaN with the default message', () => {
      const result = new BaseValidator(NaN)[method](bound).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([message]);
    });

    test('rejects NaN with a custom message', () => {
      const validator = new BaseValidator(NaN);
      const result = validator[method](bound, 'Enter a valid age').validate();
      expect(result.errors).toEqual(['Enter a valid age']);
    });

    test('rejects NaN when the field is optional', () => {
      const validator = new BaseValidator(NaN).optional();
      const result = validator[method](bound).validate();
      expect(result.errors).toEqual([message]);
    });

    test('accepts a value equal to the bound', () => {
      expect(new BaseValidator(bound)[method](bound).validate().isValid).toBe(
        true
      );
    });
  });

  test('reports both rules when they are chained', () => {
    const result = new BaseValidator(NaN)
      .required()
      .min(18)
      .max(120)
      .validate();
    expect(result.errors).toEqual([
      'Minimum length is 18',
      'Maximum length is 120'
    ]);
  });

  test('safeParse() fails when transform(Number) gives NaN', () => {
    const result = safeParse(
      (v) => new BaseValidator(v).transform(Number).min(18),
      'abc'
    );
    expect(result.success).toBe(false);
    expect(result.error.formErrors).toEqual(['Minimum length is 18']);
  });

  test.each([
    ['min', 0, 0, true],
    ['min', 0, 1, false],
    ['min', Infinity, 18, true],
    ['min', -Infinity, 18, false],
    ['min', 5, -Infinity, true],
    ['min', 5, Infinity, false],
    ['max', 0, 0, true],
    ['max', 1, 0, false],
    ['max', -Infinity, 120, true],
    ['max', Infinity, 120, false],
    ['max', 5, Infinity, true],
    ['max', 5, -Infinity, false]
  ])('%s() still compares %p with %p', (method, value, bound, isValid) => {
    expect(new BaseValidator(value)[method](bound).validate().isValid).toBe(
      isValid
    );
  });
});
