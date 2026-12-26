# Default error messages

Every error message snap-validate produces by default. Use it to find where a message comes from, or as the list of strings to translate.

A name in `{braces}` stands for a value filled in at run time. `{error}` is the text of the error that was thrown. The messages in the tables are checked against the code by [`tests/messages-doc.test.js`](../tests/messages-doc.test.js).

## Matching messages

To look messages up in this list, read them from `safeParse()`. `validate()` and `validateAsync()` put the field name in front of the message; `safeParse()` and `safeParseAsync()` don't:

```javascript
const schema = { age: (value) => new BaseValidator(value).required() };

validate(schema, {}).getErrors().age;
// ['age: This field is required']

safeParse(schema, {}).error.fieldErrors.age;
// ['This field is required']
```

- The prefix is left out when the message already contains the field name as a whole word, ignoring case. A field called `email` gives `Email is required`, not `email: Email is required`.
- Errors inside `object()` and `objectAsync()` keep their inner prefix, even with `safeParse()`: `Object validation failed - age: age: This field is required`.
- Errors from a validator passed to `when()`, or from a result object returned by a `custom()` or `customAsync()` function, never get a prefix.

## Preset validators

These messages are fixed: presets don't take a custom message. "Missing" means `null`, `undefined`, an empty string, only spaces, or an empty array. "Too long" means more than 10,000 characters. Some presets clean the value before counting: `email` trims it, `phone` removes separators such as spaces and hyphens, `creditCard` removes spaces and hyphens, and `cardExpiry` removes spaces.

### `email`

| Condition | Message |
|---|---|
| Missing | `Email is required` |
| Not an email address | `Invalid email format` |
| Too long | `Input too long for pattern validation` |

### `phone`

| Condition | Message |
|---|---|
| Missing | `Phone number is required` |
| Doesn't match the chosen format | `Invalid phone number format` |
| Unknown `format` argument | `Unsupported phone format: {format}` |
| Too long | `Custom validation error: Input too long for pattern validation` |

### `creditCard`

| Condition | Message |
|---|---|
| Missing | `Credit card number is required` |
| Not 13 to 19 digits | `Credit card must be 13-19 digits` |
| Known card brand, but the wrong length for it | `Invalid card number length` |
| Starts with 0 or fails the Luhn check | `Invalid credit card number` |
| Too long | `Custom validation error: Input too long for pattern validation` |

### `cardExpiry`

| Condition | Message |
|---|---|
| Missing | `Expiry date is required` |
| Not MM/YY, MM/YYYY or MMYY, month not 01 to 12, more than 20 years ahead, or an invalid `now` option | `Invalid expiry date` |
| In the past | `Card has expired` |
| Too long | `Custom validation error: Input too long for pattern validation` |

### `cvv`

| Condition | Message |
|---|---|
| Missing | `CVV is required` |
| Not 3 digits (4 for Amex, 3 or 4 when no `brand` is given) | `Invalid CVV` |
| Unknown `brand` option | `Unsupported card brand: {brand}` |
| Too long | `Custom validation error: Input too long for pattern validation` |

### `url`

| Condition | Message |
|---|---|
| Missing | `URL is required` |
| Not a URL, or its host or port is invalid | `Invalid URL format` |
| Too long | `Input too long for pattern validation` |

### `password`

| Condition | Message |
|---|---|
| Missing | `Password is required` |
| Not a string or finite number (an array, object or boolean) | `Invalid password` |
| Shorter than `minLength` (8 by default) | `Password must be at least {minLength} characters` |
| Longer than `maxLength` (only when set) | `Password must be at most {maxLength} characters` |
| No uppercase letter (unless `requireUppercase` is `false`) | `Password must contain at least one uppercase letter` |
| No lowercase letter (unless `requireLowercase` is `false`) | `Password must contain at least one lowercase letter` |
| No number (unless `requireNumbers` is `false`) | `Password must contain at least one number` |
| No special character (only with `requireSpecialChars`) | `Password must contain at least one special character` |
| An object or a boolean | `Value must be a string, array, or number` |
| Too long | `Input too long for pattern validation` |

### `alphanumeric`

| Condition | Message |
|---|---|
| Missing | `Value is required` |
| Contains anything but letters and numbers | `Only letters and numbers are allowed` |
| Too long | `Input too long for pattern validation` |

### `numeric`

| Condition | Message |
|---|---|
| Missing | `Number is required` |
| Contains anything but digits | `Only numbers are allowed` |
| Too long | `Input too long for pattern validation` |

### `zipCode`

| Condition | Message |
|---|---|
| Missing | `Zip code is required` |
| Doesn't match the country's format | `Invalid zip code format` |
| Unknown `country` argument | `Unsupported country code: {country}` |
| Too long | `Custom validation error: Input too long for pattern validation` |

### `uuid`

| Condition | Message |
|---|---|
| Missing | `UUID is required` |
| Not a UUID | `Invalid UUID format` |
| Too long | `Input too long for pattern validation` |

## `BaseValidator` rules

The last column says whether your own message, passed to the rule, replaces the default one. "First part" means it replaces only the text before the colon.

| Rule | Condition | Message | Custom message |
|---|---|---|---|
| `required()` | Missing | `This field is required` | Yes |
| `transform()` | The function throws | `Transform function failed: {error}` | First part |
| `equals()` | Not equal | `Must equal {value}` | Yes |
| `oneOf()` | Not in the list | `Must be one of: {values}` | Yes |
| `between()` | Outside the range, or not a number | `Must be between {min} and {max}` | Yes |
| `min()` | Too short, or a number that is too small or `NaN` | `Minimum length is {length}` | Yes |
| `max()` | Too long, or a number that is too large or `NaN` | `Maximum length is {length}` | Yes |
| `min()`, `max()` | An object or a boolean | `Value must be a string, array, or number` | No |
| `array()` | Not an array | `Must be an array` | Yes |
| `arrayOf()`, `arrayOfAsync()` | Not an array | `Value must be an array` | No |
| `arrayOf()`, `arrayOfAsync()` | An item is invalid | `Invalid array items: [{index}]: {errors}` | First part |
| `arrayOf()`, `arrayOfAsync()` | An item's validator throws | `Invalid array items: [{index}]: Validation error - {error}` | First part |
| `object()`, `objectAsync()` | Not an object | `Invalid object structure` | Yes |
| `object()`, `objectAsync()` | A field is invalid | `Object validation failed - {field}: {errors}` | No |
| `object()`, `objectAsync()` | The nested schema isn't an object | `Object validation error: {error}` | No |
| `pattern()`, `patternAsync()` | No match, or an array, object or boolean | `Invalid format` | Yes |
| `pattern()`, `patternAsync()` | More than 10,000 characters | `Input too long for pattern validation` | No |
| `pattern()`, `patternAsync()` | The regex test throws | `Pattern validation failed` | No |
| `when()` | The condition or the validator function throws | `Validation error: {error}` | No |
| `custom()` | Returns `false` | `Custom validation failed` | Yes |
| `custom()` | Throws | `Custom validation error: {error}` | No |
| `customAsync()` | Resolves to `false` | `Async validation failed` | Yes |
| `customAsync()` | Throws or rejects | `Async validation error: {error}` | No |

- `min()` and `max()` say "length" for numbers too.
- When several array items or object fields are invalid, they are joined with `; `. Several errors for one item or field are joined with `, `.
- A string returned by a `custom()` or `customAsync()` function is used as the message.

## Schema errors

| Returned by | Condition | Message |
|---|---|---|
| `validate()`, `validateAsync()` | A field's validator function throws, or the field isn't a validator | `{field}: Validation setup error - {error}` |
| `safeParse()`, `safeParseAsync()`, `toStandardSchema()` | A field's validator function throws, or the field isn't a validator | `Validation setup error - {error}` |
| `safeParse()`, `safeParseAsync()`, `toStandardSchema()` | A validator function passed instead of a schema throws, or doesn't return a validator | `Validator setup error: {error}` |
| `safeParse()`, `safeParseAsync()`, `toStandardSchema()` | The data for a schema isn't an object | `Expected an object` |

## Thrown errors

These point to a mistake in the calling code, so they are thrown (or reject the promise) instead of being returned. The errors for bad `between()`, `min()`, `max()` and `password()` arguments are `TypeError`s. Inside a schema, an error thrown while a field's validator is being built is returned as a `Validation setup error` instead.

| Thrown by | Condition | Message |
|---|---|---|
| `pattern()`, `patternAsync()` | The regex could be slow enough to block the process | `Potentially unsafe regex pattern detected. Please use a simple pattern.` |
| `between()` | `min` isn't a number | `between(): min must be a number, got {value}` |
| `between()` | `max` isn't a number | `between(): max must be a number, got {value}` |
| `between()` | `min` is greater than `max` | `between(): min ({min}) is greater than max ({max})` |
| `min()`, `password` | The length (`minLength` for `password`) isn't a number | `min(): length must be a number, got {value}` |
| `max()` | The length isn't a number | `max(): length must be a number, got {value}` |
| `password` | `maxLength` isn't a number | `password(): maxLength must be a number, got {value}` |
| `password` | `maxLength` is smaller than `minLength` | `password(): maxLength ({maxLength}) is smaller than minLength ({minLength})` |
| `validate()`, `validateAsync()` | The schema isn't an object | `Schema must be a valid object` |
| `validate()`, `validateAsync()` | The data isn't an object | `Data must be a valid object` |
| `safeParse()` | The schema has async rules | `safeParse: this schema has async rules; use safeParseAsync instead` |
| `safeParse()`, `safeParseAsync()`, `toStandardSchema()` | Neither a validator function nor a schema object | `toStandardSchema expects a validator factory function or a schema object` |
| `safeRegexTest()` | More than 10,000 characters | `Input too long for regex validation` |
| `safeRegexTest()` | The regex is unsafe | `Unsafe regex pattern detected` |
| `safeRegexTestSync()` | More than `maxLength` characters (10,000 by default) | `Input too long for pattern validation` |
