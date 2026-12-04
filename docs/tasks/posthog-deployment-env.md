# PostHog deployment environment variables

## Intent

Document the browser PostHog project token and ingestion host in a tracked `.env.example`, and configure both values for every Vercel deployment environment rather than relying on the local development env file.

## Acceptance criteria

- `.env.example` lists `VITE_PUBLIC_POSTHOG_PROJECT_TOKEN` and `VITE_PUBLIC_POSTHOG_HOST` without containing real values.
- `.env.example` is not ignored by Git.
- Both variables are configured in Vercel Production, Preview, and Development environments.
- No runtime or product behavior changes; the product behavior register does not need updating.
