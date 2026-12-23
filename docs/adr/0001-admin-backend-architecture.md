# ADR-0001: Admin/content-management backend architecture

**Date**: 2026-12-23
**Status**: accepted (backend vendor choice: briefly superseded by [ADR-0002](0002-backend-vendor-supabase-instead-of-firebase.md), reverted back to Firebase by [ADR-0003](0003-revert-to-firebase.md) — all other decisions below still apply)
**Deciders**: Jahangir (developer), relayed to/from the AMILARY shop owner

## Context

AMILARY's site (a single static `index.html`, trilingual EN/AZ/RU, no framework, no backend) is live and owner-approved. The owner currently has no way to update products/collections herself — every change requires Jahangir to edit the Claude Artifact, mirror it into the local file, and re-upload to GitHub Pages. She needs to manage her own product/collection content without touching code, while Jahangir keeps control of site structure and code.

## Decision

Add a login-gated admin layer with two roles:
- **Content admin** (the owner, and separately her brother — individual logins each): create/edit/delete products and collections in all 3 languages, scoped to content only (never site text/layout). Edits are staged and shown as a customer-facing preview before a final "Publish" action.
- **Super admin** (Jahangir): everything a content admin has, plus the ability to revoke/delete any content-admin's login, plus existing full code/structure control.

Deletions are soft-deletes into a recoverable trash (fixed number of days) rather than full version history. The backend (Firebase/Supabase-style: auth + small database + photo storage) will be hosted under Jahangir's account, not the owner's.

## Alternatives Considered

### Alternative 1: Single shared admin password
- **Pros**: simplest possible to build, no per-user accounts.
- **Cons**: can't tell who made a change; can't revoke one person's access without changing the password for everyone.
- **Why not**: the owner's brother will also have access — a lost/shared device for either person must be revocable independently.

### Alternative 2: Full field-level version history (undo any past edit)
- **Pros**: maximum safety net, mirrors tools like Google Docs history.
- **Cons**: meaningfully more backend/schema/UI work to build and maintain.
- **Why not**: the preview/review step already catches the large majority of mistakes before they ever go live, making full history diminishing-returns for this project's size.

### Alternative 3: Instant-publish (no review step)
- **Pros**: simpler flow, fewer screens to build.
- **Cons**: mistakes (wrong photo, typo, bad price) go live immediately, visible to real customers.
- **Why not**: explicitly rejected by the owner, who wants to see a preview before anything goes live.

## Consequences

### Positive
- Owner and her brother can manage products/collections without any code changes or developer involvement.
- Jahangir retains sole control over site structure/layout/text and can revoke any content-admin's access unilaterally.
- Preview-before-publish and soft-delete trash together cover the realistic mistake scenarios without building a heavier version-history system.

### Negative
- The site goes from 100% static to requiring a real backend (auth, database, file storage) for the first time — new infrastructure, new attack surface, new ongoing hosting dependency.
- Two parallel copies of the site content now exist conceptually: the static files (GitHub Pages) and whatever the backend renders/serves — this build must decide how those reconcile (e.g., backend-driven rendering replacing the static content, vs. a build step that regenerates the static file).

### Risks
- New attack surface (login, uploads, database) — mitigated by a dedicated security review immediately after this feature is built, before it is used for real.
- Backend account ownership sitting with Jahangir means the site breaks if that account lapses — acceptable for now since Jahangir is the only technical maintainer, same as the GitHub Pages hosting decision.
