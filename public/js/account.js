// PHẦN 2 - Trang thông tin tài khoản và đổi mật khẩu
const $ = (id) => document.getElementById(id);

if (!getToken()) {
  location.href = '/login.html';
}

async function loadProfile() {
  try {
    const me = await api('/auth/me');
    localStorage.setItem('user', JSON.stringify({ id: me.id, username: me.username, role: me.role }));
    renderNav();
    $('profile').innerHTML = `
      <div class="profile-row">
        <span class="avatar avatar--lg" aria-hidden="true">${esc(avatarInitial(me.username))}</span>
        <div class="profile-info">
          <h2>${esc(me.username)}</h2>
          <div class="profile-meta">
            <span class="tag">${me.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}</span>
            <span class="muted mono-meta">Tham gia: ${fmtDate(me.createdAt)}</span>
          </div>
        </div>
      </div>`;
  } catch (e) {
    if (e.status === 401) {
      location.href = '/login.html';
      return;
    }
    $('profile').innerHTML = `<p class="error" role="alert">${esc(e.message)}</p>`;
  }
}

$('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  $('ok').textContent = '';

  const oldPassword = $('oldPassword').value;
  const newPassword = $('newPassword').value;
  const confirmPassword = $('confirmPassword').value;

  if (!oldPassword || !newPassword) {
    $('err').textContent = 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới';
    return;
  }
  if (newPassword.length < 6) {
    $('err').textContent = 'Mật khẩu mới tối thiểu 6 ký tự';
    return;
  }
  if (newPassword !== confirmPassword) {
    $('err').textContent = 'Xác nhận mật khẩu mới không khớp';
    return;
  }

  const btn = $('savePw');
  setButtonBusy(btn, true, 'Đang cập nhật...');
  try {
    const res = await api('/auth/password', {
      method: 'PUT',
      body: { oldPassword, newPassword },
    });
    $('pwForm').reset();
    $('ok').textContent = res.message || 'Đổi mật khẩu thành công';
  } catch (err) {
    if (err.status === 401) {
      location.href = '/login.html';
      return;
    }
    $('err').textContent = err.message;
  } finally {
    setButtonBusy(btn, false);
  }
});

loadProfile();
