const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { initSchema } = require('./schema');

let dbInstance = null;

function createDatabase(dbPath) {
  const target = dbPath || process.env.DB_PATH || path.join(__dirname, '../../data/crm_baohiem.sqlite');
  if (target !== ':memory:') {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const db = new DatabaseSync(target);
  db.exec('PRAGMA foreign_keys = ON;');
  if (target !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initSchema(db);
  return db;
}

function getDb() {
  if (!dbInstance) {
    dbInstance = createDatabase();
  }
  return dbInstance;
}

function setDb(db) {
  dbInstance = db;
}

/**
 * Thực thi hàm trong một giao dịch ACID (BEGIN IMMEDIATE ... COMMIT / ROLLBACK).
 * Dùng cho Luồng 2 (chốt cơ hội & phát hành hợp đồng) nhằm đảm bảo nguyên tử và tránh tạo trùng (NFR-07).
 */
function runTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch (_) {
      // ignore rollback error if already rolled back
    }
    throw err;
  }
}

module.exports = {
  createDatabase,
  getDb,
  setDb,
  runTransaction,
};
