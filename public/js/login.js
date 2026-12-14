// PHẦN 2 - Đăng ký / đăng nhập phía giao diện
let mode = new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login';
const $ = (id) => document.getElementById(id);

if (getToken() && getUser()) {
  location.href = '/';
}

function applyMode(nextMode) {
  mode = nextMode;
  const isLogin = mode === 'login';
  document.title = `${isLogin ? 'Đăng nhập' : 'Đăng ký'} - GameHub`;
  $('title').textContent = isLogin ? 'Đăng nhập' : 'Đăng ký tài khoản';
  $('authSubtitle').textContent = isLogin
    ? 'Đăng nhập để chấm điểm trò chơi, đăng bài viết và bình luận cùng cộng đồng.'
    : 'Tạo tài khoản GameHub mới để tham gia đánh giá và chia sẻ kinh nghiệm.';
  $('submit').textContent = isLogin ? 'Đăng nhập' : 'Tạo tài khoản';
  $('toggle').textContent = isLogin ? 'Chưa có tài khoản? Đăng ký ngay' : 'Đã có tài khoản? Đăng nhập';
  $('toggle').href = isLogin ? '/login.html?mode=register' : '/login.html';
  $('password').autocomplete = isLogin ? 'current-password' : 'new-password';

  $('tabLogin').classList.toggle('active', isLogin);
  $('tabLogin').setAttribute('aria-selected', isLogin ? 'true' : 'false');
  $('tabRegister').classList.toggle('active', !isLogin);
  $('tabRegister').setAttribute('aria-selected', !isLogin ? 'true' : 'false');
  $('err').textContent = '';
}

$('tabLogin').addEventListener('click', () => applyMode('login'));
$('tabRegister').addEventListener('click', () => applyMode('register'));

[$('tabLogin'), $('tabRegister')].forEach((tab) => {
  tab.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = tab === $('tabLogin') ? 'register' : 'login';
      applyMode(next);
      (next === 'login' ? $('tabLogin') : $('tabRegister')).focus();
    }
  });
});

$('toggle').addEventListener('click', (e) => {
  e.preventDefault();
  applyMode(mode === 'login' ? 'register' : 'login');
});

applyMode(mode);

$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';

  const username = $('username').value.trim();
  const password = $('password').value;

  if (!username) {
    $('err').textContent = 'Vui lòng nhập tên đăng nhập';
    return;
  }
  if (mode === 'register' && (username.length < 3 || /\s/.test(username))) {
    $('err').textContent = 'Tên đăng nhập tối thiểu 3 ký tự và không chứa khoảng trắng';
    return;
  }
  if (password.length < 6) {
    $('err').textContent = 'Mật khẩu tối thiểu 6 ký tự';
    return;
  }

  const btn = $('submit');
  setButtonBusy(btn, true, mode === 'login' ? 'Đang đăng nhập...' : 'Đang đăng ký...');
  try {
    const data = await api('/auth/' + mode, {
      method: 'POST',
      body: { username, password },
    });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    const redirect = new URLSearchParams(location.search).get('redirect') || '';
    const safeRedirect = redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
    location.href = safeRedirect;
  } catch (err) {
    $('err').textContent = err.message;
  } finally {
    setButtonBusy(btn, false);
  }
});
