// PHẦN 2 - Xác thực: tạo, kiểm tra token đăng nhập (JWT) và phân quyền admin
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  throw new Error('Thiếu biến môi trường JWT_SECRET. Hãy kiểm tra file .env');
}

/**
 * Tạo chuỗi JWT chứa thông tin cơ bản của người dùng (hết hạn sau 7 ngày).
 */
function sign(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Middleware bắt buộc người dùng phải đăng nhập (gửi header Authorization: Bearer <token>).
 */
function requireLogin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Bạn cần đăng nhập' });
  }
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
  }
}

/**
 * Middleware chỉ cho phép tài khoản có vai trò quản trị viên (admin) đi tiếp.
 */
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ quản trị viên mới có quyền truy cập' });
  }
  next();
}

module.exports = { sign, requireLogin, requireAdmin };
