# Public demo readiness

## Intent

Reduce local preparation risks for an eventual public demonstration without
deploying or treating the simulated personas as authentication.

## Acceptance criteria

- Show the synthetic-data, role and browser-storage boundaries before data
  entry, including direct links and previously selected personas. Warn that
  concurrent editing in multiple tabs can overwrite changes.
- Serialize local writes between tabs, reject stale writes without replacing
  the newer scenario, and let the user export the rejected local changes.
  Preserve explicit recovery of unreadable saves and explain unsupported
  locking or unavailable storage.
- Retain the pink selected-role indication with dark, legible text.
- Preserve the existing routes, local data and recovery flows.
- Use the existing host notice recipe; the persistent informational notice is
  a host extension, not the reference kit's transient C19 toast. C12 supplies
  the reference's demonstration context. The shared shell affects public and
  workspace routes.
- Exercise the notice and existing workflows at desktop and mobile widths,
  run the project verification gate, and record actual results and gaps.
- Update the relevant behavior register and rerun the readiness assessment
  against the changed source. Vercel is selected and baseline response headers
  are configured; HTTPS and deployed-header checks remain unresolved until
  verified on the deployment.
- Keep the generated readiness HTML under its renderer's control without
  blocking the repository formatting gate.

## Evidence and remaining limits

- `./scripts/verify` passed: formatting, kit integrity and six kit tests,
  lint, types, 27 unit tests, baseline packet, build and 44 Chromium journeys.
  Chromium was downloaded to the session folder with system certificate
  verification after the default certificate store rejected the connection.
- Isolated two-tab tests cover sequential and simultaneous stale writes,
  export of the rejected edit and refusal to reset the newer scenario. A
  missing-Web-Locks test checks memory-only editing and export. Web Locks do
  not merge scenarios or protect against unrelated code bypassing the lock.
- Axe checks cover the listing, selected-role picker and candidate profile;
  keyboard and 320/390/1280px checks cover affected paths. The selected-role
  pink background is a user-approved host adaptation rather than a new kit
  component. Manual browser inspection covered the notice and picker; this
  is not a complete accessibility or visual acceptance audit.
- A separate diff review caught and corrected a misplaced submission guard.
  Existing worktree changes were retained. Vercel was selected, but no release
  was performed; verify the HTTPS redirect and configured headers on the
  deployed URL before public sharing.
- On 2026-12-04, `npm run check` passed on Node 24: formatting, design-system
  checks, lint, types, 31 unit tests, packet verification, build and all 48
  Chromium journeys. New import tests reject backslash/traversal logo paths,
  abort and report cross-origin requests, and verify the Vercel CSP. A Passport
  E2E now waits for role-entry navigation to settle before opening the workflow;
  that test also passed three consecutive isolated runs.
- The no-Web-Locks migration-failure E2E confirms that original save bytes
  remain intact and that the migrated in-memory scenario can still be exported.
- A rollback rehearsal against the isolated Git HEAD build
  (`81682a81c186e9065ec8fab4d7bd368556fdfe6a`) confirmed that it blocks writes
  to a version-2 save, exports the original bytes unchanged, and allows version
  2 to restore the fictional Passport data. No deployed version was identified.
