# ADR-0002: Backend vendor — Supabase instead of Firebase

**Date**: 2026-12-23
**Status**: accepted
**Deciders**: Jahangir (developer)

## Context

ADR-0001 chose Firebase (Auth + Firestore + Storage + Cloud Functions, Blaze plan) as the backend vendor. During setup, Firebase's billing system blocked progress twice in the same day: a new-billing-account fraud-check error (`OR_BAOOC_15`), then — after that was worked around — an account-level Google Payments identity-verification hold with no fixed resolution time (the account owner had to submit ID verification and wait on an unknown review timeline). The project has a hard deadline (2026-12-24 night) that cannot absorb an unpredictable third-party approval delay. At the time of this decision, no Firebase-specific application code (security rules, schema, admin app, scripts) had been written yet — only console toggles (enabling Auth/Firestore/Storage) had been done.

## Decision

Replace Firebase as the backend vendor with **Supabase** (Postgres database, Auth, Storage, Edge Functions, and `pg_cron` for scheduling). Every other decision in ADR-0001 is unchanged: the two-tier admin roles (content admin / super admin), the preview-before-publish flow, soft-delete trash with scheduled auto-purge, and the backend account being owned by the developer, not the shop owner. Supabase's free tier requires no credit card or payment verification for any of Auth, the Postgres database, Storage, Edge Functions (500K invocations/month free), or `pg_cron`.

## Alternatives Considered

### Alternative 1: Wait for Google's payment/ID verification to clear, continue with Firebase as planned
- **Pros**: no architecture change, ADR-0001 stays fully intact as designed.
- **Cons**: no guaranteed resolution timeline for an identity-verification review.
- **Why not**: can't risk a fixed, near-term deadline on an unpredictable third-party approval process.

### Alternative 2: Stay on Firebase's free Spark plan, add Cloudinary for photos, allow public Firestore reads, do publish via a direct client write instead of a Cloud Function
- **Pros**: avoids the Blaze requirement while keeping Firebase as the core; was the first fallback considered.
- **Cons**: introduces a second vendor (Cloudinary) alongside Firebase; Firebase Spark has no free scheduled-function option, so automatic trash purging would be lost; public Firestore reads widen the surface slightly versus a fully walled-off static export.
- **Why not**: Supabase removes the same payment dependency while staying a single vendor and keeping full feature parity, including the scheduled auto-purge.

### Alternative 3: Have a different, unrestricted Google account create and own the Cloud Billing account linked to this Firebase project
- **Pros**: keeps the original Firebase/Blaze design fully intact.
- **Cons**: depends on having another trusted Google account available immediately.
- **Why not**: no such account was available at decision time.

## Consequences

### Positive
- Zero dependency on Google's payment/billing system, for this feature or any future billing hiccup.
- Single consolidated vendor (Supabase) for Auth + database + Storage + Functions + scheduling — matches ADR-0001's original "fewer systems to maintain" goal.
- Full feature parity with the original plan, including automatic scheduled trash purging via `pg_cron`.

### Negative
- Requires writing a fresh Postgres schema and Row Level Security policies instead of Firestore documents and security rules — new, first-time work either way, since no Firebase-specific code existed yet at the time of the switch.

### Risks
- Supabase's free-tier database pauses after 7 days with zero database activity — mitigated by a small scheduled keep-alive job, which also keeps the `pg_cron` purge job running.
- Introduces Supabase as a new vendor relationship instead of Google's — ordinary due-diligence risk common to any cloud vendor, no different in kind from the original Firebase choice.
