# AI Document Reading (static demo)

An AI-assisted document reader for accounting teams. You "upload" an invoice,
bank statement or bank-mutation spreadsheet, and the app decides what kind of
document it is **from the point of view of the selected company**, extracts the
fields, and files the result into review logs (accept / reject / edit), a
dashboard and Excel exports.

This branch is a **portfolio demo**: 100% frontend, deployed as a static site,
with no backend and no API keys. Visitors don't upload their own files. They pick
one of the prepared sample documents and watch the app process it.

## Demo vs. the original version

| | Original version | This demo |
|---|---|---|
| AI | Flask backend calls the OpenAI API (`gpt-4.1-mini` via LangChain tool calling, plus OCR) | Pre-computed results in `ai-invoice/src/app/data/demo-scenarios.json` |
| Data | MySQL (SQLAlchemy), files on Cloudinary | `localStorage` in the visitor's browser, seeded from `ai-invoice/src/app/data/demo-seed.json` |
| Upload | Any PDF / image / ZIP / Excel | Sample documents only (`ai-invoice/public/samples/`), with the upload field turned off |
| Accurate ERP sync | Real sync via OAuth | Not included |
| Excel export | Generated on the server, uploaded to Cloudinary | Generated in the browser with `xlsx` |

What still works in the demo: the guided upload scenarios, the document logs
(accept / reject / edit / change class), sales / purchase / other transactions,
the dashboard, companies (create / edit), and Excel export. All changes stay in
the visitor's browser. **Demo mode → Reset demo** (bottom-left badge) restores
the original data.

## Run locally

Requirements: Node.js 20+.

```bash
cd ai-invoice
npm install
npm run dev        # http://localhost:3000
```

Production build (the same one Netlify runs):

```bash
cd ai-invoice
npm run build      # writes the static site to ai-invoice/out/
npx serve out      # optional: preview the static output
```

You don't need a `.env` file.

## Deploy to Netlify

`netlify.toml` at the repository root has the full setup (base `ai-invoice`,
command `npm run build`, publish `out`, Node 20).

1. Push this branch to GitHub.
2. In Netlify: **Add new site → Import an existing project**, choose the
   repository, and pick the `static-demo` branch.
3. Leave the build settings empty. Netlify reads them from `netlify.toml`.
4. Deploy. No environment variables are needed.

Netlify CLI alternative: `netlify deploy --build` (preview) or
`netlify deploy --build --prod`.

## Adding or editing a demo scenario

All scenarios live in **`ai-invoice/src/app/data/demo-scenarios.json`**. Each
entry is one chip on the Upload page:

```jsonc
{
  "id": "unique-id",
  "kind": "document",                 // "document" (Document tab) or "transactions" (Bank Reconciliation tab)
  "label": "Sales invoice (image)",   // chip text
  "prompt": "Read this invoice as Tokyo Consulting Group",
  "company": "Tokyo Consulting Group", // created automatically if it doesn't exist yet
  "file": { "name": "sales2.png", "path": "/samples/sales2.png", "type": "image/png", "size": "38 KB" },
  "steps": ["Uploading...", "Reading text...", "..."],      // shown one by one while it "processes"
  "explanation": "Why the AI classified it this way (typed out in the result).",
  "source": { "file": "/samples/sales2.png", "title": "sales2.png", "page": 1 },
  "result": [ { "class_type": "SalesInvoice", "client_name": { "client_id": null, "name": "..." }, "items": [ ... ] } ]
}
```

1. Put the document in `ai-invoice/public/samples/`.
2. Add an object like the one above. In `result`, use the same field names as
   the original model (`SalesInvoice`, `PurchaseInvoice` or `BankStatement`;
   the client is `client_name: {client_id, name}` and the vendor is
   `firm_name: {vendor_id, name}`; or
   transaction rows with `class_type`, `ref_number`, `payment`, `trans_desc`
   for `kind: "transactions"`). Copy the values from the document. Don't invent
   them.
3. For a spreadsheet source, add a `sheet` object (`columns` and `rows`) so the
   "View source" viewer can show it.
4. Visitors who already have demo data keep their stored copy until they use
   **Reset demo**.

The initial logs and companies come from `demo-seed.json`. Every record in it
is transcribed from a file in `public/samples/`.

## Project layout

```
ai-invoice/                Next.js 15 app (static export)
  public/samples/          sample documents served to visitors
  src/app/<route>/page.js  pages (upload-documents, dashboard, *-logs, ...)
  src/app/demo/            demo backend replacement: api.js (former /api/* calls),
                           store.js (localStorage), scenarios.js
  src/app/components/demo/ scenario picker, source viewer, Demo mode badge
  src/app/data/            demo-scenarios.json, demo-seed.json
netlify.toml
```

The original Flask backend (`invoice-project/`) is still in the `master`
branch history.
