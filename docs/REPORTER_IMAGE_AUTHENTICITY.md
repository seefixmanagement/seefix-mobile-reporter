# Image-first report creation
- The existing /reports/new route remains the guarded entry point from Home, My Reports, direct navigation and local-report editing. The full-screen Select Picture overlay opens before the form is rendered, after eligibility and draft restoration. The same overlay switches to Manage Photos after initial verification.
- Select from Camera or Gallery (1–5 JPEG/PNG/WebP, 10 MB each). Each photo is uploaded to DeepAI and its own returned ID is polled until done, with a 30-second per-photo deadline. The display uses the provider label and 0–100 scores. No artificial completion percentage or guaranteed authenticity.
- Original bytes are preserved; the local screening result is bound to their SHA-256 digest. Existing accepted photos are reused, replaced photos are scanned, pending and rejected photos cannot be submitted. Old drafts without screening require verification. Already-submitted local outbox entries retain existing sync semantics.
- If offline, rate-limited, invalid, unknown, or unavailable, show the corresponding state and allow retry/removal or save draft. Retry-After is honored. One image at a time per device to avoid bursts. Cancellation stops local polling; a provider job already sent may continue.
- Native Capacitor HTTP is used only for detector requests, without global transport changes. Browser requests require provider CORS support. No SEEFIX authentication, user ID, GPS, description or report ID is sent. No key or secret is embedded.
- This is client-side screening, not server-enforced evidence. The SEEFIX API now uses the same DeepAI upload/query protocol independently when server enforcement is approved and enabled; only its versioned-original checks can authorize autonomous operations. Web Admin uses the same client-side DeepAI protocol for completion photos. Existing Cloudinary contracts, Worker and Rust/Ollama require no detector changes. DeepAI integration requires provider permission, applicable image privacy/retention approval and authorized limits. Do not bypass rate limits.
- Run npm run lint, npm run typecheck, npm run test:ci, npm run build. For device testing run npm run cap:sync then npm run cap:open. Verify real and synthetic non-sensitive images, retries, cancellation, mixed batch, draft restore, offline handling, form navigation and existing outbox.

CI uses Node 22.22.2 to satisfy the locked jsdom test dependency engine. No package versions or production dependency changes are required for the feature.

Replacement keeps the previous photo until a replacement is actually selected, then swaps its draft slot atomically and screens the replacement before allowing submission. The manager supports a larger photo preview. The modal, draft store, and page tests exercise accepted/rejected/offline scenarios, unchanged photos, replacement cancellation and count validation.

UI refinement: the photo manager restores the original square image grid with exactly two columns, corner X controls, an in-grid camera Add tile and header Back. There is no success-results view or separate Done/Replace/Remove text buttons. Selection displays only pending/failed photos, opens the picker when adding from the manager, and returns automatically after successful verification. During scanning the header Back, modal dismissal and route guard are locked; unlock occurs before completion. Rejected results show the larger plain photo and a regular Retry footer button. Network failures retain the draft option.

Landscape layout uses two columns for selection, rejection and scanning (copy/status left, image or camera control right), a toolbar Retry action, and four photo columns with toolbar camera Add. Portrait retains two photo columns, the in-grid Add tile and the regular Retry footer. The photo manager receives and defensively displays only passed photos. Closing an additional-image scan discards all remaining unaccepted candidates and their local draft bytes, preserving accepted attachments and report fields. Initial offline draft behavior is unchanged.

## Optional parallel image description (Ionic web experiment)

The photo picker now starts the optional DeepAI image description and the existing
authenticity request concurrently for each newly selected photo. It retains the
existing sequential photo loop (bounded provider traffic) and the authenticity
gate. A description cannot approve a photo or declare it authentic. The caption
has its own ten-second deadline, and failure, rate limits or CORS rejection do
not block an otherwise successful authenticity scan. There is no automatic
caption retry or credential/Origin spoofing. Only original image bytes and a
fixed description prompt are sent; no SEEFIX token, report IDs, GPS fields,
reporter notes, file names or session cookies are explicitly sent. Original
photo files may themselves contain metadata. Use only approved non-sensitive
photos with permission to send them to the provider.

The development environment enables the candidate endpoint
`https://api.deepai.org/analyze-image-for-ads`; production disables it until
authorized access and real provider behavior are confirmed. The web client uses
normal cross-origin fetch; it cannot bypass a provider CORS refusal. Native
Capacitor transport is implemented but not tested on a device. This is not a
claim of unlimited or guaranteed free provider access.

A caption is tied to the SHA-256 of the original photo, retained in the draft and
outbox metadata and checked again at submission. Existing reporter text is not
overwritten. The outbox appends whole, labeled, digest-matched captions to the
existing `notes` field within its 4,000-character limit and constructs the same
payload on retry. Returning a report to draft restores the original human notes,
not the appended AI text. The existing API stores the notes with the report;
Rust claims the report from its database queue and treats the captions as
untrusted supplemental metadata. No changes are required to the API, database,
Cloudinary, completion assessment, or Rust provider configuration.

### Ionic web testing

1. Pull the latest main, run `npm ci`, then `npm run ionic_serve` (or
   `npm start -- --host 127.0.0.1 --port 4200`).
2. Use a test reporter and a non-sensitive photo authorized for third-party
   screening. In browser Network tools verify the caption and authenticity
   request overlap; there should be no SEEFIX credentials in the provider request.
3. Verify authenticity still controls whether the photo may be submitted.
   Inspect the `POST /api/reports` payload: human description/notes remain
   intact, with a labeled description block for matching photos when available.
4. Simulate caption failure, select/replace more than one photo, reopen a draft,
   and retry submission. No mismatched/duplicated caption may be submitted.
5. Deploy the updated Rust code to the AI laptop and opt in with
   `SEEFIX_REPORT_SINGLE_PASS_ENABLED=1`; compare latency and result quality
   against the old mode (`0`). Completion remains on the unchanged path.

Local tests mock provider HTTP responses and validate the data flow. Live
DeepAI CORS/availability, real authenticity results, real Qwen speed/accuracy,
and mobile-device behavior require a separate test; no live photos were sent in
this implementation validation.

## Unified screening (07 December 2026)

DeepAI is the only authenticity screening provider in the current release. The Mobile Reporter flow and endpoints are retained. The API independently checks uploaded original bytes using the same protocol; its server approval switch is separate from the device feedback and is off until approved. Web Admin screens completion evidence before upload. This preserves client/server trust separation; when server enforcement is enabled both client and server will scan the image. No custom detector deployment or separate detector model is required. Provider authorization, privacy, actual rate limits, CORS and accuracy must be verified; no promise of free or unlimited programmatic use. Client results alone cannot authorize routing or completion.

## Local quality and human verification

Before DeepAI, the app decodes original JPEG/PNG/WebP, bounds dimensions and checks mean brightness and Laplacian variance at up to 640 pixels. Poor-quality warnings never become PASS and are not sent to DeepAI or optional description. The initial thresholds (60/60) are heuristics. A user can retake or explicitly request independent human verification for terminal unverified evidence with a matching digest. This stores the request in the existing outbox and sends evidenceReviewRequested=true. The server marks the report for review, not trusted evidence. Existing older restored draft verdicts without quality-v1 are rescanned. No new provider or schema.
