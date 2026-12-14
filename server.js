// PHẦN 1 - Điểm khởi chạy server Express cục bộ
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('Lỗi cấu hình: Thiếu JWT_SECRET trong file .env (xem mẫu ở .env.example).');
  process.exit(1);
}

const { createApp, ensureInitialAdmin } = require('./app');

ensureInitialAdmin();

const app = createApp({ serveStatic: true });
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Chạy tại http://localhost:${PORT}`));
