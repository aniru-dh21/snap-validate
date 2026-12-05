const { BaseValidator } = require('../src/core/BaseValidator');

// Error-path coverage for BaseValidator (issue #44). Containers take a factory
// `(value) => validator`, so each item/field is validated against its own value.
// Every assertion checks the message as well as isValid, because the point of
// these branches is to tell the caller why a value was rejected.

describe('equals / oneOf / between on an optional value', () => {
  test('equals skips an empty optional value', () => {
    expect(
      new BaseValidator('').equals('x').optional().validate().isValid
    ).toBe(true);
    expect(
      new BaseValidator(null).equals('x').optional().validate().isValid
    ).toBe(true);
  });

  test('equals rejects a wrong non-empty value with the default message', () => {
    const result = new BaseValidator('y').equals('x').optional().validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Must equal x']);
  });

  test('equals accepts the expected value', () => {
    expect(new BaseValidator('x').equals('x').validate().isValid).toBe(true);
  });

  test('oneOf skips an empty optional value', () => {
    expect(
      new BaseValidator('').oneOf(['a', 'b']).optional().validate().isValid
    ).toBe(true);
    expect(
      new BaseValidator(null).oneOf(['a', 'b']).optional().validate().isValid
    ).toBe(true);
  });

  test('oneOf rejects a value outside the list with the default message', () => {
    const result = new BaseValidator('c')
      .oneOf(['a', 'b'])
      .optional()
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Must be one of: a, b']);
  });

  test('between skips an empty optional value', () => {
    expect(
      new BaseValidator('').between(1, 5).optional().validate().isValid
    ).toBe(true);
    expect(
      new BaseValidator(null).between(1, 5).optional().validate().isValid
    ).toBe(true);
  });
});

describe('between coercion of non-numeric values', () => {
  // `Number()` maps null, false, [] and their friends to 0, so a range that
  // includes 0 would accept them without an explicit guard. The maintainer
  // flagged this when reviewing the `parseFloat` -> `Number` change (#61), and
  // it is exactly the kind of hole a coverage PR should pin.
  test('non-numeric values are rejected by a range that includes zero', () => {
    for (const value of [null, undefined, false, true, [], [5], '', '   ']) {
      const result = new BaseValidator(value).between(0, 99).validate();
      expect({ value: String(value), valid: result.isValid }).toEqual({
        value: String(value),
        valid: false
      });
      expect(result.errors).toEqual(['Must be between 0 and 99']);
    }
  });

  test('real numbers and numeric strings still pass', () => {
    for (const value of [0, 99, '0', '99', ' 42 ']) {
      expect({
        value,
        valid: new BaseValidator(value).between(0, 99).validate().isValid
      }).toEqual({ value, valid: true });
    }
  });
});

describe('transform error path', () => {
  test('a throwing transform is reported with its message', () => {
    const result = new BaseValidator(1)
      .transform(() => {
        throw new Error('bad input');
      })
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Transform function failed: bad input']);
  });

  test('a custom transform message is used', () => {
    const result = new BaseValidator(1)
      .transform(() => {
        throw new Error('nope');
      }, 'Could not normalise')
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Could not normalise: nope']);
  });
});

describe('arrayOf error paths', () => {
  test('rejects a non-array value', () => {
    const result = new BaseValidator('nope')
      .arrayOf((v) => new BaseValidator(v).required())
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Value must be an array']);
  });

  test('reports per-index failures', () => {
    const result = new BaseValidator([1, 'x'])
      .arrayOf((v) => new BaseValidator(v).required().min(2, 'too short'))
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('[1]: too short');
  });

  test('reports a factory that throws instead of crashing', () => {
    const result = new BaseValidator([1])
      .arrayOf(() => {
        throw new Error('kaboom');
      })
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('Validation error - kaboom');
  });
});

describe('arrayOfAsync error paths', () => {
  test('rejects a non-array value', async () => {
    const result = await new BaseValidator('not-an-array')
      .arrayOfAsync((v) => new BaseValidator(v).required())
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Value must be an array']);
  });

  test('skips an optional null value', async () => {
    for (const value of [null, undefined]) {
      const result = await new BaseValidator(value)
        .arrayOfAsync((v) => new BaseValidator(v).required())
        .optional()
        .validateAsync();
      expect({ value, valid: result.isValid }).toEqual({ value, valid: true });
    }
  });

  test('an empty string is NOT skipped by the async container', async () => {
    // Containers call `_shouldSkipOptional(false)`: only null/undefined are
    // treated as "absent", so '' still has to be an array.
    const result = await new BaseValidator('')
      .arrayOfAsync((v) => new BaseValidator(v).required())
      .optional()
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Value must be an array']);
  });

  test('reports per-index failures', async () => {
    const result = await new BaseValidator([1, 'x'])
      .arrayOfAsync((v) => new BaseValidator(v).required().min(2, 'too short'))
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('[1]: too short');
  });

  test('reports a factory that throws instead of crashing', async () => {
    const result = await new BaseValidator([1])
      .arrayOfAsync(() => {
        throw new Error('async kaboom');
      })
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('async kaboom');
  });
});

describe('object error paths', () => {
  const schema = { name: (v) => new BaseValidator(v).required() };

  test('rejects a value that is not a plain object', () => {
    for (const value of ['str', 42, null, []]) {
      const result = new BaseValidator(value).object(schema).validate();
      expect({ value, valid: result.isValid }).toEqual({ value, valid: false });
    }
  });

  test('reports field errors with the field name', () => {
    const result = new BaseValidator({ name: '' }).object(schema).validate();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('Object validation failed');
    expect(result.errors.join(' ')).toContain('name');
  });

  test('objectAsync rejects a value that is not a plain object', async () => {
    for (const value of ['str', 42, null, []]) {
      const result = await new BaseValidator(value)
        .objectAsync(schema)
        .validateAsync();
      expect({ value, valid: result.isValid }).toEqual({ value, valid: false });
    }
  });

  test('objectAsync skips an optional null value', async () => {
    for (const value of [null, undefined]) {
      const result = await new BaseValidator(value)
        .objectAsync(schema)
        .optional()
        .validateAsync();
      expect({ value, valid: result.isValid }).toEqual({ value, valid: true });
    }
  });

  test('objectAsync is not skipped by an empty string', async () => {
    const result = await new BaseValidator('')
      .objectAsync(schema)
      .optional()
      .validateAsync();
    expect(result.isValid).toBe(false);
  });

  test('objectAsync reports field errors', async () => {
    const result = await new BaseValidator({ name: '' })
      .objectAsync(schema)
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('name');
  });
});

describe('pattern / patternAsync error paths', () => {
  test('patternAsync rejects an input longer than the limit', async () => {
    const result = await new BaseValidator('a'.repeat(10001))
      .patternAsync(/^a+$/, 'Must be only a')
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Input too long for pattern validation']);
  });

  test('patternAsync reports a non-matching value', async () => {
    const result = await new BaseValidator('xyz')
      .patternAsync(/^a+$/, 'Must be only a')
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Must be only a']);
  });

  test('patternAsync falls back to a generic message when the regex throws', async () => {
    const result = await new BaseValidator('abc')
      .patternAsync({
        toString: () => '/x/',
        test: () => {
          throw new Error('boom');
        }
      })
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['Pattern validation failed']);
  });
});

describe('custom rule error paths', () => {
  test('a sync rule that throws is reported, not propagated', () => {
    const result = new BaseValidator('x')
      .custom(() => {
        throw new Error('sync rule boom');
      })
      .validate();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('sync rule boom');
  });

  test('a string returned by an async rule becomes the error', async () => {
    const result = await new BaseValidator('x')
      .customAsync(async () => 'custom async message')
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(['custom async message']);
  });

  test('an async rule that throws is reported, not propagated', async () => {
    const result = await new BaseValidator('x')
      .customAsync(async () => {
        throw new Error('async rule boom');
      })
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('async rule boom');
  });

  test('validators with async rules expose asyncRules for consumers', () => {
    expect(
      new BaseValidator('x').customAsync(async () => true).asyncRules.length
    ).toBe(1);
    expect(new BaseValidator('x').custom(() => true).asyncRules.length).toBe(0);
  });
});

describe('container catch blocks', () => {
  test('object() reports a schema that makes validate() throw', () => {
    // A schema value that is neither a function nor a validator: validate()
    // throws while building the field validator, which object() must report.
    const result = new BaseValidator({ name: 1 })
      .object({ name: 'not-a-validator' })
      .validate();
    expect(result.isValid).toBe(false);
    // validate() catches the bad schema itself and reports it per field.
    expect(result.errors.join(' ')).toContain('Validation setup error');
  });

  test('objectAsync() reports a schema that makes validateAsync() throw', async () => {
    const result = await new BaseValidator({ name: 1 })
      .objectAsync({ name: 'not-a-validator' })
      .validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('Validation setup error');
  });
});

describe('validateAsync catch block', () => {
  test('an async rule that rejects outside the rule wrapper is still reported', async () => {
    // A rule whose returned thenable rejects after the wrapper already settled.
    const v = new BaseValidator('x');
    v.asyncRules.push(() => Promise.reject(new Error('late rejection')));
    const result = await v.validateAsync();
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain(
      'Async validation error: late rejection'
    );
  });
});

describe('~standard bridge', () => {
  test('validate() delegates to validateAsync when async rules exist', async () => {
    const v = new BaseValidator('x').customAsync(async () => true);
    const result = await v['~standard'].validate('y');
    expect(result.issues ?? []).toEqual([]);
  });

  test('validate() runs the sync path when there are no async rules', () => {
    const v = new BaseValidator('x').custom(() => true);
    const result = v['~standard'].validate('y');
    expect(result.issues ?? []).toEqual([]);
  });
});
