# AI Document Reading | Jacksonciek

**Live demo:** https://ai-document-reading-jacksonciek.netlify.app

## What it is

AI Document Reading is a document-processing assistant for accounting teams.
It takes the paperwork a finance team handles every day (sales invoices,
purchase invoices, bank statements, and spreadsheets of bank mutations) and
turns it into structured, reviewable records.

What sets it apart is that it reads every document **from the point of view of
the selected company**, the way an accountant would. The same invoice is a
*Sales Invoice* for the company that issued it and a *Purchase Invoice* for the
company that has to pay it. The AI makes that call from who the sender and the
recipient are, not from the word "Invoice" in the title. It then extracts the
fields an accountant needs:

- invoice number, dates and client or vendor
- line items and tax (for example Indonesian PPN 11%)
- totals and currency
- for bank statements: account details, the statement period, and every
  transaction with its running balance

Every result goes into a review queue. A person accepts it, rejects it, or
corrects it before it counts.

## The original product vs. this demo

- **Original:** documents are sent to the OpenAI API (GPT-4.1 mini with
  structured tool calling, plus OCR for scanned pages and handwritten notes).
  A backend stores the results, and the app syncs approved documents to an
  accounting ERP.
- **This demo:** a public, static version. Visitors don't need an account or
  an API key, and they can't upload their own files. They pick from prepared
  sample documents. The AI results were prepared in advance from those real
  files, so every number on screen matches the source document. Changes are
  saved in the visitor's browser and can be reset at any time.

## Demo flow (step by step)

### 0. Guided tour
Every time the site is opened or refreshed, a 10-step guided tour starts automatically. Each **Next**
opens the page being explained and spotlights the part it talks about, with a
short explanation next to it:

1. welcome
2. sample cards (Upload page)
3. Document / Bank Reconciliation tabs
4. the AI result and **View source**
5. Accept / Reject in the Sales Invoice logs
6. a log row: details, and edit-and-resubmit
7. Dashboard totals
8. Export options
9. Companies
10. the **Demo mode** badge

You can use Back, Skip or the arrow keys. The animated **Demo mode** badge in
the bottom-left corner replays the tour (**How to use**) and resets the demo.
Every page shows the headline "AI Document Reading | Jacksonciek" and the
copyright footer.

### 1. Pick a sample document (Upload page)
The home page is the Upload page. It has two tabs:

- **Document:** invoices and bank statements (images and PDFs)
- **Bank Reconciliation:** an Excel file of bank mutations

Instead of a drag-and-drop area there are sample cards. Each card shows the
document and the company it is read for. Clicking a card selects that company
and starts processing. The upload field stays visible but is turned off in
demo mode.

| Sample | Read as | Result |
|---|---|---|
| Sales invoice (image) | Tokyo Consulting Group | **Sales Invoice** TCG-S-2025-002, 2 items, 10% tax, total USD 8,250.00 |
| Purchase invoice (image) | Tokyo Consulting Group | **Purchase Invoice** CTS-PI-2025-011 from CreativeTech Supplies Ltd., 3 items, 7% tax, total USD 2,851.55 |
| Bank statement (PDF) | Tokyo Consulting Group | **Bank Statement** for John Doe, May 2025, 10 transactions, opening USD 5,000.00, closing USD -433.18 |
| Indonesian invoice with PPN (PDF) | PT Inovasi Teknologi AI | **Sales Invoice** INV-2025-0420 to PT PLN Icon Plus, PPN 11%, total IDR 22,200,000 |
| Same invoice, other company's view | Horizon Marketing Ltd. | The same TCG-S-2025-002 invoice, now classified as a **Purchase Invoice**, because Horizon is the recipient |
| Bank mutation reconciliation (Excel, Bank Reconciliation tab) | Tokyo Consulting Group | 7 rows matched to invoice references: 4 outgoing payments for CTS-PI-2025-011 and 3 incoming payments for TCG-S-2025-002 |

**Best order to present it:** Sales invoice → Same invoice, other company's
view (this shows the company point-of-view logic) → Indonesian invoice with
PPN → Bank reconciliation (its references match the first two invoices).

### 2. Watch it process
A progress bar and a live list of steps show what the AI is doing:

1. upload
2. read the text (including handwritten notes)
3. decide who issued the document and who receives it
4. extract the fields

### 3. Read the result
When processing finishes, the page shows:

- **Processed Documents:** a card for each document that was found, with its
  type and number.
- **AI result:** a short explanation of *why* the document got its type, typed
  out like a chat reply. For example: "Tokyo Consulting Group appears in the
  'From' block, so it is the issuer: SalesInvoice."
- **Extracted fields:** party, invoice number, dates, line items, tax and total.
  Bank statements show their transaction table. The reconciliation shows
  each row and its classification.
- **View source:** opens the original file (image, PDF or spreadsheet) in a
  viewer, so the visitor can check the extracted values against the document.

From here, **Upload More** goes back to the sample cards (unused samples are
shown first) and **Go to Logs** opens the review area.

### 4. Review in the Documents logs
The sidebar menu (top-left) has **Documents → Sales Invoice / Purchase Invoice
/ Bank Statement / Sales Transactions / Purchase Transactions / Other
Transactions**.

- New documents arrive with status **Pending**. Each list already holds a few
  earlier documents, so it doesn't start empty.
- Tick one or more rows and click **Accept** or **Reject**. You can filter by
  status and by company.
- A **rejected** invoice can be corrected with the edit button, which opens a
  form with the extracted fields, items, taxes and other costs. Submitting it
  sends the document back to Pending.
- The expand button shows the full details. The source document opens in a
  new tab.
- The transaction pages list the rows classified in the Bank Reconciliation
  step.

### 5. Dashboard
**Dashboard** summarises every document: totals, accepted, pending, rejected,
documents by type, status distribution, and the latest updates. The numbers
change as documents are processed and reviewed.

### 6. Export to Excel
**Export File:** choose Sales Invoice, Purchase Invoice or Bank Statements,
optionally a company, and a date range. You can filter by document date or by
upload date. Try 05/01/2025 – 05/31/2025. **Generate Excel** downloads a
spreadsheet with one row per line item (or per bank transaction).

### 7. Companies
**Company → Create Company / List Company:** add a company with a description,
or edit an existing one. In the real product, this description is given to the
AI so it knows which business it is reading for.

### 8. Reset
The **Demo mode** badge (bottom-left) explains the demo and has **Reset demo**,
which restores the original sample data.

## Highlights for a portfolio description

- AI document understanding for accounting: classification plus structured
  extraction from images, PDFs and spreadsheets.
- Point-of-view classification: the same document is classified differently
  depending on which company is reading it.
- Handles Indonesian business documents (Rupiah, PPN 11%) as well as English
  and USD invoices.
- Human-in-the-loop review: accept, reject, and correct-and-resubmit.
- Bank reconciliation: bank mutations matched to invoice references.
- Dashboard analytics and Excel reporting.
- Guided, interactive public demo with a page-by-page guided tour on every visit and
  a source-document viewer. No sign-up or API key needed.
