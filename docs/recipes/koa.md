# Koa

Validate Koa request bodies with snap-validate. Koa has no schema support of its own, so this recipe uses a small middleware built on `safeParseAsync`, the same shape as the Express recipe.

_Tested with koa 3.3.1, @koa/bodyparser 6.1.0 and snap-validate 0.5.3._

## Install

```bash
npm install snap-validate koa @koa/bodyparser
```

## Middleware

```js
import Koa from 'koa';
import { bodyParser } from '@koa/bodyparser';
import { validators, safeParseAsync } from 'snap-validate';

// Validates the request body against a snap-validate schema. On success, replaces
// ctx.request.body with the cleaned data; on failure, responds 400 with field errors.
const validateBody = (schema) => async (ctx, next) => {
  const result = await safeParseAsync(schema, ctx.request.body ?? {});
  if (!result.success) {
    ctx.status = 400;
    ctx.body = { errors: result.error.fieldErrors };
    return;
  }
  ctx.request.body = result.data;
  await next();
};

const signupSchema = {
  email: validators.email,
  phone: (value) => validators.phone(value, 'international'),
  password: validators.password
};

const app = new Koa();
app.use(bodyParser());

// Koa middleware runs for every request, so validate on the route that needs it.
app.use((ctx, next) =>
  ctx.path === '/signup' && ctx.method === 'POST'
    ? validateBody(signupSchema)(ctx, next)
    : next()
);

app.use((ctx) => {
  // ctx.request.body.email is already trimmed and lowercased
  ctx.status = 201;
  ctx.body = { created: ctx.request.body.email };
});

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

The `return` after the `400` is the part that matters: without it the route handler would run on a body that failed validation. The same path covers a request with no body at all, and a server with no body parser registered, where `ctx.request.body` is `undefined` and the schema is handed `{}`. That gets a `400` listing the required fields, not a crash:

```json
{
  "errors": {
    "email": ["Email is required"],
    "phone": ["Phone number is required"],
    "password": ["Password is required"]
  }
}
```

## With a router

If you use `@koa/router`, mount the middleware on the route instead of checking the path yourself:

```js
router.post('/signup', validateBody(signupSchema), (ctx) => {
  ctx.status = 201;
  ctx.body = { created: ctx.request.body.email };
});
```

## Async checks

`safeParseAsync` runs async rules too, so database checks fit in the same schema:

```js
const signupSchema = {
  email: (value) =>
    validators.email(value).customAsync(async (email) => {
      const taken = await db.users.exists({ email });
      return !taken || 'An account with this email already exists';
    }),
  password: validators.password
};
```

## Validating query strings and route params

The same middleware works on other parts of the request. Validate `ctx.query` or `ctx.params` by passing them to `safeParseAsync` instead of `ctx.request.body`. Keep in mind that query values are always strings.
