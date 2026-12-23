# ADR-0003: Revert backend vendor to Firebase (ADR-0002 reversed)

**Date**: 2026-12-23
**Status**: accepted
**Deciders**: Jahangir (developer)

## Context

ADR-0002 moved the backend vendor from Firebase to Supabase solely because Firebase's Blaze upgrade was blocked by an account-level Google Payments identity-verification hold with no fixed resolution time. That hold has since cleared (identity verified same day), and Blaze is now successfully linked to the `amilary` Firebase project, with Auth, Firestore, and Storage already enabled. No Supabase project had been created yet, so there is no work to port back.

## Decision

Revert to Firebase (Auth + Firestore + Storage + Cloud Functions) as designed in ADR-0001. ADR-0002 is superseded by this ADR. The original technical reasoning in ADR-0001 for preferring Firebase over Supabase (unified security-rules language across Auth/Firestore/Storage, role-gating via Auth custom claims, no project auto-pause risk) still holds and was never actually wrong — ADR-0002 was a response to an external payment-system obstacle, not a technical reassessment.

## Alternatives Considered

### Alternative: Continue with Supabase now that it was already decided
- **Pros**: no "flip-flop" in direction; already recorded in ADR-0002.
- **Cons**: would mean building fresh on a platform chosen only to escape a now-resolved blocker, while discarding ADR-0001's originally-preferred, already-partly-set-up platform; also accepts Supabase's free-tier auto-pause risk for no remaining reason.
- **Why not**: zero Supabase setup exists yet, so there is no sunk cost in reverting, and the original technical case for Firebase stands unchallenged.

## Consequences

### Positive
- Resumes ADR-0001's original design (Cloud Functions for publish/purge, Auth custom claims for roles) without the Supabase auto-pause caveat or a second keep-alive job to maintain.
- Firebase console setup already done (Auth, Firestore, Storage enabled) is not wasted.

### Negative
- None of substance — no Supabase-specific work existed to discard.

### Risks
- Google's payment system has shown it can intermittently misbehave (two separate issues in one day). If a similar billing issue recurs later, this decision may need revisiting again — acceptable given the immediate deadline and the resolved identity hold.
