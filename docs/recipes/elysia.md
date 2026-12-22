# Elysia

Validate Elysia request bodies with snap-validate. Elysia 1.4 accepts [Standard Schema](https://standardschema.dev) for `body`, so the schema goes straight into the route options and Elysia rejects a bad body before your handler runs.

_Tested with elysia 1.4.34, @elysiajs/node 1.4.5 and snap-validate 0.5.3._

## Install

```bash
npm install snap-validate elysia @elysiajs/node
```

## Schema in the route options

```js
import { Elysia } from 'elysia';
import { node } from '@elysiajs/node';
import { validators, toStandardSchema } from 'snap-validate';

const signupSchema = toStandardSchema({
  email: validators.email,
  phone: (value) => validators.phone(value, 'international'),
  password: validators.password
});

const app = new Elysia({ adapter: node() })
  .onError(({ code, error, status }) => {
    if (code !== 'VALIDATION') return;
    const fieldErrors = {};
    for (const issue of error.all ?? []) {
      const field = typeof issue.path === 'string' ? issue.path : '_';
      (fieldErrors[field] ??= []).push(issue.message);
    }
    return status(400, { errors: fieldErrors });
  })
  .post('/signup', ({ body }) => ({ created: body.email }), { body: signupSchema });

app.listen(3000);
```

Posting `{ "email": "ana@", "phone": "0412", "password": "hunter2" }` returns `400`:

```json
{
  "errors": {
    "email": ["Invalid email format"],
    "phone": ["Invalid phone number format"],
    "password": [
      "Password must be at least 8 characters",
      "Password must contain at least one uppercase letter"
    ]
  }
}
```

A valid body reaches the handler with the field transforms applied, so `"  ANA@Example.COM "` arrives as `ana@example.com`:

```json
{ "created": "ana@example.com" }
```

## What Elysia hands the error handler

A failed Standard Schema validation arrives as `code === 'VALIDATION'`. `error.all` carries one entry per issue, with the field name in `path` and the message from snap-validate in `message`, which is what the `onError` above turns into `fieldErrors`. Without that handler Elysia answers `422` with its own validation payload.

The `return` for every other code is what keeps the handler honest: it reshapes validation errors and leaves the rest alone, so a route that throws still answers with its own status. A `throw new Error('database is down')` in a handler comes back as a `500` with that message, not as a `400` with field errors.

## Validating in the handler instead

If you would rather keep the schema out of the route options, `safeParse` returns the same `fieldErrors` object the other recipes use:

```js
import { validators, safeParse } from 'snap-validate';

const signupSchema = {
  email: validators.email,
  phone: (value) => validators.phone(value, 'international'),
  password: validators.password
};

const app = new Elysia({ adapter: node() }).post('/signup', ({ body, status }) => {
  const result = safeParse(signupSchema, body ?? {});
  if (!result.success) return status(400, { errors: result.error.fieldErrors });
  return status(201, { created: result.data.email });
});
```

## Async checks

Async rules work in both forms: Elysia awaits the promise a Standard Schema returns, so a database check in the schema rejects the body before the handler runs.

```js
const signupSchema = toStandardSchema({
  email: (value) =>
    validators.email(value).customAsync(async (email) => {
      const taken = await db.users.exists({ email });
      return !taken || 'An account with this email already exists';
    }),
  password: validators.password
});
```
