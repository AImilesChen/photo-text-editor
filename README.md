# Photo Text Editor

[Photo Text Editor](https://phototexteditor.net/) edits text in photos and screenshots. Choose an OCR language or draw a selection, adjust the lettering, compare the result and export PNG or JPG. Image processing runs in the browser on the public site. An optional Google account uses a Cloudflare Worker and D1.

## Build and test

Use Node.js 24 and npm. The build renders example images using Chromium. Set CHROME to a local Chromium executable or install the Playwright browser.

```sh
npm ci
npx playwright install chromium
npm test
npm run build:public
npm run test:worker
node lab/fixtures.mjs
npx wrangler@4.177.0 dev --port 8793
```

Run `npm run verify:public` in another terminal. The tests use generated sample images. The preview supports guest editing. Unit tests exercise Google identity verification with local test keys and an in-memory database. Real Google sign-in is restricted to the production origin.

## Deployment

### Optional in-browser photo models

The lightweight build works without extra weights. For photo recognition and detailed repair, set `PTE_MODEL_ROOT` to a local directory containing `.cache/` and a Python environment with ONNX Runtime. The build reads only the six files listed in [the model manifest](scripts/browser-models.mjs), verifies their SHA-256 values and extracts character tables. Use `PYTHON` to specify the interpreter. Keep weights outside Git.

* Get `ch_PP-OCRv4_det_infer.onnx` and `ch_PP-OCRv4_rec_infer.onnx` from rapidocr-onnxruntime 1.4.4, and `PP-OCRv6_rec_small.onnx` from rapidocr 3.10.1. Place all three files in `.cache/`.
* Get the [Korean](https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/rec/korean_PP-OCRv5_rec_mobile.onnx) and [Arabic](https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/rec/arabic_PP-OCRv5_rec_mobile.onnx) mobile recognizers and the [LaMa FP32 model](https://huggingface.co/Carve/LaMa-ONNX/tree/c3c0c9e468934d62e79c329e35d82dd09ff8c444) in the same directory.
* Run the public build below. Model assets are served from the site in chunks of at most 20 MiB. Select **Photo OCR** when opening a photo, or **LaMa** under Background repair. The worker downloads files on demand, checks their integrity and runs on the device. Use a desktop browser for detailed repair. Keep the [model notices](licenses/NOTICE.txt) with the build.

The Worker entry point is `scripts/edge.mjs`. Serve only the assets in `.release/web` through the Worker. The build produces the asset manifest at `.release/hashes.json`. The Python development server and local test accounts are independent of the public edition.

For your own deployment, replace the site origins, Worker name, routes and D1 binding in the source and Wrangler configuration. Create a dedicated D1 database, bind it as `DB` and apply `db/migrations/001_accounts.sql` once to the empty database. The separate editor and billing schema is for local development. Do not migrate development data.

Configure a Google Web client with the HTTPS site origin and the exact redirect path `/api/account/google/callback`. Store `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Worker secrets. Keep the downloaded OAuth JSON outside version control. Review the privacy and terms pages for your deployment.

Run `npm run build:public` followed by `npx wrangler@4.177.0 deploy` from the reviewed commit. Verify the site, sign-in, logout and account deletion with an authorized test account. No credentials or production user data are included in this repository.
