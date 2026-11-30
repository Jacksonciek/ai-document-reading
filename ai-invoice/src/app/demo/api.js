// In-browser replacement for the Flask backend.
//
// Pages used to call `fetch(`${NEXT_PUBLIC_API_HOST}/api/...`)`. They now call
// `demoFetch("/api/...")`, which answers from the local demo store with the same
// JSON shapes the backend returned. Nothing here touches the network.
import { loadState, updateState, nowIso, toUtc } from "./store";

export const DEMO_API_BASE = ""; // kept so URLs read like the original `${apiHost}/api/...`

const LOG_CLASSES = ["SalesInvoice", "PurchaseInvoice", "BankStatement"];
const TRANSACTION_MODELS = ["SalesInvoice", "PurchaseInvoice", "Others"];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = (value) => JSON.parse(JSON.stringify(value));

function respond(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : status === 404 ? "Not Found" : "Error",
    json: async () => clone(body),
    text: async () => JSON.stringify(body),
  };
}

const ok = (message, extra = {}) => respond({ status_code: "INV-000", message, ...extra });
const fail = (message, status = 400) => respond({ status_code: "INV-999", message }, status);

function properCase(name, allowed) {
  return allowed.find((c) => c.toLowerCase() === String(name).toLowerCase()) || null;
}

// --- query helpers -------------------------------------------------------

function companyIdsFromQuery(state, params) {
  const names = params
    .getAll("company_name")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  if (names.length === 0) return null;
  return state.companies
    .filter((c) => names.includes(c.company_name.toLowerCase()))
    .map((c) => c.id);
}

function paginate(rows, params, defaultSort = "updated_at") {
  const sortBy = params.get("sort_by") || defaultSort;
  const order = params.get("sort_order") || "desc";
  const limit = parseInt(params.get("limit") || "10", 10);
  const offset = parseInt(params.get("offset") || "0", 10);
  const sorted = [...rows].sort((a, b) => {
    const av = a[sortBy] ?? "";
    const bv = b[sortBy] ?? "";
    if (av === bv) return 0;
    const cmp = av > bv ? 1 : -1;
    return order === "desc" ? -cmp : cmp;
  });
  return { total_count: rows.length, data: sorted.slice(offset, offset + limit) };
}

function filterRows(state, rows, params) {
  let out = rows.filter((r) => !r.deleted_at);
  const companyIds = companyIdsFromQuery(state, params);
  if (companyIds) out = out.filter((r) => companyIds.includes(r.company_id));
  const status = params.get("status");
  if (status && status !== "all") out = out.filter((r) => r.status === status);
  return out;
}

function inDateRange(value, start, end) {
  if (!value) return false;
  const d = String(value).slice(0, 10);
  return (!start || d >= start) && (!end || d <= end);
}

// --- handlers --------------------------------------------------------------

function getCompanies(state, params) {
  return ok("Successfully fetched companies", paginate(state.companies, params));
}

function createCompany(body) {
  const name = String(body.company_name || "").trim();
  if (!name) return fail("company_name is required");
  return updateState((state) => {
    if (state.companies.some((c) => c.company_name.toLowerCase() === name.toLowerCase())) {
      return fail("Company already exists", 409);
    }
    const ts = nowIso();
    const company = {
      id: Math.max(0, ...state.companies.map((c) => c.id)) + 1,
      company_name: name,
      company_desc: String(body.company_desc || "").trim(),
      created_at: ts,
      updated_at: ts,
    };
    state.companies.push(company);
    return ok("Company created", { data: company });
  });
}

function updateCompany(id, body) {
  return updateState((state) => {
    const company = state.companies.find((c) => c.id === id);
    if (!company) return fail("Company not found", 404);
    if (body.company_name !== undefined) company.company_name = String(body.company_name).trim();
    if (body.company_desc !== undefined) company.company_desc = String(body.company_desc).trim();
    company.updated_at = nowIso();
    return ok("Company updated", { data: company });
  });
}

function getLogs(state, cls, params, { acceptedOnly = false } = {}) {
  let rows = filterRows(state, state.logs[cls] || [], params);
  if (acceptedOnly) rows = rows.filter((r) => r.status === "accepted");
  return ok("Successfully fetched data", paginate(rows, params));
}

function updateStatus(cls, body) {
  const ids = body.selected_docs || [];
  const status = String(body.status || "").toLowerCase();
  if (!ids.length || !status) return fail("Both 'selected_docs' and 'status' must be provided");
  if (!["pending", "accepted", "rejected"].includes(status)) return fail(`Invalid status '${status}'`);
  return updateState((state) => {
    const ts = nowIso();
    for (const doc of state.logs[cls]) {
      if (ids.includes(doc.id)) {
        doc.status = status;
        doc.updated_at = ts;
      }
    }
    return ok("Successfully updated document(s)");
  });
}

function updateLog(cls, id, body) {
  return updateState((state) => {
    const doc = state.logs[cls].find((d) => d.id === id);
    if (!doc) return fail("Document not found", 404);
    const { id: _ignored, company_id: _company, ...changes } = body;
    for (const key of ["invoice_date", "due_date", "statement_period_start", "statement_period_end"]) {
      if (key in changes) changes[key] = toUtc(changes[key]);
    }
    if (Array.isArray(changes.transactions)) {
      changes.transactions = changes.transactions.map((t) => ({ ...t, date: toUtc(t.date) }));
    }
    Object.assign(doc, changes, { updated_at: nowIso() });
    return respond(clone(doc));
  });
}

function updateLogClass(cls, id, body) {
  const target = properCase(body.new_class, LOG_CLASSES);
  if (!target) return fail("'new_class' is required");
  return updateState((state) => {
    const index = state.logs[cls].findIndex((d) => d.id === id);
    if (index === -1) return fail("Document not found", 404);
    const [doc] = state.logs[cls].splice(index, 1);
    Object.assign(doc, { class_type: target, status: "pending", updated_at: nowIso() });
    state.logs[target].push(doc);
    return ok(`Moved document to ${target}`, { data: doc });
  });
}

function getTransactions(state, model, params) {
  const rows = filterRows(state, state.transactions[model] || [], params);
  return ok("Successfully fetched data", paginate(rows, params));
}

function getDashboard(state, params) {
  const companyIds = companyIdsFromQuery(state, params);
  const result = {
    total_all: 0,
    total_pending: 0,
    total_accepted: 0,
    total_rejected: 0,
    by_type: {},
  };
  const combined = [];
  for (const cls of LOG_CLASSES) {
    let rows = (state.logs[cls] || []).filter((r) => !r.deleted_at);
    if (companyIds) rows = rows.filter((r) => companyIds.includes(r.company_id));
    const count = (s) => rows.filter((r) => r.status === s).length;
    const entry = { total: rows.length, pending: count("pending"), accepted: count("accepted"), rejected: count("rejected") };
    result.by_type[cls] = entry;
    result.total_all += entry.total;
    result.total_pending += entry.pending;
    result.total_accepted += entry.accepted;
    result.total_rejected += entry.rejected;
    rows.forEach((r) => combined.push({ ...r, document_type: cls }));
  }
  combined.sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
  result.latest_updates = [];
  result.five_latest_updates = combined.slice(0, 5);
  return ok("Dashboard data retrieved", { data: result });
}

function getTasks(state, params) {
  let rows = state.tasks;
  const companyIds = companyIdsFromQuery(state, params);
  if (companyIds) rows = rows.filter((t) => companyIds.includes(t.task.company_id));
  const status = params.get("status");
  if (status) rows = rows.filter((t) => t.task.status === status);
  const flat = rows.map((t) => ({ ...t, created_at: t.task.created_at }));
  const page = paginate(flat, params, "created_at");
  page.data = page.data.map(({ created_at: _c, ...t }) => t);
  return ok("Successfully fetched background tasks", page);
}

function getJournal(state, cls, params) {
  const target = properCase(cls, LOG_CLASSES) || "SalesInvoice";
  const start = params.get("start_date");
  const end = params.get("end_date");
  const field = params.get("time_field") || "invoice_date";
  const rows = (state.logs[target] || []).filter((r) => inDateRange(r[field], start, end));
  return ok("Successfully fetched filtered invoices", { data: rows });
}

async function exportExcel(state, kind, params) {
  const XLSX = await import("xlsx");
  const start = params.get("start_date");
  const end = params.get("end_date");
  const byUpload = params.get("time_field") === "created_at";
  const companyIds = companyIdsFromQuery(state, params);
  const companyName = (id) => state.companies.find((c) => c.id === id)?.company_name || "";
  const keep = (doc, dateField) =>
    !doc.deleted_at &&
    (!companyIds || companyIds.includes(doc.company_id)) &&
    inDateRange(byUpload ? doc.created_at : doc[dateField], start, end);

  let rows = [];
  let fileName = "export.xlsx";
  if (kind === "sales_invoices" || kind === "purchase_invoices") {
    const cls = kind === "sales_invoices" ? "SalesInvoice" : "PurchaseInvoice";
    fileName = `${kind}.xlsx`;
    for (const doc of state.logs[cls].filter((d) => keep(d, "invoice_date"))) {
      const taxTotal = (doc.tax || []).reduce((sum, t) => sum + (parseFloat(t.tax_amount) || 0), 0);
      for (const item of doc.items || []) {
        rows.push({
          company: companyName(doc.company_id),
          status: doc.status,
          invoice_number: doc.invoice_number,
          invoice_date: String(doc.invoice_date || "").slice(0, 10),
          due_date: String(doc.due_date || "").slice(0, 10),
          [cls === "SalesInvoice" ? "client_name" : "vendor_name"]: (cls === "SalesInvoice" ? doc.client_name : doc.firm_name)?.name ?? null,
          item_name: item.item_name,
          item_qty: item.item_qty,
          unit_item_price: Number(item.unit_item_price),
          tax_total: taxTotal,
          total_invoice: Number(doc.total_invoice),
          currency: doc.currency,
        });
      }
    }
  } else if (kind === "bank_statements") {
    fileName = "bank_statements.xlsx";
    for (const doc of state.logs.BankStatement.filter((d) => !d.deleted_at && (!companyIds || companyIds.includes(d.company_id)))) {
      for (const t of doc.transactions || []) {
        if (!inDateRange(byUpload ? doc.created_at : t.date, start, end)) continue;
        rows.push({
          company: companyName(doc.company_id),
          status: doc.status,
          account_holder: doc.account_holder,
          account_number: doc.account_number,
          transaction_date: String(t.date || "").slice(0, 10),
          description: t.description,
          debit: t.debit,
          credit: t.credit,
          balance: t.balance,
          currency: doc.currency,
        });
      }
    }
  } else {
    return fail("Unknown export type", 404);
  }

  const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ info: "No documents in the selected date range" }]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Export");
  const bytes = XLSX.write(book, { bookType: "xlsx", type: "array" });
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  return ok(`Exported ${rows.length} rows (demo: generated in your browser)`, {
    url: URL.createObjectURL(blob),
    file_name: fileName,
  });
}

// --- router ----------------------------------------------------------------

export async function demoFetch(input, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const url = new URL(String(input), "http://demo.local");
  const path = url.pathname.replace(/^.*?\/api\/?/, "").replace(/\/$/, "");
  const parts = path.split("/").filter(Boolean);
  const params = url.searchParams;
  let body = {};
  if (options.body && typeof options.body === "string") {
    try {
      body = JSON.parse(options.body);
    } catch {
      body = {};
    }
  }

  await wait(200 + Math.random() * 250); // feel like a network round trip
  const state = loadState();

  try {
    // /api/company, /api/company/<id>
    if (parts[0] === "company") {
      if (parts.length === 1 && method === "GET") return getCompanies(state, params);
      if (parts.length === 1 && method === "POST") return createCompany(body);
      if (parts.length === 2 && method === "PUT") return updateCompany(parseInt(parts[1], 10), body);
    }
    // /api/logs/<cls>
    if (parts[0] === "logs" && parts.length === 2) {
      const cls = properCase(parts[1], LOG_CLASSES);
      if (cls) return getLogs(state, cls, params);
    }
    if (parts[0] === "dashboard" && parts[1] === "overview") return getDashboard(state, params);
    if (parts[0] === "upload" && parts[1] === "tasks") return getTasks(state, params);
    if (parts[0] === "export" && parts.length === 2) return exportExcel(state, parts[1], params);

    // /api/<cls>/update/status, /api/<cls>/log/<id>/update, /api/<cls>/log/<id>/update-class
    const cls = properCase(parts[0], LOG_CLASSES);
    if (cls && parts[1] === "update" && parts[2] === "status" && method === "PUT") return updateStatus(cls, body);
    if (cls && parts[1] === "log" && parts[3] === "update" && method === "PUT") return updateLog(cls, parts[2], body);
    if (cls && parts[1] === "log" && parts[3] === "update-class" && method === "PUT") return updateLogClass(cls, parts[2], body);

    // /api/<model>/transactions
    if (parts[1] === "transactions" && parts.length === 2) {
      const model = properCase(parts[0], TRANSACTION_MODELS);
      if (model) return getTransactions(state, model, params);
    }
    // /api/<doctype>/journal
    if (parts[1] === "journal") return getJournal(state, parts[0], params);
    // /api/<cls> (accepted documents)
    if (cls && parts.length === 1) return getLogs(state, cls, params, { acceptedOnly: true });
  } catch (err) {
    console.error("[demo api]", err);
    return fail(err.message || "Demo error", 500);
  }

  return fail(`Demo mode: no handler for ${method} /api/${path}`, 404);
}
