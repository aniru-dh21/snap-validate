# Integration recipes

Step-by-step guides for using snap-validate with popular frameworks. Each one is tested against the framework's current release.

| Framework | How it connects |
|---|---|
| [React Hook Form](react-hook-form.md) | Built-in Standard Schema resolver |
| [TanStack Form](tanstack-form.md) | Pass the schema to the form's `validators` |
| [tRPC](trpc.md) | Pass the schema to `.input()` |
| [Hono](hono.md) | `@hono/standard-validator` middleware |
| [Elysia](elysia.md) | Standard Schema in the route's `body` option |
| [Express](express.md) | A small middleware using `safeParseAsync` |
| [Koa](koa.md) | A small middleware using `safeParseAsync` |
| [Fastify](fastify.md) | Call `safeParse` in the route handler (or a `preValidation` hook) |
| [Next.js server actions](nextjs-server-actions.md) | `safeParse` inside the action, `fieldErrors` back to `useActionState` |
| [SvelteKit form actions](sveltekit.md) | `safeParse` inside a `+page.server.js` action, `fail(400, { errors, values })` back to the page |
| [React Router form actions](react-router.md) | `safeParse` inside a route `action`, `data({ errors, values }, { status: 400 })` back to `useActionData` |

The first four work because snap-validate implements [Standard Schema](https://standardschema.dev). Any other tool that accepts a Standard Schema works the same way: wrap your schema with `toStandardSchema()` and pass it in.

Missing a framework? [Open an issue](https://github.com/aniru-dh21/snap-validate/issues) and say which one.
