'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.PARTMATCH_DATA || path.join(__dirname, '..', 'data');

const COLLECTIONS = ['cases', 'boards', 'gpus', 'coolers', 'psus', 'offers', 'harvestLog'];
const cache = new Map();

function file(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function load(name) {
  if (cache.has(name)) return cache.get(name);
  let rows = [];
  try {
    const raw = fs.readFileSync(file(name), 'utf8');
    const parsed = JSON.parse(raw);
    rows = Array.isArray(parsed) ? parsed : (parsed.items || []);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`[store] ${name}.json unreadable: ${err.message}`);
    }
    rows = [];
  }
  cache.set(name, rows);
  return rows;
}

function save(name) {
  const rows = cache.get(name) || [];
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${file(name)}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
  fs.renameSync(tmp, file(name));
  return rows.length;
}

function all(name) {
  return load(name).slice();
}

function find(name, id) {
  const rows = load(name);
  return rows.find((r) => r.id === id) || null;
}

/** Insert or merge by id. Existing fields not present in `patch` are preserved. */
function upsert(name, record) {
  if (!record || !record.id) throw new Error('upsert requires record.id');
  const rows = load(name);
  const idx = rows.findIndex((r) => r.id === record.id);
  if (idx === -1) {
    rows.push(record);
  } else {
    rows[idx] = { ...rows[idx], ...record, updatedAt: new Date().toISOString() };
  }
  save(name);
  invalidate();
  return idx === -1 ? record : rows[idx];
}

function remove(name, id) {
  const rows = load(name);
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  rows.splice(idx, 1);
  save(name);
  invalidate();
  return true;
}

function replaceAll(name, rows) {
  cache.set(name, rows.slice());
  save(name);
  return rows.length;
}

function invalidate() {
  // consumers re-read through all()/find(); nothing to do but keep the hook
}

function stats() {
  const out = {};
  for (const c of COLLECTIONS) out[c] = load(c).length;
  return out;
}

module.exports = {
  DATA_DIR,
  COLLECTIONS,
  all,
  find,
  upsert,
  remove,
  replaceAll,
  save,
  stats,
};
