// PHẦN 1 - Lưu trữ dữ liệu: đọc/ghi data/db.json (máy cá nhân) hoặc Netlify Blobs (khi deploy Netlify)
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'data', 'db.json');
const DEFAULT_DB = { users: [], games: [], reviews: [], posts: [], comments: [] };
// Tăng giá trị này mỗi khi cập nhật dữ liệu mẫu data/db.json để Netlify Blobs tự đồng bộ lại 1 lần
const SEED_VERSION = '2';

let blobStore = null;
let memoryDb = null;
let memoryDirty = false;

function normalizeDb(parsed) {
  return {
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    games: Array.isArray(parsed?.games) ? parsed.games : [],
    reviews: Array.isArray(parsed?.reviews) ? parsed.reviews : [],
    posts: Array.isArray(parsed?.posts) ? parsed.posts : [],
    comments: Array.isArray(parsed?.comments) ? parsed.comments : [],
  };
}

/**
 * Kích hoạt chế độ Netlify Blobs cho môi trường serverless và nạp dữ liệu mới nhất.
 * Nếu store trên Netlify chưa có dữ liệu, tự khởi tạo từ bản gốc data/db.json đi kèm deploy.
 */
async function initBlobDb(store, bundledSeed = null) {
  blobStore = store;
  const [existing, currentSeedVer] = await Promise.all([
    blobStore.get('db', { type: 'json' }),
    blobStore.get('seed_version', { type: 'text' }),
  ]);
  if (!existing || (bundledSeed && currentSeedVer !== SEED_VERSION)) {
    let seed = bundledSeed || structuredClone(DEFAULT_DB);
    if (!bundledSeed && fs.existsSync(FILE)) {
      try {
        seed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      } catch {}
    }
    memoryDb = normalizeDb(seed);
    await blobStore.setJSON('db', memoryDb);
    if (bundledSeed) {
      await blobStore.set('seed_version', SEED_VERSION);
    }
  } else {
    memoryDb = normalizeDb(existing);
  }
  memoryDirty = false;
  return memoryDb;
}

/**
 * Đẩy thay đổi trong bộ nhớ (nếu có) xuống Netlify Blobs trước khi trả HTTP response.
 */
async function flushBlobDb() {
  if (blobStore && memoryDirty && memoryDb) {
    await blobStore.setJSON('db', memoryDb);
    memoryDirty = false;
  }
}

/**
 * Đọc toàn bộ dữ liệu từ bộ nhớ Blobs (trên Netlify) hoặc file data/db.json (trên máy).
 */
function load() {
  if (blobStore && memoryDb) {
    return memoryDb;
  }

  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(FILE)) {
    const initial = structuredClone(DEFAULT_DB);
    save(initial);
    return initial;
  }

  let parsed;
  try {
    const raw = fs.readFileSync(FILE, 'utf8');
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error('Không thể đọc dữ liệu JSON từ data/db.json: ' + err.message);
  }

  return normalizeDb(parsed);
}

/**
 * Ghi dữ liệu vào bộ nhớ Blobs (trên Netlify) hoặc file tạm rồi đổi tên sang db.json (trên máy).
 */
function save(data) {
  if (blobStore) {
    memoryDb = normalizeDb(data);
    memoryDirty = true;
    return;
  }

  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpFile = `${FILE}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, FILE);
  } catch (err) {
    if (fs.existsSync(tmpFile)) {
      try { fs.unlinkSync(tmpFile); } catch {}
    }
    throw err;
  }
}

/**
 * Tạo ID số nguyên tự tăng cho một mảng dữ liệu.
 */
function nextId(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return 1;
  return Math.max(...arr.map((x) => Number(x.id) || 0)) + 1;
}

module.exports = { load, save, nextId, initBlobDb, flushBlobDb };
