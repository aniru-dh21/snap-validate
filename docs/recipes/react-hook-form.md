# React Hook Form

Validate a React Hook Form with snap-validate's presets, using React Hook Form's built-in [Standard Schema](https://standardschema.dev) resolver. No adapter package needed.

_Tested with react-hook-form 7.91, @hookform/resolvers 7.0 and snap-validate 0.5.1._

## Install

```bash
npm install snap-validate react-hook-form @hookform/resolvers
```

## Sign-up form

```jsx
import { useForm } from 'react-hook-form';
import { standardSchemaResolver } from '@hookform/resolvers/standard-schema';
import { validators, toStandardSchema } from 'snap-validate';

const signupSchema = toStandardSchema({
  email: validators.email,
  phone: (value) => validators.phone(value, 'international'),
  password: validators.password
});

export function SignupForm() {
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm({ resolver: standardSchemaResolver(signupSchema) });

  const onSubmit = (data) => {
    // data.email is already trimmed and lowercased
    console.log(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" {...register('email')} />
      {errors.email && <p role="alert">{errors.email.message}</p>}

      <label htmlFor="phone">Phone</label>
      <input id="phone" type="tel" {...register('phone')} />
      {errors.phone && <p role="alert">{errors.phone.message}</p>}

      <label htmlFor="password">Password</label>
      <input id="password" type="password" {...register('password')} />
      {errors.password && <p role="alert">{errors.password.message}</p>}

      <button type="submit">Create account</button>
    </form>
  );
}
```

Submitting `{ email: 'ana@', phone: '0412', password: 'hunter2' }` gives:

```js
errors.email.message;    // 'Invalid email format'
errors.phone.message;    // 'Invalid phone number format'
errors.password.message; // 'Password must be at least 8 characters'
```

React Hook Form shows the first error for each field. Valid submissions reach `onSubmit` with transforms applied, so `' Ana@Example.COM '` arrives as `'ana@example.com'`.

## TypeScript

Pass your form's type to `toStandardSchema` so `data` and `errors` are typed:

```tsx
interface Signup {
  email: string;
  phone: string;
  password: string;
}

const signupSchema = toStandardSchema<Signup>({ /* same fields */ });
const form = useForm<Signup>({ resolver: standardSchemaResolver(signupSchema) });
```

The type parameter needs snap-validate 0.5.1 or later.

## Async checks that finish out of order

When validating a field asynchronously (such as checking username availability), a slow request for an earlier value can finish after a faster request for the user's latest edit. Each `safeParseAsync` call returns the right result for its own input, so your UI handler must discard stale responses to prevent an old error from overwriting a valid newer value.

```js
let latest = 0;

async function checkUsername(value) {
  const id = ++latest;
  const result = await safeParseAsync(schema, { username: value });
  if (id !== latest) return; // a newer check has started; ignore this one
  if (result.success) clearErrors('username');
  else setError('username', { message: result.error.fieldErrors.username?.[0] });
}
```

When cancellable async validation (`AbortSignal` support) lands, cancelling the previous check is the better fix because it also stops the extra network request.

## Tips

- Password rules are configurable: `(value) => validators.password(value, { minLength: 12, requireSpecialChars: true })`.
- For a postcode that depends on another field (such as country), validate in `onSubmit` with [`safeParse`](../../README.md#safeparse-parse-style-results) and build the schema from the chosen country, or use React Hook Form's `setError`.
