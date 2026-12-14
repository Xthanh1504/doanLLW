// PHẦN 1 - Hàm dùng chung: gọi API, lưu đăng nhập, chống XSS và thanh menu
function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  const res = await fetch('/api' + path, {
    method,
    headers,
    signal,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));

  // Nếu token cũ đã hết hạn hoặc tài khoản bị xoá, tự dọn phiên đăng nhập cũ
  if (res.status === 401 && token && !path.startsWith('/auth/login')) {
    clearAuth();
  }

  if (!res.ok) {
    const err = new Error(data.error || 'Có lỗi xảy ra');
    err.status = res.status;
    throw err;
  }
  return data;
}

// Chống XSS: luôn escape nội dung người dùng trước khi chèn vào innerHTML
function esc(s) {
  const d = document.createElement('div');
  d.textContent = s ?? '';
  return d.innerHTML;
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
}

function setButtonBusy(btn, busy, busyLabel = 'Đang xử lý...') {
  if (!btn) return;
  if (busy) {
    btn.dataset.origText = btn.textContent;
    btn.textContent = busyLabel;
    btn.disabled = true;
  } else {
    if (btn.dataset.origText) btn.textContent = btn.dataset.origText;
    btn.disabled = false;
  }
}

// Lấy ảnh bìa theo trường `cover` của từng game (mở rộng không giới hạn ID; fallback SVG theo thể loại cho game Admin thêm mới)
function gameCoverUrl(genreOrGame) {
  if (typeof genreOrGame === 'object' && genreOrGame !== null && genreOrGame.cover) {
    return genreOrGame.cover;
  }
  const genre = typeof genreOrGame === 'object' && genreOrGame !== null ? genreOrGame.genre : genreOrGame;
  const g = String(genre || '').trim().toLowerCase();
  const map = {
    rpg: '/images/cover-rpg.svg',
    'action rpg': '/images/cover-rpg.svg',
    roguelike: '/images/cover-roguelike.svg',
    action: '/images/cover-action.svg',
    adventure: '/images/cover-action.svg',
    horror: '/images/cover-action.svg',
    sports: '/images/cover-simulation.svg',
    racing: '/images/cover-simulation.svg',
    simulation: '/images/cover-simulation.svg',
    fps: '/images/cover-fps.svg',
    shooter: '/images/cover-fps.svg',
    moba: '/images/cover-moba.svg',
    indie: '/images/cover-indie.svg',
  };
  return map[g] || '/images/cover-default.svg';
}

function avatarInitial(name) {
  const s = String(name || '?').trim();
  return s ? s[0].toUpperCase() : '?';
}

// Tạo chữ cái viết tắt và màu nhấn riêng cho từng thẻ game để dễ phân biệt
function gameMonogram(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name || 'GM').slice(0, 2).toUpperCase();
}

function gameEmblemColor(id) {
  const palette = ['#A78BFA', '#38BDF8', '#FB7185', '#FBBF24', '#34D399', '#F472B6'];
  return palette[(Number(id) || 0) % palette.length];
}

function logout(e) {
  if (e) e.preventDefault();
  clearAuth();
  location.href = '/';
}

function renderNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const u = getUser();
  const path = location.pathname;
  const active = (p) => (path === p || (p === '/' && path === '/index.html') ? 'aria-current="page"' : '');

  nav.innerHTML = `
    <div class="nav-inner">
      <div class="nav-left">
        <a class="brand" href="/">
          <span class="brand-badge" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="6" y1="12" x2="10" y2="12"></line>
              <line x1="8" y1="10" x2="8" y2="14"></line>
              <line x1="15" y1="13" x2="15.01" y2="13"></line>
              <line x1="18" y1="11" x2="18.01" y2="11"></line>
              <rect x="2" y="6" width="20" height="12" rx="4"></rect>
            </svg>
          </span>
          <span class="brand-text">GameHub</span>
        </a>
        <div class="nav-links">
          <a href="/" ${active('/')}>Trò chơi</a>
          <a href="/posts.html" ${active('/posts.html')}>Bài viết</a>
          ${u?.role === 'admin' ? `<a href="/admin.html" ${active('/admin.html')}>Quản trị</a>` : ''}
        </div>
      </div>
      <div class="nav-actions">
        <a href="/#q" class="nav-search-btn" aria-label="Tìm kiếm trò chơi">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </a>
        ${u
          ? `<a href="/account.html" class="nav-user" ${active('/account.html')}>
               <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
               <span>${esc(u.username)}</span>
             </a>
             <button type="button" id="logoutLink" class="nav-logout">Đăng xuất</button>`
          : `<a href="/login.html" ${active('/login.html')}>Đăng nhập</a>
             <a href="/login.html?mode=register" class="nav-cta">Tham gia</a>`}
      </div>
    </div>`;

  const logoutLink = document.getElementById('logoutLink');
  if (logoutLink) logoutLink.addEventListener('click', logout);
}

function renderFooter() {
  if (document.querySelector('.site-footer')) return;
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="footer-inner">
      <span>GameHub · Cộng đồng đánh giá trò chơi &amp; chia sẻ kinh nghiệm (Thang điểm 1–10)</span>
      <div class="footer-links">
        <a href="/">Trò chơi</a>
        <a href="/posts.html">Bài viết cộng đồng</a>
        <a href="#top" id="backToTop">Lên đầu trang</a>
      </div>
    </div>`;
  document.body.appendChild(footer);
  const topBtn = document.getElementById('backToTop');
  if (topBtn) {
    topBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  renderFooter();
});
