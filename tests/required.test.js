const { BaseValidator } = require('../src/index');

describe('required() treats blank input as missing', () => {
  test.each(['', '   ', '\t\n', '\u00a0'])('rejects %p', (value) => {
    const result = new BaseValidator(value).required().validate();
    expect(result.isValid).toBe(false);
    expect(result.errors[0]).toContain('This field is required');
  });

  test('rejects an empty array', () => {
    const result = new BaseValidator([]).required().validate();
    expect(result.isValid).toBe(false);
    expect(result.errors[0]).toContain('This field is required');
  });

  test('rejects null and undefined', () => {
    expect(new BaseValidator(null).required().validate().isValid).toBe(false);
    expect(new BaseValidator(undefined).required().validate().isValid).toBe(
      false
    );
  });

  test.each([0, false, ' a ', 'a', 1, ['a']])('still accepts %p', (value) => {
    expect(new BaseValidator(value).required().validate().isValid).toBe(true);
  });

  test('keeps a custom message for blank input', () => {
    const result = new BaseValidator('   ')
      .required('Say something')
      .validate();
    expect(result.errors[0]).toContain('Say something');
  });

  test.each(['', '   ', '\t\n', '\u00a0', []])(
    'an optional field with %p is skipped, like an empty string',
    (value) => {
      const result = new BaseValidator(value).optional().required().validate();
      expect(result.isValid).toBe(true);
    }
  );

  test('a filled optional field still has to be a real answer', () => {
    expect(
      new BaseValidator(' a ').optional().required().validate().isValid
    ).toBe(true);
    expect(new BaseValidator(0).optional().required().validate().isValid).toBe(
      true
    );
  });
});
