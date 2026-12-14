// PHẦN 5 + 6 - Bài viết chia sẻ kinh nghiệm + bình luận
const router = require('express').Router();
const { load, save, nextId } = require('../db');
const { requireLogin } = require('../middleware/auth');

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

router.get('/', (req, res) => {
  const db = load();
  const list = db.posts
    .map((p) => ({
      ...p,
      commentCount: db.comments.filter((c) => c.postId === p.id).length,
    }))
    .reverse();
  res.json(list);
});

router.post('/', requireLogin, (req, res) => {
  const title = String(req.body?.title || '').trim();
  const content = String(req.body?.content || '').trim();

  if (!title || !content) {
    return res.status(400).json({ error: 'Cần nhập đầy đủ tiêu đề và nội dung' });
  }
  if (title.length > 150) {
    return res.status(400).json({ error: 'Tiêu đề tối đa 150 ký tự' });
  }
  if (content.length > 5000) {
    return res.status(400).json({ error: 'Nội dung bài viết tối đa 5000 ký tự' });
  }

  const db = load();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Tài khoản không còn tồn tại' });
  }

  const post = {
    id: nextId(db.posts),
    userId: user.id,
    username: user.username,
    title,
    content,
    createdAt: new Date().toISOString(),
  };
  db.posts.push(post);
  save(db);
  res.status(201).json(post);
});

// Chủ bài hoặc admin mới được xoá
router.delete('/:id', requireLogin, (req, res) => {
  const postId = parseId(req.params.id);
  if (!postId) return res.status(400).json({ error: 'ID bài viết không hợp lệ' });

  const db = load();
  const p = db.posts.find((x) => x.id === postId);
  if (!p) return res.status(404).json({ error: 'Không tìm thấy bài viết' });
  if (p.userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Bạn không có quyền xoá bài viết của người khác' });
  }

  db.posts = db.posts.filter((x) => x.id !== p.id);
  db.comments = db.comments.filter((c) => c.postId !== p.id);
  save(db);
  res.json({ ok: true });
});

router.get('/:id/comments', (req, res) => {
  const postId = parseId(req.params.id);
  if (!postId) return res.status(400).json({ error: 'ID bài viết không hợp lệ' });

  const db = load();
  if (!db.posts.some((p) => p.id === postId)) {
    return res.status(404).json({ error: 'Không tìm thấy bài viết' });
  }
  res.json(db.comments.filter((c) => c.postId === postId));
});

router.post('/:id/comments', requireLogin, (req, res) => {
  const postId = parseId(req.params.id);
  if (!postId) return res.status(400).json({ error: 'ID bài viết không hợp lệ' });

  const content = String(req.body?.content || '').trim();
  if (!content) {
    return res.status(400).json({ error: 'Nội dung bình luận không được để trống' });
  }
  if (content.length > 1000) {
    return res.status(400).json({ error: 'Bình luận tối đa 1000 ký tự' });
  }

  const db = load();
  if (!db.posts.some((p) => p.id === postId)) {
    return res.status(404).json({ error: 'Không tìm thấy bài viết' });
  }
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Tài khoản không còn tồn tại' });
  }

  const c = {
    id: nextId(db.comments),
    postId,
    userId: user.id,
    username: user.username,
    content,
    createdAt: new Date().toISOString(),
  };
  db.comments.push(c);
  save(db);
  res.status(201).json(c);
});

module.exports = router;
