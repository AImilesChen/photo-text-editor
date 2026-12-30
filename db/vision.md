# Optional Cloud Vision OCR

The browser editor remains available without a login. POST /api/vision is closed unless the Worker has VISION_ENABLED set to the string true, a server-only GOOGLE_VISION_API_KEY, a working DB binding and a current vision_grants row. Do not store a key in the repository, browser bundle or URLs. The sign-in OAuth credential cannot be substituted. Use a dedicated key restricted to Cloud Vision.

## Operating the free allowance

- Before any real calls, get operator approval and verify current [Text Detection pricing](https://cloud.google.com/vision/pricing), the billing account's remaining free units and all other consumers. Do not open access when external use is uncertain. This guard controls only requests through this Worker. It cannot enforce Google billing account limits or stop other uses of a key.
- Apply only migration 003_vision.sql to the existing account schema after verifying the target and recovery bookmark. It creates no grants. Each month needs a separately verified YYYY-MM row with an integer allowance from 0 to 1000. Enter at most the verified units reserved for this site. Do not reset, replace or remove existing reservations. If other consumers reduce that allowance, close the gate before reconciling. To stop, disable the switch and set that month's allowance to zero. Keep the ledger when rolling back. Never resume from a restored ledger without reconciling it.
- The server checks UTC months with a 9-hour hold at the beginning and a 10-minute hold at the end. No unused capacity rolls over. Usage is the count of vision_requests rows for the month, including failures. Keep rows for reconciliation. Account deletion detaches the owner and preserves the count.
- For a signed-in upload from the visible cloud notice, unless the user chooses Keep images local, the browser automatically sends a JPEG re-encoded from the source, at most 2048 px on its longest edge and 4 MiB. The same-origin request requires a valid session, X-PTE-Consent google-vision-v1 and a random X-PTE-Request UUID. One atomic insert limits global volume, duplicate IDs and each user to one attempt per 10 seconds and 10 per rolling day. Only one image and TEXT_DETECTION are sent. Samples, rescans and edits are local. No background retries, image persistence, paid fallback or credit deduction. Cancellation cannot recall an in-flight request.
- Success returns width, height and words with text, x, y, w, h and angle. The browser maps boxes to the original pixels. Invalid requests return 400, 403, 405, 413 or 415. Sign-in is required for 401. A 409 indicates a stopped request. Duplicate or exhausted scans return 429. Disabled features and service errors return 503. Keep the local editor available for every failure.

## Offline verification

Run npm run build:public, npm run test:worker, node tests/worker-vision.mjs and node tests/browser-vision.mjs. These use synthetic sessions and intercepted responses. Do not configure a real key to run them.
