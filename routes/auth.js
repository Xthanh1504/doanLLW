// PHẦN 2 - Đăng ký / đăng nhập / thông tin tài khoản / đổi mật khẩu
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { load, save, nextId } = require('../db');
const { sign, requireLogin } = require('../middleware/auth');

router.post('/register', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (username.length < 3 || username.length > 30) {
    return res.status(400).json({ error: 'Tên đăng nhập phải từ 3 đến 30 ký tự' });
  }
  if (/\s/.test(username)) {
    return res.status(400).json({ error: 'Tên đăng nhập không được chứa khoảng trắng' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });
  }

  const db = load();
  if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại' });
  }

  const user = {
    id: nextId(db.users),
    username,
    password: bcrypt.hashSync(password, 10),
    role: 'user',
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  save(db);
  res.status(201).json({
    token: sign(user),
    user: { id: user.id, username: user.username, role: user.role },
  });
});

router.post('/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' });
  }

  const user = load().users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu' });
  }

  res.json({
    token: sign(user),
    user: { id: user.id, username: user.username, role: user.role },
  });
});

router.get('/me', requireLogin, (req, res) => {
  const user = load().users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Tài khoản không còn tồn tại' });
  }
  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
  });
});

// Đổi mật khẩu (quản lý tài khoản)
router.put('/password', requireLogin, (req, res) => {
  const oldPassword = String(req.body?.oldPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (!oldPassword || !newPassword) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ mật khẩu cũ và mới' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới tối thiểu 6 ký tự' });
  }

  const db = load();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
  }
  if (!bcrypt.compareSync(oldPassword, user.password)) {
    return res.status(400).json({ error: 'Mật khẩu cũ không đúng' });
  }

  user.password = bcrypt.hashSync(newPassword, 10);
  save(db);
  res.json({ ok: true, message: 'Đổi mật khẩu thành công' });
});

module.exports = router;
