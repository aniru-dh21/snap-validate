const { BaseValidator } = require('../src/index');

describe('BaseValidator edge cases and error paths', () => {
  describe('optional skipping on comparison validators', () => {
    test('equals() skips when optional and empty', () => {
      const result = new BaseValidator('')
        .optional()
        .equals('admin')
        .validate();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('oneOf() skips when optional and empty', () => {
      const result = new BaseValidator(null)
        .optional()
        .oneOf(['a', 'b'])
        .validate();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('between() skips when optional and empty', () => {
      const result = new BaseValidator(undefined)
        .optional()
        .between(1, 10)
        .validate();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });
  });

  describe('arrayOf() error paths', () => {
    test('rejects non-array value with descriptive error', () => {
      const result = new BaseValidator('not-an-array')
        .arrayOf((v) => new BaseValidator(v).required())
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual(['Value must be an array']);
    });

    test('catches error thrown by item validator', () => {
      const result = new BaseValidator(['ok', 'boom'])
        .arrayOf((v) => {
          if (v === 'boom') {
            throw new Error('item exploded');
          }
          return new BaseValidator(v).required();
        })
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Invalid array items: [1]: Validation error - item exploded'
      ]);
    });
  });

  describe('arrayOfAsync() paths', () => {
    test('skips when optional and empty', async () => {
      const result = await new BaseValidator(null)
        .optional()
        .arrayOfAsync(async (v) => new BaseValidator(v).required())
        .validateAsync();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('rejects non-array value with descriptive error', async () => {
      const result = await new BaseValidator(123)
        .arrayOfAsync((v) => new BaseValidator(v).required())
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual(['Value must be an array']);
    });

    test('reports failing items from async item validators', async () => {
      const result = await new BaseValidator(['good', 'bad'])
        .arrayOfAsync(
          (v) =>
            new BaseValidator(v).customAsync(
              async (val) => val !== 'bad',
              'Item is bad'
            ),
          'Bad list'
        )
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual(['Bad list: [1]: Item is bad']);
    });

    test('catches error thrown by item validator in arrayOfAsync', async () => {
      const result = await new BaseValidator(['ok', 'fail'])
        .arrayOfAsync((v) => {
          if (v === 'fail') {
            throw new Error('async item boom');
          }
          return new BaseValidator(v).required();
        })
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Invalid array items: [1]: Validation error - async item boom'
      ]);
    });
  });

  describe('object() and objectAsync() error paths', () => {
    test('object() catches unexpected errors during schema validation', () => {
      const badSchema = {
        get name() {
          throw new Error('broken schema getter');
        }
      };
      const result = new BaseValidator({ name: 'Alice' })
        .object(badSchema)
        .validate();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Object validation error: broken schema getter'
      ]);
    });

    test('objectAsync() skips when optional and empty', async () => {
      const result = await new BaseValidator(null)
        .optional()
        .objectAsync({ name: (v) => new BaseValidator(v).required() })
        .validateAsync();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('objectAsync() rejects non-object, null, and array values', async () => {
      const schema = { name: (v) => new BaseValidator(v).required() };

      const strResult = await new BaseValidator('str')
        .objectAsync(schema, 'Must be object')
        .validateAsync();
      expect(strResult.isValid).toBe(false);
      expect(strResult.errors).toEqual(['Must be object']);

      const nullResult = await new BaseValidator(null)
        .objectAsync(schema)
        .validateAsync();
      expect(nullResult.isValid).toBe(false);
      expect(nullResult.errors).toEqual(['Invalid object structure']);

      const arrResult = await new BaseValidator([1, 2])
        .objectAsync(schema)
        .validateAsync();
      expect(arrResult.isValid).toBe(false);
      expect(arrResult.errors).toEqual(['Invalid object structure']);
    });

    test('objectAsync() formats nested field errors', async () => {
      const schema = {
        username: (v) =>
          new BaseValidator(v).customAsync(
            async (val) => val !== 'taken',
            'Username taken'
          )
      };
      const result = await new BaseValidator({ username: 'taken' })
        .objectAsync(schema)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Object validation failed - username: Username taken'
      ]);
    });

    test('objectAsync() catches unexpected errors during schema validation', async () => {
      const badSchema = {
        get name() {
          throw new Error('async broken schema');
        }
      };
      const result = await new BaseValidator({ name: 'Alice' })
        .objectAsync(badSchema)
        .validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Object validation error: async broken schema'
      ]);
    });
  });

  describe('customAsync(), validateAsync(), and ~standard async paths', () => {
    test('customAsync() treats non-boolean/string/result return as valid', async () => {
      const result = await new BaseValidator('hello')
        .customAsync(async () => undefined)
        .validateAsync();
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('validateAsync() catches thrown errors from asyncRules', async () => {
      const validator = new BaseValidator('test');
      validator.asyncRules.push(async () => {
        throw new Error('raw async rule failure');
      });

      const result = await validator.validateAsync();
      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual([
        'Async validation error: raw async rule failure'
      ]);
    });

    test('~standard.validate() handles asyncRules for valid and invalid inputs', async () => {
      const validator = new BaseValidator('').customAsync(
        async (val) => val === 'ok',
        'Must be ok'
      );

      const validRes = await validator['~standard'].validate('ok');
      expect(validRes).toEqual({ value: 'ok' });

      const invalidRes = await validator['~standard'].validate('nope');
      expect(invalidRes).toEqual({ issues: [{ message: 'Must be ok' }] });
    });
  });
});
