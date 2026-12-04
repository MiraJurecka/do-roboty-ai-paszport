# Prototype data boundary

This static frontend has no trusted server or real authentication. Role-specific UI and local transition checks organize the scenario; anyone using the browser can inspect all stored data. Use synthetic data only.

No API keys, credentials, real CVs or private material belong in frontend source, JSON, localStorage or exports. Exports include private-in-the-UI source/recruiter notes.

Render imported text through React text nodes, validate imports with shared Zod schemas, reject unsupported versions, duplicate IDs, broken references and oversized files. Never overwrite an unreadable save automatically.

Web Locks serialize this application's browser writes; a tab with a stale snapshot blocks writes and can export its rejected edit. The export can contain all scenario data, including notes, and importing it replaces rather than merges the newer scenario. This is data-loss protection, not access control.

## Import and asset boundaries

Scenario imports are user-selected local files, capped at 2 MB, parsed as JSON,
and validated against the current schema before replacing browser data. The
file-input MIME/extension hint is not trusted as validation. Imports are not
uploaded. Logo paths must be local, normalized paths; URL resolution rejects a
different origin before the browser requests an image. Local storage and
same-origin static assets are not access control.

## Deployment controls

The Vercel configuration applies baseline security headers to every route. Its
Content Security Policy limits scripts, fonts, and connections to the same
origin; it allows data images and inline styles used by the interface. Its HSTS
policy assumes HTTPS is enforced by Vercel. Verify the deployed HTTPS redirect
and response headers before sharing a public URL; repository configuration
alone does not prove the deployed settings are active.

## Storage migration and rollback

Current scenario saves use schema version 2. Version-1 saves are migrated with
Passport data preserved when present and empty Passport collections supplied
when absent. The candidate rollback target is `main` / `origin/main` at commit
`81682a81c186e9065ec8fab4d7bd368556fdfe6a`; this is the repository target, not
evidence of the version currently deployed. A version-1 build rejects a
version-2 save and retains the original bytes for export. Before using an older
build, export the version-2 scenario; do not edit it in the older build. Return
to version 2 and import the saved JSON to recover.
If migration cannot be persisted (for example, Web Locks or storage writes are
unavailable), the original bytes remain untouched and the app warns against
using an older build; export the migrated in-memory scenario before rollback.

The rollback rehearsal used the isolated build at commit
`81682a81c186e9065ec8fab4d7bd368556fdfe6a` and a fictional Passport scenario.
The older build blocked writes and exported the exact original bytes; version 2
then imported the backup and restored the Passport record and decision.
