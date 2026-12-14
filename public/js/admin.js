// PHẦN 7 - Quản trị viên: quản lý game, tài khoản, bài viết và bình luận
const $ = (id) => document.getElementById(id);

if (!getToken() || getUser()?.role !== 'admin') {
  location.href = '/';
}

function initAdminTabs() {
  const tabs = [...document.querySelectorAll('[data-admin-tab]')];
  const panels = [...document.querySelectorAll('.admin-panel')];

  const activate = (target) => {
    tabs.forEach((t) => {
      const active = t.dataset.adminTab === target;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panels.forEach((p) => {
      p.hidden = p.id !== `panel-${target}`;
    });
    sessionStorage.setItem('adminTab', target);
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activate(tab.dataset.adminTab));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        next.focus();
        activate(next.dataset.adminTab);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        prev.focus();
        activate(prev.dataset.adminTab);
      }
    });
  });

  const saved = sessionStorage.getItem('adminTab');
  if (saved && $(`panel-${saved}`)) activate(saved);
}

function handleAdminError(e) {
  if (e.status === 401 || e.status === 403) {
    location.href = '/';
    return;
  }
  $('adminAlert').textContent = e.message;
}

async function loadUsers() {
  try {
    const users = await api('/admin/users');
    $('usersCount').textContent = users.length;
    $('tabUsersCount').textContent = users.length;
    $('statAdminUsers').textContent = users.length;
    $('users').innerHTML =
      '<tr><th>ID</th><th>Tên</th><th>Vai trò</th><th>Ngày tạo</th><th>Thao tác</th></tr>' +
      users.map((u) => `
        <tr>
          <td class="mono-meta">${u.id}</td>
          <td>${esc(u.username)}</td>
          <td><span class="tag">${u.role === 'admin' ? 'Quản trị' : 'Thành viên'}</span></td>
          <td class="mono-meta">${fmtDate(u.createdAt)}</td>
          <td>${u.role !== 'admin' ? `<button type="button" class="danger" data-del-user="${u.id}">Xoá</button>` : '<span class="muted">—</span>'}</td>
        </tr>`).join('');
  } catch (e) {
    handleAdminError(e);
  }
}

async function loadGames() {
  try {
    const games = await api('/games');
    $('gamesCount').textContent = games.length;
    $('tabGamesCount').textContent = games.length;
    $('statAdminGames').textContent = games.length;
    $('games').innerHTML =
      '<tr><th>ID</th><th>Tên game</th><th>Thể loại</th><th>Nền tảng</th><th>Năm</th><th>Thao tác</th></tr>' +
      (games.length
        ? games.map((g) => `
          <tr>
            <td class="mono-meta">${g.id}</td>
            <td>
              <div class="admin-game-cell">
                <img class="admin-game-thumb" src="${gameCoverUrl(g)}" alt="" aria-hidden="true" onerror="this.onerror=null;this.src='/images/cover-default.svg'">
                <a href="/game.html?id=${g.id}">${esc(g.name)}</a>
              </div>
            </td>
            <td>${esc(g.genre)}</td>
            <td>${esc(g.platform)}</td>
            <td class="mono-meta">${g.year || '—'}</td>
            <td><button type="button" class="danger" data-del-game="${g.id}">Xoá</button></td>
          </tr>`).join('')
        : '<tr><td colspan="6" class="muted">Chưa có game nào.</td></tr>');
  } catch (e) {
    handleAdminError(e);
  }
}

async function loadAdminPosts() {
  try {
    const posts = await api('/admin/posts');
    $('postsCount').textContent = posts.length;
    $('tabPostsCount').textContent = posts.length;
    $('statAdminPosts').textContent = posts.length;
    $('adminPosts').innerHTML =
      '<tr><th>ID</th><th>Tiêu đề</th><th>Tác giả</th><th>Bình luận</th><th>Ngày đăng</th><th>Thao tác</th></tr>' +
      (posts.length
        ? posts.map((p) => `
          <tr>
            <td class="mono-meta">${p.id}</td>
            <td>${esc(p.title)}</td>
            <td>${esc(p.username)}</td>
            <td class="mono-meta">${p.commentCount}</td>
            <td class="mono-meta">${fmtDate(p.createdAt)}</td>
            <td><button type="button" class="danger" data-del-post="${p.id}">Xoá</button></td>
          </tr>`).join('')
        : '<tr><td colspan="6" class="muted">Chưa có bài viết nào.</td></tr>');
  } catch (e) {
    handleAdminError(e);
  }
}

async function loadAdminComments() {
  try {
    const comments = await api('/admin/comments');
    $('commentsCount').textContent = comments.length;
    $('tabCommentsCount').textContent = comments.length;
    $('statAdminComments').textContent = comments.length;
    $('adminComments').innerHTML =
      '<tr><th>ID</th><th>Bài viết</th><th>Người bình luận</th><th>Nội dung</th><th>Ngày</th><th>Thao tác</th></tr>' +
      (comments.length
        ? comments.map((c) => `
          <tr>
            <td class="mono-meta">${c.id}</td>
            <td>${esc(c.postTitle)}</td>
            <td>${esc(c.username)}</td>
            <td>${esc(c.content)}</td>
            <td class="mono-meta">${fmtDate(c.createdAt)}</td>
            <td><button type="button" class="danger" data-del-comment="${c.id}">Xoá</button></td>
          </tr>`).join('')
        : '<tr><td colspan="6" class="muted">Chưa có bình luận nào.</td></tr>');
  } catch (e) {
    handleAdminError(e);
  }
}

$('addGameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  $('ok').textContent = '';

  const name = $('gname').value.trim();
  const genre = $('ggenre').value.trim();
  const platform = $('gplatform').value.trim();
  const year = $('gyear').value.trim();
  const description = $('gdesc').value.trim();

  if (!name || !genre || !platform) {
    $('err').textContent = 'Vui lòng nhập tên game, thể loại và nền tảng';
    return;
  }

  const btn = $('addGame');
  setButtonBusy(btn, true, 'Đang thêm...');
  try {
    await api('/admin/games', {
      method: 'POST',
      body: { name, genre, platform, year, description },
    });
    $('addGameForm').reset();
    $('ok').textContent = 'Đã thêm game mới thành công';
    await loadGames();
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      location.href = '/';
      return;
    }
    $('err').textContent = err.message;
  } finally {
    setButtonBusy(btn, false);
  }
});

// Ủy quyền sự kiện xoá cho các bảng quản trị
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  $('adminAlert').textContent = '';

  try {
    if (btn.dataset.delUser) {
      if (!confirm('Xoá tài khoản này (và bài viết/đánh giá liên quan)?')) return;
      await api('/admin/users/' + btn.dataset.delUser, { method: 'DELETE' });
      await Promise.all([loadUsers(), loadAdminPosts(), loadAdminComments()]);
    } else if (btn.dataset.delGame) {
      if (!confirm('Xoá game này và các đánh giá liên quan?')) return;
      await api('/admin/games/' + btn.dataset.delGame, { method: 'DELETE' });
      await loadGames();
    } else if (btn.dataset.delPost) {
      if (!confirm('Xoá bài viết này và toàn bộ bình luận của bài?')) return;
      await api('/admin/posts/' + btn.dataset.delPost, { method: 'DELETE' });
      await Promise.all([loadAdminPosts(), loadAdminComments()]);
    } else if (btn.dataset.delComment) {
      if (!confirm('Xoá bình luận này?')) return;
      await api('/admin/comments/' + btn.dataset.delComment, { method: 'DELETE' });
      await Promise.all([loadAdminComments(), loadAdminPosts()]);
    }
  } catch (err) {
    handleAdminError(err);
  }
});

initAdminTabs();
loadUsers();
loadGames();
loadAdminPosts();
loadAdminComments();
