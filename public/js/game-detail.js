// PHẦN 4 - Chi tiết game + đánh giá/chấm điểm
const gameId = new URLSearchParams(location.search).get('id');
const $ = (id) => document.getElementById(id);

const backBtn = $('backToGames');
if (backBtn) {
  const savedQuery = sessionStorage.getItem('gamesQuery') || '';
  if (savedQuery) backBtn.href = '/' + savedQuery;
}

function renderAuthHint() {
  const u = getUser();
  $('authHint').textContent = u
    ? `Đang đánh giá với tài khoản ${u.username} (nếu đã đánh giá trước đó, điểm mới sẽ cập nhật lại).`
    : 'Bạn chưa đăng nhập. Bấm "Gửi đánh giá" sẽ chuyển sang trang Đăng nhập.';
}

function initRatingPicker() {
  const container = $('ratingChips');
  const input = $('rating');
  if (!container || !input) return;

  container.innerHTML = Array.from({ length: 10 }, (_, idx) => {
    const val = idx + 1;
    return `<button type="button" class="rating-chip" data-score="${val}" aria-pressed="${val === Number(input.value)}">${val}</button>`;
  }).join('');

  const syncChips = (val) => {
    const num = Number(val);
    container.querySelectorAll('.rating-chip').forEach((btn) => {
      const active = Number(btn.dataset.score) === num;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.rating-chip');
    if (!btn) return;
    input.value = btn.dataset.score;
    syncChips(btn.dataset.score);
  });

  input.addEventListener('input', () => syncChips(input.value));
  syncChips(input.value);
}

function setRatingValue(val) {
  const input = $('rating');
  const container = $('ratingChips');
  if (!input) return;
  input.value = val;
  if (container) {
    container.querySelectorAll('.rating-chip').forEach((btn) => {
      const active = Number(btn.dataset.score) === Number(val);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
}

async function loadGame() {
  const g = await api('/games/' + gameId);
  document.title = `${g.name} - GameHub`;
  const coverSrc = gameCoverUrl(g);

  const backdrop = $('backdropImg');
  if (backdrop) {
    backdrop.onerror = () => {
      backdrop.onerror = null;
      backdrop.src = '/images/cover-default.svg';
    };
    backdrop.src = coverSrc;
  }

  const hasScore = Boolean(g.avgRating);
  const pct = hasScore ? Math.min(100, Math.max(0, (Number(g.avgRating) / 10) * 100)) : 0;

  $('detail').innerHTML = `
    <div class="card detail-poster-card">
      <div class="game-cover-wrap">
        <img class="detail-poster" src="${coverSrc}" alt="Ảnh minh họa ${esc(g.name)}" onerror="this.onerror=null;this.src='/images/cover-default.svg'">
        ${hasScore
          ? `<span class="rating-badge rating-badge--floating">★ ${Number(g.avgRating).toFixed(1)}</span>`
          : `<span class="rating-badge rating-badge--floating rating-badge--empty">Chưa có điểm</span>`}
      </div>
      <div class="detail-sidebar-body">
        <h1>${esc(g.name)}</h1>
        <div class="detail-specs">
          <div class="detail-spec">
            <span class="detail-spec-label">Thể loại</span>
            <span class="detail-spec-val">${esc(g.genre)}</span>
          </div>
          <div class="detail-spec">
            <span class="detail-spec-label">Nền tảng</span>
            <span class="detail-spec-val">${esc(g.platform)}</span>
          </div>
          <div class="detail-spec">
            <span class="detail-spec-label">Phát hành</span>
            <span class="detail-spec-val mono-meta">${g.year || 'Chưa rõ'}</span>
          </div>
        </div>
        <p class="detail-desc">${esc(g.description || 'Chưa có mô tả chi tiết.')}</p>
        <div class="detail-score-box">
          <div class="detail-score-top">
            <span class="${hasScore ? 'score-big' : 'score-big score-big--empty'}">
              ${hasScore ? `★ ${Number(g.avgRating).toFixed(1)} <span class="score-max">/ 10</span>` : 'Chưa có điểm'}
            </span>
            <span class="muted mono-meta">${g.reviewCount} đánh giá</span>
          </div>
          <div class="score-track" aria-hidden="true">
            <div class="score-fill" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
    </div>`;
}

async function loadReviews() {
  const list = await api(`/games/${gameId}/reviews`);
  const me = getUser();
  if (me) {
    const mine = list.find((r) => r.userId === me.id);
    if (mine) {
      setRatingValue(mine.rating);
      $('content').value = mine.content || '';
      $('send').textContent = 'Cập nhật đánh giá';
    }
  }

  const countEl = $('reviewsCountMeta');
  if (countEl) countEl.textContent = `${list.length} nhận xét`;

  $('reviews').innerHTML = list.length
    ? list.map((r) => `
      <article class="card review-card">
        <div class="review-head">
          <div class="review-author">
            <span class="avatar" aria-hidden="true">${esc(avatarInitial(r.username))}</span>
            <div>
              <strong>${esc(r.username)}</strong>
              <div class="muted mono-meta">${fmtDate(r.createdAt)}${r.updatedAt ? ' · Đã cập nhật' : ''}</div>
            </div>
          </div>
          <span class="rating-badge">★ ${r.rating} / 10</span>
        </div>
        <p class="review-body">${esc(r.content || '(Chỉ chấm điểm)')}</p>
      </article>`).join('')
    : '<div class="empty-state"><p>Chưa có đánh giá nào. Hãy là người đầu tiên chấm điểm cho tựa game này!</p></div>';
}

$('reviewForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  $('ok').textContent = '';

  // Kịch bản kiểm thử #3: chưa đăng nhập thì chuyển về trang đăng nhập (giữ link quay lại)
  if (!getToken() || !getUser()) {
    location.href = '/login.html?redirect=' + encodeURIComponent(location.pathname + location.search);
    return;
  }

  const rating = Number($('rating').value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    $('err').textContent = 'Điểm đánh giá phải là số nguyên từ 1 đến 10';
    return;
  }

  const btn = $('send');
  setButtonBusy(btn, true, 'Đang gửi...');
  try {
    await api(`/games/${gameId}/reviews`, {
      method: 'POST',
      body: { rating, content: $('content').value.trim() },
    });
    $('ok').textContent = 'Đã lưu đánh giá của bạn';
    await Promise.all([loadGame(), loadReviews()]);
    btn.dataset.origText = 'Cập nhật đánh giá';
    btn.textContent = 'Cập nhật đánh giá';
  } catch (err) {
    if (err.status === 401) {
      location.href = '/login.html?redirect=' + encodeURIComponent(location.pathname + location.search);
      return;
    }
    $('err').textContent = err.message;
  } finally {
    setButtonBusy(btn, false);
  }
});

initRatingPicker();

if (!gameId || !/^\d+$/.test(gameId)) {
  $('detail').innerHTML = '<div class="card"><p class="error" role="alert">Thiếu hoặc sai mã ID trò chơi.</p></div>';
  $('reviewForm').style.display = 'none';
  $('reviews').innerHTML = '';
} else {
  renderAuthHint();
  loadGame().catch((e) => {
    $('detail').innerHTML = `<div class="card"><p class="error" role="alert">${esc(e.message)}</p></div>`;
    $('reviewForm').style.display = 'none';
  });
  loadReviews().catch((e) => {
    $('reviews').innerHTML = `<div class="card"><p class="error" role="alert">${esc(e.message)}</p></div>`;
  });
}
