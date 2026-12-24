# React Router form actions

Validate a form submission in a route `action` with `safeParse`. In framework mode the action runs on the server, so the schema never reaches the browser, and `fieldErrors` is already the shape the page needs to render a message next to each input.

_Tested with React Router 8.5.5, React 19.3 and snap-validate 0.5.3._

## Create the project

```bash
npx create-react-router@latest my-app
cd my-app
npm install snap-validate
```

The default template is framework mode (`ssr: true` in `react-router.config.ts`), which is what this recipe needs. In framework mode the `action` runs on the server and is stripped from the browser bundle: after a build, neither the schema nor its messages appear in `build/client`.

That is the difference from `clientAction`. A `clientAction` runs in the browser, so the schema and every message in it ship to the reader. Use `action` for validation.

## The route action

```tsx
// app/routes/home.tsx
import { data, Form, useActionData } from "react-router";
import { validators, safeParse } from "snap-validate";
import type { Route } from "./+types/home";

const signupSchema = {
  email: validators.email,
  // FormData values are always strings, so convert before comparing numbers.
  age: (value: string) =>
    validators.numeric(value).transform(Number).min(18, "You must be 18 or older"),
};

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const values = Object.fromEntries(formData);
  const result = safeParse(signupSchema, values);

  if (!result.success) {
    // Only send back what is safe to refill, never a password.
    return data(
      { errors: result.error.fieldErrors, values: { email: values.email, age: values.age } },
      { status: 400 },
    );
  }

  return data({ errors: {}, created: result.data.email });
}
```

`safeParse` returns `error.fieldErrors`, which maps each field name to its list of messages. `data(body, { status: 400 })` sends that back with a real 400, so the page can show both the message and what was typed. The old `json()` helper is gone in React Router 8; returning a plain object instead of calling `data()` would send a 200 with an error in the body.

`values` is built from the two fields rather than passing the whole form back. `Object.fromEntries` holds everything that was submitted, so a form that later gains a password field would otherwise return that password in the response, and a password is exactly the field you never want echoed.

## The page

```tsx
export default function Home() {
  const actionData = useActionData<typeof action>();

  return (
    <Form method="post" noValidate>
      <label>
        Email
        <input name="email" type="email" defaultValue={actionData?.values?.email ?? ""} />
      </label>
      {actionData?.errors?.email ? <p>{actionData.errors.email[0]}</p> : null}

      <label>
        Age
        <input name="age" type="number" defaultValue={actionData?.values?.age ?? ""} />
      </label>
      {actionData?.errors?.age ? <p>{actionData.errors.age[0]}</p> : null}

      <button>Sign up</button>
    </Form>
  );
}
```

`useActionData()` is `undefined` until the form is submitted, which is why every read is `actionData?.values?.email` rather than `actionData.values.email`. The inputs use `defaultValue` rather than `value`: they are uncontrolled, so a rejected submission comes back with the email and age still in them without the component having to hold state.

`<Form>` is React Router's, not the browser's `<form>`. It posts to the route's action and, with JavaScript on, submits in place.

`noValidate` (capital V in JSX) turns off the browser's own checks, so the server's messages are the ones a reader sees. With `type="email"` and no `noValidate`, the browser stops `nope` before anything is submitted and the schema never runs, which makes a recipe about server-side validation look like it does nothing.

## FormData values are always strings

Every value in `FormData` is a string, even when the input is `<input type="number">`. A numeric rule therefore has to convert before it compares: without `transform(Number)`, `min(18)` measures the *length* of `"20"` rather than its value, and the check passes or fails for the wrong reason. `transform` runs before the following rules, so `min`, `between` and `max` then compare numbers.

```ts
age: (value: string) =>
  validators.numeric(value).transform(Number).min(18, "You must be 18 or older"),
```

The same applies to checkboxes (the value is `"on"` unless you give the input a `value`) and to multi-value fields, where `Object.fromEntries` keeps only the last entry for a repeated name. Use `formData.getAll(name)` when a field can submit several values.

## What the action returns

For an empty submission the action returns the required-field errors rather than throwing. A browser sends `''` for each input it holds, so the values come back empty rather than absent:

```json
{ "errors": { "email": ["Email is required"], "age": ["Number is required"] }, "values": { "email": "", "age": "" } }
```

(`values` is `{}` only when no fields were sent at all, which is what a request with an empty body looks like.)

An invalid email with an underage value returns both messages, with the typed values beside them:

```json
{
  "errors": {
    "email": ["Invalid email format"],
    "age": ["You must be 18 or older"]
  },
  "values": { "email": "nope", "age": "12" }
}
```

A valid submission returns `{ "errors": {}, "created": "ana@example.com" }`, where `created` comes from `result.data` — the parsed, transformed values rather than the raw strings.

## With and without JavaScript

The form works with JavaScript switched off. `<Form>` renders a real `<form method="post">`, so the browser posts the fields, the action runs on the server, and the page comes back rendered with the messages and the `defaultValue`s filled in. With JavaScript on, the same form submits in place: no page reload, and `actionData` arrives the same way.

Both were checked in a browser for this recipe: with JavaScript on, the messages appeared and the input kept `nope` and `12` with no reload; with JavaScript off, the page reloaded at `/?index` and showed the same two messages with the same two values.

That `?index` is worth knowing if you post by hand with `curl`: an index route shares its parent's path, so a bare `POST /` has no action to run and answers 405. `<Form>` adds `?index` for you.

## Coming from Remix

React Router 8 is the continuation of Remix, and the imports moved with it. Import `data`, `Form`, `useActionData`, `redirect` and the rest from `react-router`, not from the old `@remix-run/*` packages. The route module conventions are the same: an `action` export for submissions, a default export for the component, and `Route.ActionArgs` typed from the generated `./+types/<route>` module.

## Async checks

A database check is an async rule, and `safeParse` cannot run one — it throws with `safeParse: this schema has async rules; use safeParseAsync instead`. Declare the rule with `customAsync` and use `safeParseAsync`:

```tsx
// app/routes/async.tsx
import { data, Form, useActionData } from "react-router";
import { validators, safeParseAsync } from "snap-validate";
import type { Route } from "./+types/async";

// isEmailTaken is your own database lookup, e.g. a Prisma or SQL query.
async function isEmailTaken(email: string) {
  return email === "taken@example.com";
}

const signupSchema = {
  email: (value: string) =>
    validators
      .email(value)
      .customAsync(async (email) => !(await isEmailTaken(email)), "Email is already registered"),
  age: (value: string) =>
    validators.numeric(value).transform(Number).min(18, "You must be 18 or older"),
};

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const values = Object.fromEntries(formData);
  const result = await safeParseAsync(signupSchema, values);

  if (!result.success) {
    return data(
      { errors: result.error.fieldErrors, values: { email: values.email, age: values.age } },
      { status: 400 },
    );
  }

  return data({ errors: {}, created: result.data.email });
}
```

`safeParseAsync` returns the same `{ success, data, error }` shape, so the page does not change.
