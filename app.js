// Khởi tạo ứng dụng Express dùng chung giữa server cục bộ (server.js) và Netlify Function
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const { load, save, nextId } = require('./db');

function createApp({ serveStatic = true } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  if (serveStatic) {
    app.use(express.static(path.join(__dirname, 'public')));
  }

  // Gắn các nhóm API của hệ thống
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/games', require('./routes/games'));
  app.use('/api/posts', require('./routes/posts'));
  app.use('/api/admin', require('./routes/admin'));

  // Trả về JSON 404 nếu gọi sai đường dẫn API
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Không tìm thấy đường dẫn API' });
  });

  // Bộ xử lý lỗi tập trung để tránh lộ thông tin nhạy cảm ra ngoài
  app.use((err, req, res, next) => {
    console.error('Lỗi máy chủ:', err.message);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Dữ liệu JSON gửi lên không hợp lệ' });
    }
    res.status(500).json({ error: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau' });
  });

  return app;
}

// Khởi tạo tài khoản quản trị lần đầu từ biến môi trường (nếu chưa có admin trong db)
function ensureInitialAdmin() {
  const db = load();
  if (db.users.some((u) => u.role === 'admin')) return;

  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!adminUsername || adminPassword.length < 6) {
    console.warn('Chưa có tài khoản admin. Hãy đặt ADMIN_USERNAME và ADMIN_PASSWORD (>= 6 ký tự) trong biến môi trường.');
    return;
  }

  db.users.push({
    id: nextId(db.users),
    username: adminUsername,
    password: bcrypt.hashSync(adminPassword, 10),
    role: 'admin',
    createdAt: new Date().toISOString(),
  });
  save(db);
  console.log(`Đã khởi tạo tài khoản quản trị '${adminUsername}' từ cấu hình môi trường`);
}

module.exports = { createApp, ensureInitialAdmin };
