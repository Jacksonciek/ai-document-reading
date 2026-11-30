// Runs a guided demo scenario: stores its pre-computed AI result exactly where the
// original backend would have stored the GPT output (logs or transactions, plus an
// upload task), so the rest of the app (logs, dashboard, export) picks it up.
import data from "@/data/demo-scenarios.json";
import { updateState, newId, nowIso, loadState } from "./store";

export const scenarios = data.scenarios;

export function getScenario(id) {
  return scenarios.find((s) => s.id === id) || null;
}

export function findCompany(name) {
  return loadState().companies.find((c) => c.company_name.toLowerCase() === name.toLowerCase()) || null;
}

/**
 * Make sure the scenario's company exists (it may have been renamed by the visitor)
 * and return it in the shape the company picker uses.
 */
export function ensureScenarioCompany(scenario) {
  const existing = findCompany(scenario.company);
  if (existing) return existing;
  return updateState((state) => {
    const ts = nowIso();
    const company = {
      id: Math.max(0, ...state.companies.map((c) => c.id)) + 1,
      company_name: scenario.company,
      company_desc: "Demo company",
      created_at: ts,
      updated_at: ts,
    };
    state.companies.push(company);
    return company;
  });
}

const withTime = (value) => (value && value.length === 10 ? `${value}T00:00:00` : value);

export function runScenario(id) {
  const scenario = getScenario(id);
  if (!scenario) throw new Error(`Unknown demo scenario: ${id}`);
  const company = ensureScenarioCompany(scenario);

  return updateState((state) => {
    const ts = nowIso();
    const created = [];

    if (scenario.kind === "transactions") {
      for (const row of scenario.result) {
        const model = row.class_type === "SalesInvoice" || row.class_type === "PurchaseInvoice" ? row.class_type : "Others";
        const { row: _row, ...fields } = row;
        const record = {
          ...fields,
          id: newId("trx"),
          company_id: company.id,
          cloud_url: scenario.source.file,
          payment_remaining: null,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };
        state.transactions[model].push(record);
        created.push(record);
      }
    } else {
      for (const doc of scenario.result) {
        const record = {
          ...JSON.parse(JSON.stringify(doc)),
          id: newId("log"),
          company_id: company.id,
          status: "pending",
          cloud_url: scenario.source.file,
          invoice_date: withTime(doc.invoice_date),
          due_date: withTime(doc.due_date),
          statement_period_start: withTime(doc.statement_period_start),
          statement_period_end: withTime(doc.statement_period_end),
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };
        if (record.transactions) {
          record.transactions = record.transactions.map((t) => ({ ...t, date: withTime(t.date) }));
        }
        // keep only fields that belong to this document type
        for (const key of ["invoice_date", "due_date", "statement_period_start", "statement_period_end"]) {
          if (record[key] === undefined) delete record[key];
        }
        state.logs[doc.class_type].push(record);
        created.push(record);
      }
    }

    state.tasks.push({
      task: {
        id: newId("task"),
        task_type: scenario.kind === "transactions" ? "transaction_upload" : "file_upload",
        status: "completed",
        company_id: company.id,
        file_name: scenario.file.name,
        total_files: 1,
        processed_files: 1,
        progress: 100.0,
        created_at: ts,
      },
      documents: [
        {
          id: newId("up"),
          filename: scenario.file.name,
          document_class: scenario.kind === "transactions" ? "Transactions" : scenario.result.map((d) => d.class_type).join(", "),
          status: "success",
          error_message: null,
        },
      ],
    });

    return { scenario, company, documents: created };
  });
}

/** Scenario ids the visitor already ran in this browser (for "show unused first"). */
const USED_KEY = "ai-document-reading-demo-used";
export function getUsedScenarioIds() {
  try {
    return JSON.parse(window.localStorage.getItem(USED_KEY) || "[]");
  } catch {
    return [];
  }
}
export function markScenarioUsed(id) {
  try {
    const used = new Set(getUsedScenarioIds());
    used.add(id);
    window.localStorage.setItem(USED_KEY, JSON.stringify([...used]));
  } catch {
    // ignore
  }
}
export function clearUsedScenarios() {
  try {
    window.localStorage.removeItem(USED_KEY);
  } catch {
    // ignore
  }
}
