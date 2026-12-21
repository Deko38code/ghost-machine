#!/usr/bin/env node
/**
 * amazon-campaign.cjs — add / update / remove an Amazon Associates campaign in the
 * shared network-ad feed (network_campaigns) that powers /api/public/cards.
 *
 * The affiliate tag goes LAST in the URL so nothing upstream strips it.
 * Every run is idempotent: the row is keyed by event_key.
 *
 *   node scripts/amazon-campaign.cjs --tag yourtag-20 --asin B0XXXXXXXX
 *   node scripts/amazon-campaign.cjs --tag yourtag-20 --href https://www.amazon.com/stores/page/XXXX
 *   node scripts/amazon-campaign.cjs --tag yourtag-20 --asin B0XXXXXXXX --image 'https://m.media-amazon.com/images/I/....jpg' --dry-run
 *   node scripts/amazon-campaign.cjs --list
 *   node scripts/amazon-campaign.cjs --disable amazon-gear
 */
"use strict";

// node:sqlite prints an ExperimentalWarning on every run; keep the CLI output readable
// while still surfacing anything else Node wants to warn about.
process.removeAllListeners("warning");
process.on("warning", (w) => {
  if (w.name === "ExperimentalWarning" && /SQLite/i.test(w.message)) return;
  console.warn(`${w.name}: ${w.message}`);
});

const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH = "/home/ghost/rent-my-trailer/server/rentmytrailer.db";
const AMAZON_HOSTS = new Set([
  "amazon.com", "www.amazon.com", "smile.amazon.com",
  "amazon.co.uk", "www.amazon.co.uk", "amazon.ca", "www.amazon.ca",
]);
// Fixed SiteStripe creative CDNs. Kept in sync with NETWORK_AD_IMAGE_HOSTS in server.js.
const IMAGE_HOSTS = new Set([
  "m.media-amazon.com", "ws-na.amazon-adsystem.com", "images-na.ssl-images-amazon.com",
]);

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (key === "dryRun" || key === "list" || key === "help") { out[key] = true; continue; }
    const val = argv[i + 1];
    if (val === undefined || val.startsWith("--")) { out[key] = true; continue; }
    out[key] = val;
    i++;
  }
  return out;
}

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

function validTag(tag) {
  // Associates tags look like name-20 / name-21 / name-1a; reject anything else.
  return typeof tag === "string" && /^[A-Za-z0-9][A-Za-z0-9-]{1,28}-(?:20|21|22|[0-9a-z]{2})$/i.test(tag);
}

function buildHref({ tag, asin, href }) {
  let url;
  if (href) {
    try { url = new URL(href); } catch { fail(`--href is not a URL: ${href}`); }
    if (url.protocol !== "https:") fail("--href must be https");
    if (!AMAZON_HOSTS.has(url.hostname)) fail(`--href host must be an Amazon storefront, got ${url.hostname}`);
  } else if (asin) {
    if (!/^[A-Z0-9]{10}$/.test(String(asin).toUpperCase())) fail(`--asin must be 10 chars (A-Z0-9), got ${asin}`);
    url = new URL(`https://www.amazon.com/dp/${String(asin).toUpperCase()}`);
  } else {
    fail("need --asin <ASIN> or --href <amazon url>");
  }
  // Tag last, always. Overwrite any existing tag so the ID can never go stale.
  url.searchParams.delete("tag");
  url.searchParams.set("tag", tag);
  return url.href;
}

function checkImage(image) {
  if (!image) return "";
  let u;
  try { u = new URL(image); } catch { fail(`--image is not a URL: ${image}`); }
  if (u.protocol !== "https:") fail("--image must be https");
  if (u.port) fail("--image must not carry a port");
  if (u.username || u.password) fail("--image must not carry credentials");
  if (IMAGE_HOSTS.has(u.hostname)) return image; // proxied + archived by the app
  console.warn(`WARN: ${u.hostname} is not an approved creative CDN — it will load directly and will NOT be archived.`);
  return image;
}

function openDb() {
  if (!fs.existsSync(DB_PATH)) fail(`database not found: ${DB_PATH}`);
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA busy_timeout = 5000");
  return db;
}

function list(db) {
  const rows = db.prepare(
    "SELECT id, event_key, source, title, status, href FROM network_campaigns WHERE source='amazon' ORDER BY id DESC"
  ).all();
  if (!rows.length) { console.log("no amazon campaigns yet"); return; }
  for (const r of rows) {
    console.log(`#${r.id}  [${r.status}]  ${r.event_key}\n     ${r.title}\n     ${r.href}`);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
    return;
  }
  const db = openDb();

  if (args.list) { list(db); return; }

  if (args.disable) {
    const key = String(args.disable);
    const row = db.prepare("SELECT id,title,status FROM network_campaigns WHERE event_key=?").get(key);
    if (!row) fail(`no campaign with event_key=${key}`);
    if (args.dryRun) { console.log(`DRY RUN: would set #${row.id} (${row.title}) status=disabled`); return; }
    db.prepare("UPDATE network_campaigns SET status='disabled', updated_on=datetime('now') WHERE event_key=?").run(key);
    console.log(`disabled #${row.id} ${row.title}`);
    return;
  }

  const tag = String(args.tag || "");
  if (!validTag(tag)) fail(`--tag "${tag}" does not look like an Associates tag (expected e.g. yoursite-20)`);
  const href = buildHref({ tag, asin: args.asin, href: args.href });
  const image = checkImage(args.image);

  const eventKey = String(args.key || `amazon-${args.asin ? String(args.asin).toUpperCase() : "store"}`);
  const title = String(args.title || "Amazon · Gear");
  const headline = String(args.headline || "Gear that actually lasts");
  const support = String(args.support || "Picked and tested. Same price you pay anyway.");
  const cta = String(args.cta || "SHOP ON AMAZON");

  const existing = db.prepare("SELECT id, href, image, status FROM network_campaigns WHERE event_key=?").get(eventKey);

  if (args.dryRun) {
    console.log("DRY RUN — nothing written\n");
    console.log(`  event_key : ${eventKey}`);
    console.log(`  action    : ${existing ? `update #${existing.id}` : "insert"}`);
    console.log(`  title     : ${title}`);
    console.log(`  headline  : ${headline}`);
    console.log(`  support   : ${support}`);
    console.log(`  cta       : ${cta}`);
    console.log(`  href      : ${href}`);
    console.log(`  image     : ${image || "(none — card falls back to poster)"}`);
    console.log(`  tag last  : ${href.endsWith(`tag=${tag}`) ? "yes" : "NO — PROBLEM"}`);
    return;
  }

  // Back up before the first write of the session.
  const stamp = new Date().toISOString().replace(/[:.]/g, "").replace("Z", "Z");
  const backup = `${DB_PATH}.bak-amazon-${stamp}`;
  fs.copyFileSync(DB_PATH, backup);
  console.log(`backup: ${backup}`);

  if (existing) {
    db.prepare(`UPDATE network_campaigns
                   SET title=?, headline=?, support=?, image=?, href=?, cta=?, status='active',
                       updated_on=datetime('now')
                 WHERE event_key=?`)
      .run(title, headline, support, image, href, cta, eventKey);
    console.log(`updated #${existing.id} ${eventKey}`);
  } else {
    const r = db.prepare(`INSERT INTO network_campaigns (event_key,source,title,headline,support,image,href,cta,status)
                          VALUES (?,?,?,?,?,?,?,?,'active')`)
      .run(eventKey, "amazon", title, headline, support, image, href, cta);
    console.log(`inserted #${r.lastInsertRowid} ${eventKey}`);
  }

  const saved = db.prepare("SELECT id,status,href FROM network_campaigns WHERE event_key=?").get(eventKey);
  console.log(`live: #${saved.id} [${saved.status}] ${saved.href}`);
}

main();
