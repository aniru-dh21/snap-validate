# Next.js server actions

Validate form submissions inside a Next.js server action with `safeParse`. The action runs on the server, so the schema never reaches the browser, and `fieldErrors` is already the shape a form needs to render messages next to its inputs.

_Tested with next 16.5 and snap-validate 0.5.1._

## Install

```bash
npm install snap-validate next react react-dom
```

## Server action

A server action receives the submitted `FormData`. Convert it with `Object.fromEntries` and hand it to `safeParse`:

```js
// app/actions.js
'use server';
import { validators, safeParse } from 'snap-validate';

const signupSchema = {
  email: validators.email,
  // FormData values are always strings, so convert before comparing numbers.
  age: (value) => validators.numeric(value).transform(Number).min(18, 'You must be 18 or older')
};

export async function signup(previousState, formData) {
  const result = safeParse(signupSchema, Object.fromEntries(formData));
  if (!result.success) {
    return { errors: result.error.fieldErrors };
  }
  return { errors: {}, created: result.data.email };
}
```

`safeParse` returns `error.fieldErrors`, which maps each field name to its list of messages. Returning it from the action lets the client render the errors without any extra marshalling.

## Client component

`useActionState` gives the form the action's return value and a submit handler:

```js
// app/page.js
'use client';
import { useActionState } from 'react';
import { signup } from './actions';

export default function Page() {
  const [state, formAction] = useActionState(signup, { errors: {} });

  return (
    <form action={formAction}>
      <input name="email" />
      {state.errors.email && <p>{state.errors.email[0]}</p>}

      <input name="age" />
      {state.errors.age && <p>{state.errors.age[0]}</p>}

      <button type="submit">Sign up</button>
      {state.created && <p>Created {state.created}</p>}
    </form>
  );
}
```

`state.errors.email` is the array `fieldErrors` produced, so a field with several rules shows them in order.

## FormData values are always strings

Every value in `FormData` is a string, even when the input is `<input type="number">`. A numeric rule therefore has to convert before it compares: without `transform(Number)`, `min(18)` measures the *length* of `"20"` rather than its value, and the check passes or fails for the wrong reason. `transform` runs before the following rules, so `min`, `between` and `max` then compare numbers.

```js
age: (value) => validators.numeric(value).transform(Number).min(18, 'You must be 18 or older')
```

The same applies to checkboxes (the value is `"on"` unless you give the input a `value`) and to multi-value fields, where `Object.fromEntries` keeps only the last entry for a repeated name. Use `formData.getAll(name)` when a field can submit several values.

## What the action returns

For an empty submission the action returns the required-field errors rather than throwing:

```json
{ "errors": { "email": ["Email is required"], "age": ["This field is required"] } }
```

An invalid email with an underage value returns both messages:

```json
{
  "errors": {
    "email": ["Invalid email format"],
    "age": ["You must be 18 or older"]
  }
}
```

A valid submission returns `{ "errors": {}, "created": "ana@example.com" }`, where `created` comes from `result.data` — the parsed, transformed values rather than the raw strings.

## Async checks

A database check is an async rule, and `safeParse` cannot run one — it throws with `safeParse: this schema has async rules; use safeParseAsync instead`. Declare the rule with `customAsync` and use `safeParseAsync`:

```js
// app/actions.js
'use server';
import { validators, safeParseAsync } from 'snap-validate';

// isEmailTaken is your own database lookup, e.g. a Prisma or SQL query.

const signupSchema = {
  email: (value) =>
    validators.email(value).customAsync(
      async (email) => !(await isEmailTaken(email)),
      'Email is already registered'
    ),
  age: (value) => validators.numeric(value).transform(Number).min(18, 'You must be 18 or older')
};

export async function signup(previousState, formData) {
  const result = await safeParseAsync(signupSchema, Object.fromEntries(formData));
  if (!result.success) {
    return { errors: result.error.fieldErrors };
  }
  return { errors: {}, created: result.data.email };
}
```

`safeParseAsync` returns the same `{ success, data, error }` shape, so the client component does not change. Keep the action `async` either way: a server action always returns a promise.
