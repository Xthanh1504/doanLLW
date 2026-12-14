// PHẦN 7 - Quản trị viên: quản lý tài khoản, game, bài viết và bình luận
const router = require('express').Router();
const { load, save, nextId } = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

router.use(requireLogin, requireAdmin);

router.get('/users', (req, res) => {
  res.json(load().users.map(({ password, ...u }) => u));
});

router.delete('/users/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID tài khoản không hợp lệ' });
  if (id === req.user.id) {
    return res.status(400).json({ error: 'Không thể tự xoá chính mình' });
  }

  const db = load();
  const target = db.users.find((u) => u.id === id);
  if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Không thể xoá tài khoản quản trị viên khác' });
  }

  // Xoá user đồng thời dọn bài viết, bình luận và đánh giá liên quan để tránh dữ liệu mồ côi
  const deletedPostIds = new Set(db.posts.filter((p) => p.userId === id).map((p) => p.id));
  db.users = db.users.filter((u) => u.id !== id);
  db.posts = db.posts.filter((p) => p.userId !== id);
  db.comments = db.comments.filter((c) => c.userId !== id && !deletedPostIds.has(c.postId));
  db.reviews = db.reviews.filter((r) => r.userId !== id);
  save(db);
  res.json({ ok: true });
});

router.post('/games', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const genre = String(req.body?.genre || '').trim();
  const platform = String(req.body?.platform || '').trim();
  const description = String(req.body?.description || '').trim();
  const rawYear = req.body?.year;

  if (!name || !genre || !platform) {
    return res.status(400).json({ error: 'Thiếu tên game, thể loại hoặc nền tảng' });
  }
  if (name.length > 100 || genre.length > 40 || platform.length > 40) {
    return res.status(400).json({ error: 'Thông tin game vượt quá độ dài cho phép' });
  }

  let year = null;
  if (rawYear !== undefined && rawYear !== null && String(rawYear).trim() !== '') {
    year = Number(rawYear);
    if (!Number.isInteger(year) || year < 1970 || year > 2035) {
      return res.status(400).json({ error: 'Năm phát hành không hợp lệ (1970–2035)' });
    }
  }

  const db = load();
  const g = { id: nextId(db.games), name, genre, platform, year, description };
  db.games.push(g);
  save(db);
  res.status(201).json(g);
});

router.delete('/games/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID game không hợp lệ' });

  const db = load();
  if (!db.games.some((g) => g.id === id)) {
    return res.status(404).json({ error: 'Không tìm thấy game' });
  }
  db.games = db.games.filter((g) => g.id !== id);
  db.reviews = db.reviews.filter((r) => r.gameId !== id);
  save(db);
  res.json({ ok: true });
});

// Quản lý bài viết trong trang quản trị
router.get('/posts', (req, res) => {
  const db = load();
  const list = db.posts
    .map((p) => ({
      ...p,
      commentCount: db.comments.filter((c) => c.postId === p.id).length,
    }))
    .reverse();
  res.json(list);
});

router.delete('/posts/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID bài viết không hợp lệ' });

  const db = load();
  if (!db.posts.some((p) => p.id === id)) {
    return res.status(404).json({ error: 'Không tìm thấy bài viết' });
  }
  db.posts = db.posts.filter((p) => p.id !== id);
  db.comments = db.comments.filter((c) => c.postId !== id);
  save(db);
  res.json({ ok: true });
});

// Quản lý bình luận trong trang quản trị
router.get('/comments', (req, res) => {
  const db = load();
  const postMap = new Map(db.posts.map((p) => [p.id, p.title]));
  const list = db.comments
    .map((c) => ({
      ...c,
      postTitle: postMap.get(c.postId) || '(Bài viết đã xoá)',
    }))
    .reverse();
  res.json(list);
});

router.delete('/comments/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID bình luận không hợp lệ' });

  const db = load();
  if (!db.comments.some((c) => c.id === id)) {
    return res.status(404).json({ error: 'Không tìm thấy bình luận' });
  }
  db.comments = db.comments.filter((c) => c.id !== id);
  save(db);
  res.json({ ok: true });
});

module.exports = router;
