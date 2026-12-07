"use strict";

/**
 * TEMPORARY SAMPLE DATA: copy public content from the live site into the local database.
 * Replace it later with a real database snapshot (npm run db:import).
 *
 * Read-only on the live site: only public GET endpoints, one request at a time, no login.
 * Not copied on purpose: users, roles, permissions, contact messages, audit logs, routes,
 * and visitor tracking (news reads with IP addresses, reactions, feedback).
 *
 * Usage (from backend/):
 *   node scripts/import-from-live.js --dry-run   # report what would be imported
 *   node scripts/import-from-live.js             # import records + download files
 *   node scripts/import-from-live.js --no-files  # import records only
 * Env: LIVE_BASE (default https://www.mom.gov.et)
 */

const fs = require("fs");
const path = require("path");
const db = require("../models");

const { sequelize } = db;
const LIVE_BASE = (process.env.LIVE_BASE || "https://www.mom.gov.et").replace(/\/$/, "");
const DRY = process.argv.includes("--dry-run");
const NO_FILES = process.argv.includes("--no-files");
const BACKEND_ROOT = path.join(__dirname, "..");
const RAW_DIR = path.join(BACKEND_ROOT, "tmp", "live-import");

/* Public list endpoints, in app.js order. Personal or system data is left out. */
const ENDPOINTS = [
  "attachments",
  "tags", "news",
  "services",
  "backgrounds", "leadership", "strategy",
  "federal-office", "region", "regional-offices",
  "tenders", "vacancies",
  "social-media", "footer",
  "cards", "sliders", "partners",
  "gamestones", "resources", "snapshots",
  "petroleum-objectives", "petroleum-processes", "petroleum-regulation-processes",
  "mining-application-processes", "mining-regulation-processes",
  "asm", "investigate-ethiopia",
  "event-categories", "events",
];

/* Never written locally, even when nested inside a response. */
const SKIP_MODELS = new Set([
  "User", "UserType", "Role", "Permission", "RolePermission", "UserRole",
  "Message", "AuditLog", "Notification", "Route", "RouteTranslation",
  // visitor tracking (IP addresses, reactions): personal data, not sample content
  "NewsRead", "NewsReaction", "NewsFeedback",
]);

/* Keys dropped from the saved raw responses: visitor IPs and tracking. */
const PRIVATE_KEYS = new Set(["ip_address", "reads", "reactions", "feedbacks", "user_agent", "session_id"]);
const scrub = (k, v) => (PRIVATE_KEYS.has(k) ? undefined : v);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(urlPath) {
  const url = `${LIVE_BASE}/api/${urlPath}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 3) throw new Error(`${url}: ${err.message}`);
      await sleep(1000 * attempt);
    }
  }
}

/** First array of records in a response: data, attachments, data.rows, ... */
function extractRecords(body) {
  if (Array.isArray(body)) return body;
  for (const key of ["data", "attachments", "items", "rows", "results"]) {
    const v = body?.[key];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") {
      const inner = extractRecords(v);
      if (inner.length) return inner;
      return [v];
    }
  }
  return [];
}

/** The model whose primary key is in the record and whose columns overlap it most. */
function findModel(record) {
  let best = null;
  let bestScore = 0;
  for (const model of Object.values(db)) {
    if (!model?.rawAttributes || !model.primaryKeyAttribute) continue;
    if (!(model.primaryKeyAttribute in record)) continue;
    const score = Object.keys(record).filter((k) => k in model.rawAttributes).length;
    if (score > bestScore) {
      best = model;
      bestScore = score;
    }
  }
  return best;
}

function pickColumns(model, obj) {
  const out = {};
  for (const [key, attr] of Object.entries(model.rawAttributes)) {
    if (!(key in obj)) continue;
    let v = obj[key];
    if (v && typeof v === "object" && !Array.isArray(v) && !attr.type?.key?.startsWith("JSON")) continue;
    out[key] = v;
  }
  return out;
}

const stats = {};
const seen = new Set();
const attachments = new Map();

/** Upsert obj as model, its belongsTo parents first, then its children. */
async function saveGraph(model, obj, t) {
  if (!obj || typeof obj !== "object" || SKIP_MODELS.has(model.name)) return;
  const pk = obj[model.primaryKeyAttribute];
  if (!pk) return;
  const key = `${model.name}:${pk}`;
  if (seen.has(key)) return;
  seen.add(key);

  const assocs = Object.values(model.associations || {});

  for (const a of assocs) {
    if (a.associationType !== "BelongsTo") continue;
    const nested = obj[a.as];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) await saveGraph(a.target, nested, t);
  }

  const values = pickColumns(model, obj);
  if (model.name === "Attachment") attachments.set(pk, values);
  stats[model.name] = (stats[model.name] || 0) + 1;
  if (!DRY) await model.upsert(values, { transaction: t, hooks: false, validate: false });

  for (const a of assocs) {
    if (a.associationType === "BelongsTo") continue;
    const nested = obj[a.as];
    if (!nested) continue;
    const list = Array.isArray(nested) ? nested : [nested];
    for (const child of list) {
      await saveGraph(a.target, child, t);
      if (a.associationType === "BelongsToMany" && a.through?.model && !DRY) {
        const through = child[a.through.model.name] || {};
        const row = { ...pickColumns(a.through.model, through), [a.foreignKey]: pk, [a.otherKey]: child[a.target.primaryKeyAttribute] };
        await a.through.model.upsert(row, { transaction: t, hooks: false, validate: false }).catch(() => {});
      }
    }
  }
}

async function importEndpoint(name) {
  const body = await getJson(name);
  fs.writeFileSync(path.join(RAW_DIR, `${name}.json`), JSON.stringify(body, scrub, 2));
  const records = extractRecords(body);
  if (!records.length) return { name, count: 0, model: "-" };
  const model = findModel(records[0]);
  if (!model) return { name, count: records.length, model: "no match" };
  let failed = 0;
  for (const rec of records) {
    try {
      if (DRY) {
        await saveGraph(model, rec, null);
      } else {
        await sequelize.transaction(async (t) => {
          // Local-only: allow rows whose parents (e.g. users) were not copied.
          await sequelize.query("SET LOCAL session_replication_role = replica", { transaction: t });
          await saveGraph(model, rec, t);
        });
      }
    } catch (err) {
      failed++;
      console.warn(`  ! ${name} ${rec[model.primaryKeyAttribute]}: ${err.message}`);
    }
  }
  return { name, count: records.length, model: model.name, failed };
}

async function download(rel) {
  if (!rel || typeof rel !== "string") return "skip";
  const clean = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!clean.startsWith("uploads/")) return "skip";
  const dest = path.join(BACKEND_ROOT, clean);
  if (!dest.startsWith(path.join(BACKEND_ROOT, "uploads"))) return "skip";
  if (fs.existsSync(dest)) return "exists";
  const res = await fetch(`${LIVE_BASE}/${clean.split("/").map(encodeURIComponent).join("/")}`);
  if (!res.ok) return `HTTP ${res.status}`;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  return "ok";
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  console.log(`${DRY ? "DRY RUN: " : ""}importing public content from ${LIVE_BASE}\n`);

  for (const name of ENDPOINTS) {
    try {
      const r = await importEndpoint(name);
      console.log(`${name.padEnd(32)} ${String(r.count).padStart(4)} → ${r.model}${r.failed ? `  (${r.failed} failed)` : ""}`);
    } catch (err) {
      console.log(`${name.padEnd(32)}  skipped: ${err.message}`);
    }
    await sleep(300);
  }

  console.log("\nRows by table:");
  for (const [m, n] of Object.entries(stats).sort()) console.log(`  ${m.padEnd(34)} ${n}`);

  if (DRY || NO_FILES) {
    console.log(`\nFiles: ${attachments.size} attachments ${DRY ? "would be" : "not"} downloaded.`);
  } else {
    console.log(`\nDownloading files for ${attachments.size} attachments...`);
    const tally = {};
    for (const a of attachments.values()) {
      for (const field of ["file_path", "file_path_thumb", "file_path_medium", "file_path_large"]) {
        let r;
        try { r = await download(a[field]); } catch (err) { r = "error"; }
        tally[r] = (tally[r] || 0) + 1;
        if (r === "ok") await sleep(100);
      }
    }
    console.log("  ", tally);
  }
  console.log(`\nRaw responses saved in ${path.relative(BACKEND_ROOT, RAW_DIR)}/`);
  await sequelize.close();
}

main().catch(async (err) => {
  console.error(err);
  await sequelize.close().catch(() => {});
  process.exit(1);
});
