const { BaseValidator } = require('../src/index');

describe('BaseValidator coverage — issue #44', () => {
  describe('transform() throwing', () => {
    test('returns the transform error message when transform() throws', () => {
      const result = new BaseValidator('hello')
        .transform(() => {
          throw new Error('bad transform');
        })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain(
        'Transform function failed: bad transform'
      );
    });

    test('uses a custom transform error message', () => {
      const result = new BaseValidator('hello')
        .transform(() => {
          throw new Error('bad transform');
        }, 'Could not transform')
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Could not transform: bad transform');
    });
  });

  describe('min() / max() with a non-string, non-array, non-number value', () => {
    test('min() rejects a boolean value', () => {
      const result = new BaseValidator(true).min(3).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        'Value must be a string, array, or number'
      );
    });

    test('max() rejects an object value', () => {
      const result = new BaseValidator({}).max(3).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        'Value must be a string, array, or number'
      );
    });
  });

  describe('pattern() / patternAsync() error paths', () => {
    test('pattern() reports input too long for a >10000 char string', () => {
      const result = new BaseValidator('a'.repeat(10001))
        .pattern(/^[a-z]+$/)
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Input too long for pattern validation');
    });

    test('pattern() reports pattern failure when the regex test throws', () => {
      const throwingRegex = {
        toString: () => '/^[a-z]+$/',
        test: () => {
          throw new Error('regex exploded');
        }
      };
      const result = new BaseValidator('abc').pattern(throwingRegex).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Pattern validation failed');
    });

    test('patternAsync() reports input too long for a >10000 char string', async () => {
      const result = await new BaseValidator('a'.repeat(10001))
        .patternAsync(/^[a-z]+$/)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Input too long for pattern validation');
    });

    test('patternAsync() reports an invalid format for a non-matching value', async () => {
      const result = await new BaseValidator('ABC')
        .patternAsync(/^[a-z]+$/)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid format');
    });

    test('patternAsync() reports pattern failure when the regex test throws', async () => {
      const throwingRegex = {
        toString: () => '/^[a-z]+$/',
        test: () => {
          throw new Error('regex exploded');
        }
      };
      const result = await new BaseValidator('abc')
        .patternAsync(throwingRegex)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Pattern validation failed');
    });
  });

  describe('arrayOf() / arrayOfAsync() error paths', () => {
    test('arrayOf() reports a per-item validation error', () => {
      const result = new BaseValidator([1])
        .arrayOf(() => {
          throw new Error('item boom');
        })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Invalid array items');
      expect(result.errors[0]).toContain('[0]: Validation error - item boom');
    });

    test('arrayOfAsync() rejects a non-array value', async () => {
      const result = await new BaseValidator('not-an-array')
        .arrayOfAsync((item) => new BaseValidator(item).required())
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Value must be an array');
    });

    test('arrayOfAsync() reports a per-item validation error', async () => {
      const result = await new BaseValidator([1])
        .arrayOfAsync(() => {
          throw new Error('item boom');
        })
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Invalid array items');
      expect(result.errors[0]).toContain('[0]: Validation error - item boom');
    });

    test('arrayOfAsync() reports invalid items', async () => {
      const result = await new BaseValidator([''])
        .arrayOfAsync((item) => new BaseValidator(item).required())
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Invalid array items');
    });
  });

  describe('object() / objectAsync() error paths', () => {
    test('object() reports a failing nested field', () => {
      const result = new BaseValidator({ name: '' })
        .object({ name: (v) => new BaseValidator(v).required() })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Object validation failed');
    });

    test('object() reports a validation error for an invalid schema', () => {
      const result = new BaseValidator({ a: 1 }).object(null).validate();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain(
        'Object validation error: Schema must be a valid object'
      );
    });

    test('objectAsync() reports a failing nested field', async () => {
      const result = await new BaseValidator({ name: '' })
        .objectAsync({ name: (v) => new BaseValidator(v).required() })
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Object validation failed');
    });

    test('objectAsync() reports a validation error for an invalid schema', async () => {
      const result = await new BaseValidator({ a: 1 })
        .objectAsync(null)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain(
        'Object validation error: Schema must be a valid object'
      );
    });
  });

  describe('custom() / customAsync() throwing', () => {
    test('custom() reports the error when the validator throws', () => {
      const result = new BaseValidator('x')
        .custom(() => {
          throw new Error('custom boom');
        })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Custom validation error: custom boom');
    });

    test('customAsync() reports the error when the validator throws', async () => {
      const result = await new BaseValidator('x')
        .customAsync(async () => {
          throw new Error('async custom boom');
        })
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        'Async validation error: async custom boom'
      );
    });
  });

  describe('validate() / validateAsync() catch blocks', () => {
    test('validate() catches a rule that throws unexpectedly', () => {
      const result = new BaseValidator('x')
        .when(true, () => {
          throw new Error('when boom');
        })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Validation error: when boom');
    });

    test('validateAsync() catches an async rule that throws unexpectedly', async () => {
      const v = new BaseValidator('x');
      // Simulate an async rule failing unexpectedly, to cover
      // validateAsync()'s catch block.
      v.asyncRules.push(async () => {
        throw new Error('async rule boom');
      });
      const result = await v.validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        'Async validation error: async rule boom'
      );
    });
  });

  describe('~standard validate() — invalid results', () => {
    test('sync ~standard returns issues for an invalid value', () => {
      const v = new BaseValidator(null).required();
      const out = v['~standard'].validate('');
      expect(out.issues).toHaveLength(1);
      expect(out.issues[0].message).toContain('This field is required');
    });

    test('sync ~standard returns the value for a valid value', () => {
      const v = new BaseValidator(null).required();
      expect(v['~standard'].validate('hello')).toEqual({ value: 'hello' });
    });

    test('async ~standard returns issues for an invalid value', async () => {
      const v = new BaseValidator('a'.repeat(10001)).patternAsync(/^[a-z]+$/);
      const out = await v['~standard'].validate('a'.repeat(10001));
      expect(out.issues).toHaveLength(1);
      expect(out.issues[0].message).toContain(
        'Input too long for pattern validation'
      );
    });

    test('async ~standard returns the value for a valid value', async () => {
      const v = new BaseValidator('abc').patternAsync(/^[a-z]+$/);
      const out = await v['~standard'].validate('abc');
      expect(out).toEqual({ value: 'abc' });
    });
  });
});

describe('required() treats blank values as missing – issue #101', () => {
  test.each(['', '   ', '\t\n'])(`rejects the blank string %j`, (value) => {
    const result = new BaseValidator(value).required().validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('This field is required');
  });

  test(`rejects an empty array`, () => {
    const result = new BaseValidator([]).required().validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('This field is required');
  });

  test.each([0, false, ` a `])(`accepts the real value %j`, (value) => {
    const result = new BaseValidator(value).required().validate();
    expect(result.isValid).toBe(true);
  });
});
