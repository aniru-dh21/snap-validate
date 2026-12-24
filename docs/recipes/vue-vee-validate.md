# Vue + VeeValidate

Validate a VeeValidate form with snap-validate's presets. VeeValidate 4 accepts a "typed schema" object, so this recipe wraps the plain schema in a small resolver built on `safeParseAsync`. No extra package needed.

> **Warning:** VeeValidate 4 (the current release, 4.15.1) doesn't accept [Standard Schema](https://standardschema.dev), and it fails silently. Passing `toStandardSchema(...)` as `validationSchema` gives no error, but invalid forms submit as if they were valid. Use the resolver below with the plain schema object instead. (VeeValidate 5 accepts Standard Schema directly — see [VeeValidate 5](#vee-validate-5) below.)

_Tested with vee-validate 4.15.1, vue 3.5.48 and snap-validate 0.5.3._

## Install

```bash
npm install snap-validate vee-validate
```

## Sign-up form

```vue
<script setup>
import { useForm } from 'vee-validate';
import { validators, safeParseAsync } from 'snap-validate';

// VeeValidate 4 wants a "typed schema": an object whose parse() returns
// the cleaned value, or errors grouped by field path.
const toTypedSchema = (schema) => ({
  __type: 'VVTypedSchema',
  async parse(values) {
    const result = await safeParseAsync(schema, values);
    if (result.success) return { value: result.data, errors: [] };
    return {
      errors: Object.entries(result.error.fieldErrors).map(
        ([path, errors]) => ({ path, errors })
      )
    };
  }
});

const { defineField, errors, handleSubmit } = useForm({
  validationSchema: toTypedSchema({
    email: validators.email,
    phone: (value) => validators.phone(value, 'international'),
    password: validators.password
  }),
  initialValues: { email: '', phone: '', password: '' }
});

const [email, emailAttrs] = defineField('email');
const [phone, phoneAttrs] = defineField('phone');
const [password, passwordAttrs] = defineField('password');

const onSubmit = handleSubmit((values) => {
  // values.email is already trimmed and lowercased
  console.log(values);
});
</script>

<template>
  <form @submit="onSubmit" novalidate>
    <label for="email">Email</label>
    <input id="email" type="email" v-model="email" v-bind="emailAttrs" />
    <p v-if="errors.email" role="alert">{{ errors.email }}</p>

    <label for="phone">Phone</label>
    <input id="phone" type="tel" v-model="phone" v-bind="phoneAttrs" />
    <p v-if="errors.phone" role="alert">{{ errors.phone }}</p>

    <label for="password">Password</label>
    <input
      id="password"
      type="password"
      v-model="password"
      v-bind="passwordAttrs"
    />
    <p v-if="errors.password" role="alert">{{ errors.password }}</p>

    <button type="submit">Create account</button>
  </form>
</template>
```

The `novalidate` attribute stops the browser from blocking bad input before VeeValidate sees it.

Submitting `{ email: 'ana@', phone: '0412', password: 'hunter2' }` does not reach the submit handler, and gives:

```js
errors.email;    // 'Invalid email format'
errors.phone;    // 'Invalid phone number format'
errors.password; // 'Password must be at least 8 characters'
```

`errors` holds only the first message for each field. For every message (a short password fails two rules at once), use `errorBag` from `useForm` instead. Valid submissions reach the submit handler with transforms applied, so `' ANA@Example.com '` arrives as `'ana@example.com'`.

## Async rules

The resolver uses `safeParseAsync`, so async rules work in the same schema. A database check, for example:

```js
validationSchema: toTypedSchema({
  email: (value) =>
    validators.email(value).customAsync(async (email) => {
      const taken = await checkEmailTaken(email);
      return !taken || 'An account with this email already exists';
    }),
  phone: (value) => validators.phone(value, 'international'),
  password: validators.password
});
```

## VeeValidate 5

The VeeValidate 5 beta accepts `toStandardSchema(...)` directly, so the resolver won't be needed there:

```bash
npm install vee-validate@beta
```

```js
import { validators, toStandardSchema } from 'snap-validate';

const { defineField, errors, handleSubmit } = useForm({
  validationSchema: toStandardSchema({
    email: validators.email,
    phone: (value) => validators.phone(value, 'international'),
    password: validators.password
  }),
  initialValues: { email: '', phone: '', password: '' }
});
```

Everything else in the form stays the same. (Checked against vee-validate 5.0.0-beta.0; VeeValidate 5 is still in beta, so the recipe above targets the stable v4.)

## TypeScript

Type the resolver with VeeValidate's `TypedSchema` and snap-validate's `Schema`, so `values` and `errors` are typed:

```ts
import type { TypedSchema } from 'vee-validate';
import type { Schema } from 'snap-validate';

interface Signup {
  email: string;
  phone: string;
  password: string;
}

const toTypedSchema = (schema: Schema): TypedSchema<Signup, Signup> => ({
  __type: 'VVTypedSchema',
  async parse(values) {
    const result = await safeParseAsync<Signup>(schema, values);
    if (result.success) return { value: result.data, errors: [] };
    return {
      errors: Object.entries(result.error.fieldErrors).map(
        ([path, errors]) => ({ path, errors })
      )
    };
  }
});

const form = useForm<Signup>({
  validationSchema: toTypedSchema({
    email: validators.email,
    phone: (value: string) => validators.phone(value, 'international'),
    password: validators.password
  })
});
```

## Tips

- Password rules are configurable: `(value) => validators.password(value, { minLength: 12, requireSpecialChars: true })`.
- For a postcode that depends on another field (such as country), build the schema from the chosen country and validate in the submit handler with [`safeParse`](../../README.md#safeparse-parse-style-results), or use `setFieldError` from `useForm`.
- Guard out-of-order async checks the same way as in [Async checks that finish out of order](./react-hook-form.md#async-checks-that-finish-out-of-order).
