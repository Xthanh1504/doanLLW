// PHẦN 5 + 6 - Bài viết chia sẻ kinh nghiệm và bình luận
const $ = (id) => document.getElementById(id);

const COMMENT_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`;

function renderPostAuthHint() {
  const u = getUser();
  $('postAuthHint').textContent = u
    ? `Đang đăng bài với tư cách ${u.username}.`
    : 'Bạn cần đăng nhập để đăng bài hoặc gửi bình luận.';
}

async function loadPosts() {
  try {
    const posts = await api('/posts');
    const me = getUser();
    const totalEl = $('postsTotalMeta');
    if (totalEl) totalEl.textContent = `${posts.length} bài viết`;

    $('posts').innerHTML = posts.length
      ? posts.map((p) => `
        <article class="card post-card" id="post-${p.id}">
          <div class="author-row">
            <span class="avatar" aria-hidden="true">${esc(avatarInitial(p.username))}</span>
            <div>
              <strong>${esc(p.username)}</strong>
              <div class="muted mono-meta">${fmtDate(p.createdAt)}</div>
            </div>
          </div>
          <h3>${esc(p.title)}</h3>
          <p class="post-body">${esc(p.content)}</p>
          <div class="post-actions">
            <button type="button" class="secondary" data-toggle-comments="${p.id}" aria-expanded="false" aria-controls="comments-${p.id}">
              ${COMMENT_ICON} <span>Bình luận (<span id="cmt-count-${p.id}">${p.commentCount}</span>)</span>
            </button>
            ${me && (me.id === p.userId || me.role === 'admin')
              ? `<button type="button" class="danger" data-del-post="${p.id}">Xoá bài</button>`
              : ''}
          </div>
          <div id="comments-${p.id}" class="comments-drawer" hidden></div>
        </article>`).join('')
      : '<div class="empty-state"><p>Chưa có bài viết nào. Hãy là người đầu tiên chia sẻ kinh nghiệm!</p></div>';
  } catch (e) {
    $('posts').innerHTML = `<p class="error" role="alert">Không thể tải bài viết: ${esc(e.message)}</p>`;
  }
}

async function renderComments(id) {
  const box = $('comments-' + id);
  box.hidden = false;
  box.innerHTML = '<p class="muted">Đang tải bình luận...</p>';
  try {
    const list = await api(`/posts/${id}/comments`);
    const countEl = $('cmt-count-' + id);
    if (countEl) countEl.textContent = list.length;

    const items = list.length
      ? list.map((c) => `
        <div class="comment-item">
          <div class="comment-item-meta">
            <strong>${esc(c.username)}</strong> <span class="muted mono-meta">· ${fmtDate(c.createdAt)}</span>
          </div>
          <div class="comment-item-body">${esc(c.content)}</div>
        </div>`).join('')
      : '<p class="muted">Chưa có bình luận nào.</p>';

    box.innerHTML = items + `
      <form class="cmt-form" data-post-id="${id}">
        <label for="cmt-${id}" class="sr-only">Viết bình luận cho bài viết</label>
        <input id="cmt-${id}" aria-label="Viết bình luận của bạn" placeholder="Viết bình luận của bạn...">
        <button type="submit" id="cmt-btn-${id}">Gửi</button>
      </form>
      <p class="error" id="cmt-err-${id}" role="alert"></p>`;
  } catch (e) {
    box.innerHTML = `<p class="error" role="alert">${esc(e.message)}</p>`;
  }
}

async function toggleComments(id, triggerBtn) {
  const box = $('comments-' + id);
  if (box.dataset.open === '1') {
    box.innerHTML = '';
    box.hidden = true;
    box.dataset.open = '0';
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'false');
    return;
  }
  box.dataset.open = '1';
  if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'true');
  await renderComments(id);
}

async function sendComment(id) {
  if (!getToken() || !getUser()) {
    location.href = '/login.html';
    return;
  }
  const input = $('cmt-' + id);
  const errEl = $('cmt-err-' + id);
  const btn = $('cmt-btn-' + id);
  errEl.textContent = '';

  const content = input.value.trim();
  if (!content) {
    errEl.textContent = 'Vui lòng nhập nội dung bình luận';
    return;
  }

  setButtonBusy(btn, true, 'Đang gửi...');
  try {
    await api(`/posts/${id}/comments`, {
      method: 'POST',
      body: { content },
    });
    await renderComments(id);
  } catch (e) {
    if (e.status === 401) {
      location.href = '/login.html';
      return;
    }
    errEl.textContent = e.message;
  } finally {
    setButtonBusy(btn, false);
  }
}

async function delPost(id) {
  if (!confirm('Bạn chắc chắn muốn xoá bài viết này?')) return;
  $('postsAlert').textContent = '';
  try {
    await api('/posts/' + id, { method: 'DELETE' });
    await loadPosts();
  } catch (e) {
    if (e.status === 401) {
      location.href = '/login.html';
      return;
    }
    $('postsAlert').textContent = e.message;
  }
}

$('postForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  $('ok').textContent = '';

  if (!getToken() || !getUser()) {
    location.href = '/login.html';
    return;
  }

  const title = $('title').value.trim();
  const content = $('content').value.trim();
  if (!title || !content) {
    $('err').textContent = 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết';
    return;
  }

  const btn = $('post');
  setButtonBusy(btn, true, 'Đang đăng...');
  try {
    await api('/posts', { method: 'POST', body: { title, content } });
    $('postForm').reset();
    $('ok').textContent = 'Đăng bài viết thành công';
    await loadPosts();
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

$('posts').addEventListener('click', (e) => {
  const toggleBtn = e.target.closest('[data-toggle-comments]');
  if (toggleBtn) {
    toggleComments(toggleBtn.dataset.toggleComments, toggleBtn);
    return;
  }
  const delBtn = e.target.closest('[data-del-post]');
  if (delBtn) {
    delPost(delBtn.dataset.delPost);
  }
});

$('posts').addEventListener('submit', (e) => {
  const form = e.target.closest('.cmt-form');
  if (!form) return;
  e.preventDefault();
  sendComment(form.dataset.postId);
});

renderPostAuthHint();
loadPosts();
