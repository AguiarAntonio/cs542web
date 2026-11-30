# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Supabase PostgreSQL connection

The Express API connects directly to Supabase Postgres using `pg`. Keep the database connection string in the server environment, never in a `VITE_` variable or browser code.

1. Create a Supabase project and open its **Connect** panel. Use the direct connection URI for a network that supports IPv6; otherwise use the **Session pooler** URI. This long-running Express server should not use the transaction pooler.
2. Copy `.env.example` to `.env` in the project root and replace `DATABASE_URL` with the URI from Supabase. URL-encode any special characters if you assemble the URI manually. `.env` is ignored by Git.
3. The server requires TLS and verifies the server certificate. If Node.js does not trust the certificate chain, download the database CA certificate from Supabase's **Database Settings → SSL Configuration**, save it in the project root, and set `DATABASE_SSL_CA` to its relative path in `.env`.
4. Supabase starts with its own database; it does not copy your existing tables or data. Import the schema and data used by the API before expecting recipe and pantry endpoints to work.
5. Start the API with `npm --prefix server start` and the frontend in another terminal with `npm run dev`. The API runs a `SELECT 1` connection check before listening on port `5000` (or the configured `PORT`).
