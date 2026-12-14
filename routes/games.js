// PHẦN 3 + 4 - Danh sách game (lọc thể loại/nền tảng), tìm kiếm, chi tiết, đánh giá
const router = require('express').Router();
const { load, save, nextId } = require('../db');
const { requireLogin } = require('../middleware/auth');

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const withRating = (db, g) => {
  const rs = db.reviews.filter((r) => r.gameId === g.id);
  const avg = rs.length ? rs.reduce((s, r) => s + r.rating, 0) / rs.length : 0;
  return { ...g, avgRating: Math.round(avg * 10) / 10, reviewCount: rs.length };
};

// GET /api/games?q=witcher&genre=RPG&platform=PC
router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const genre = String(req.query.genre || '').trim();
  const platform = String(req.query.platform || '').trim();

  const db = load();
  const list = db.games
    .filter((g) => g.name.toLowerCase().includes(q))
    .filter((g) => !genre || g.genre === genre)
    .filter((g) => !platform || g.platform === platform)
    .map((g) => withRating(db, g));
  res.json(list);
});

router.get('/filters', (req, res) => {
  const { games } = load();
  res.json({
    genres: [...new Set(games.map((g) => g.genre).filter(Boolean))].sort(),
    platforms: [...new Set(games.map((g) => g.platform).filter(Boolean))].sort(),
  });
});

// Thống kê nhanh cho banner trang chủ
router.get('/stats', (req, res) => {
  const db = load();
  res.json({
    gameCount: db.games.length,
    memberCount: db.users.length,
    reviewCount: db.reviews.length,
    postCount: db.posts.length,
  });
});

router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID game không hợp lệ' });

  const db = load();
  const g = db.games.find((x) => x.id === id);
  if (!g) return res.status(404).json({ error: 'Không tìm thấy game' });
  res.json(withRating(db, g));
});

router.get('/:id/reviews', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID game không hợp lệ' });

  const db = load();
  if (!db.games.some((g) => g.id === id)) {
    return res.status(404).json({ error: 'Không tìm thấy game' });
  }
  const list = db.reviews.filter((r) => r.gameId === id);
  res.json(list.reverse());
});

// Mỗi người chỉ có 1 đánh giá / game (gửi lại sẽ cập nhật)
router.post('/:id/reviews', requireLogin, (req, res) => {
  const gameId = parseId(req.params.id);
  if (!gameId) return res.status(400).json({ error: 'ID game không hợp lệ' });

  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    return res.status(400).json({ error: 'Điểm đánh giá phải là số nguyên từ 1 đến 10' });
  }

  const content = String(req.body?.content || '').trim();
  if (content.length > 1000) {
    return res.status(400).json({ error: 'Nội dung đánh giá tối đa 1000 ký tự' });
  }

  const db = load();
  if (!db.games.some((g) => g.id === gameId)) {
    return res.status(404).json({ error: 'Không tìm thấy game' });
  }
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Tài khoản không còn tồn tại' });
  }

  let r = db.reviews.find((x) => x.gameId === gameId && x.userId === user.id);
  if (r) {
    r.rating = rating;
    r.content = content;
    r.username = user.username;
    r.updatedAt = new Date().toISOString();
  } else {
    r = {
      id: nextId(db.reviews),
      gameId,
      userId: user.id,
      username: user.username,
      rating,
      content,
      createdAt: new Date().toISOString(),
    };
    db.reviews.push(r);
  }
  save(db);
  res.json(r);
});

module.exports = router;
