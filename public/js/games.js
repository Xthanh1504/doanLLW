// PHẦN 3 - Danh sách game + thống kê + lọc + sắp xếp + bài viết nổi bật
const $ = (id) => document.getElementById(id);

let searchTimer = null;
let activeController = null;
let hasLoadedOnce = false;

function restoreFiltersFromState() {
  const rawSearch = location.search || sessionStorage.getItem('gamesQuery') || '';
  const params = new URLSearchParams(rawSearch);
  if (params.get('q')) $('q').value = params.get('q');
  if (params.get('sort')) $('sort').value = params.get('sort');
  return {
    genre: params.get('genre') || '',
    platform: params.get('platform') || '',
  };
}

function syncUrlState() {
  const params = new URLSearchParams();
  const q = $('q').value.trim();
  const genre = $('genre').value;
  const platform = $('platform').value;
  const sort = $('sort').value;
  if (q) params.set('q', q);
  if (genre) params.set('genre', genre);
  if (platform) params.set('platform', platform);
  if (sort && sort !== 'default') params.set('sort', sort);

  const qs = params.toString();
  const nextUrl = qs ? `${location.pathname}?${qs}` : location.pathname;
  history.replaceState(null, '', nextUrl);
  sessionStorage.setItem('gamesQuery', qs ? `?${qs}` : '');
}

function updateControlsVisibility() {
  const qVal = $('q').value.trim();
  const hasFilter = Boolean(qVal || $('genre').value || $('platform').value || $('sort').value !== 'default');
  $('clearSearch').style.display = qVal ? 'inline-flex' : 'none';
  $('resetFilter').style.display = hasFilter ? 'inline-flex' : 'none';
}

function resetAllFilters() {
  $('q').value = '';
  $('genre').value = '';
  $('platform').value = '';
  $('sort').value = 'default';
  loadGames();
}

async function loadStats() {
  try {
    const s = await api('/games/stats');
    $('statGames').textContent = s.gameCount;
    $('statMembers').textContent = s.memberCount;
    $('statReviews').textContent = s.reviewCount;
    $('statPosts').textContent = s.postCount;
  } catch {
    $('statPills').innerHTML = `
      <span class="kpi-item">Không tải được thống kê nhanh</span>
      <button type="button" id="retryStatsBtn" class="secondary">Thử lại</button>`;
    const btn = $('retryStatsBtn');
    if (btn) btn.addEventListener('click', loadStats);
  }
}

function renderSpotlight(allGames) {
  if (!Array.isArray(allGames) || !allGames.length) return;
  const featured = [...allGames].sort((a, b) =>
    (b.avgRating || 0) - (a.avgRating || 0) ||
    (b.reviewCount || 0) - (a.reviewCount || 0) ||
    a.id - b.id
  )[0];
  if (!featured) return;

  const badge = $('spotlightBadge');
  if (featured.avgRating) {
    badge.className = 'rating-badge';
    badge.textContent = `★ ${Number(featured.avgRating).toFixed(1)} / 10`;
  } else {
    badge.className = 'rating-badge rating-badge--empty';
    badge.textContent = 'Chưa có điểm';
  }

  $('spotlightTitle').textContent = featured.name;
  const parts = [featured.genre, featured.platform, featured.year].filter(Boolean);
  parts.push(`${featured.reviewCount || 0} đánh giá`);
  $('spotlightMeta').textContent = parts.join(' · ');
  $('spotlightDesc').textContent = featured.description || 'Khám phá đánh giá chi tiết và chia sẻ cảm nhận từ cộng đồng GameHub.';
  $('spotlightLink').href = `/game.html?id=${featured.id}`;

  const img = $('spotlightImg');
  img.alt = `Ảnh minh họa ${featured.name}`;
  img.onerror = () => {
    img.onerror = null;
    img.src = '/images/cover-default.svg';
  };
  img.src = gameCoverUrl(featured);
}

async function loadFilters(initial = {}) {
  $('filterAlert').style.display = 'none';
  try {
    const allGames = await api('/games');
    renderSpotlight(allGames);
    const genreCounts = new Map();
    const platformCounts = new Map();
    allGames.forEach((g) => {
      if (g.genre) genreCounts.set(g.genre, (genreCounts.get(g.genre) || 0) + 1);
      if (g.platform) platformCounts.set(g.platform, (platformCounts.get(g.platform) || 0) + 1);
    });

    $('genre').innerHTML = '<option value="">Mọi thể loại</option>';
    [...genreCounts.keys()].sort().forEach((g) => {
      $('genre').insertAdjacentHTML('beforeend', `<option value="${esc(g)}">${esc(g)} (${genreCounts.get(g)})</option>`);
    });

    $('platform').innerHTML = '<option value="">Mọi nền tảng</option>';
    [...platformCounts.keys()].sort().forEach((p) => {
      $('platform').insertAdjacentHTML('beforeend', `<option value="${esc(p)}">${esc(p)} (${platformCounts.get(p)})</option>`);
    });

    if (initial.genre && genreCounts.has(initial.genre)) $('genre').value = initial.genre;
    if (initial.platform && platformCounts.has(initial.platform)) $('platform').value = initial.platform;
  } catch (e) {
    $('filterAlert').style.display = 'block';
    $('filterAlert').innerHTML = `Không tải được bộ lọc (${esc(e.message)}). <button type="button" id="retryFilterBtn" class="secondary">Tải lại bộ lọc</button>`;
    const btn = $('retryFilterBtn');
    if (btn) btn.addEventListener('click', () => loadFilters(initial));
  }
}

function sortGames(games, mode) {
  const list = [...games];
  if (mode === 'rating') {
    list.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || b.reviewCount - a.reviewCount);
  } else if (mode === 'reviews') {
    list.sort((a, b) => b.reviewCount - a.reviewCount || (b.avgRating || 0) - (a.avgRating || 0));
  } else if (mode === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }
  return list;
}

async function loadGames() {
  updateControlsVisibility();
  syncUrlState();

  if (activeController) activeController.abort();
  activeController = new AbortController();

  const listEl = $('list');
  listEl.setAttribute('aria-busy', 'true');
  if (!hasLoadedOnce) {
    listEl.innerHTML = `
      <div class="skeleton-card" aria-hidden="true"></div>
      <div class="skeleton-card" aria-hidden="true"></div>
      <div class="skeleton-card" aria-hidden="true"></div>`;
  } else {
    listEl.classList.add('is-loading');
  }

  try {
    const qs = new URLSearchParams({
      q: $('q').value.trim(),
      genre: $('genre').value,
      platform: $('platform').value,
    });
    const rawGames = await api('/games?' + qs, { signal: activeController.signal });
    const games = sortGames(rawGames, $('sort').value);
    hasLoadedOnce = true;

    $('resultSummary').textContent = `Hiển thị ${games.length} trò chơi${$('q').value.trim() ? ` cho "${$('q').value.trim()}"` : ''}.`;

    listEl.innerHTML = games.length
      ? games.map((g) => {
        const metaParts = [
          `<span class="genre-label">${esc(g.genre)}</span>`,
          `<span>${esc(g.platform)}</span>`,
          g.year ? `<span class="mono-meta">${g.year}</span>` : '',
          `<span class="mono-meta">${g.reviewCount} đánh giá</span>`,
        ].filter(Boolean).join(' <span aria-hidden="true">·</span> ');

        return `
        <a class="card game-card" href="/game.html?id=${g.id}">
          <div class="game-cover-wrap">
            <img class="game-cover" src="${gameCoverUrl(g)}" alt="Ảnh minh họa ${esc(g.name)}" loading="lazy" onerror="this.onerror=null;this.src='/images/cover-default.svg'">
            ${g.avgRating
              ? `<span class="rating-badge rating-badge--floating">★ ${Number(g.avgRating).toFixed(1)}</span>`
              : `<span class="rating-badge rating-badge--floating rating-badge--empty">Chưa có điểm</span>`}
          </div>
          <div class="game-body">
            <h3>${esc(g.name)}</h3>
            <div class="game-submeta">${metaParts}</div>
            <p class="game-desc">${esc(g.description || 'Chưa có mô tả chi tiết.')}</p>
          </div>
        </a>`;
      }).join('')
      : `<div class="empty-state">
           <p>Không tìm thấy trò chơi nào phù hợp với từ khóa hoặc bộ lọc hiện tại.</p>
           <button type="button" id="emptyResetBtn" class="secondary">Đặt lại bộ lọc</button>
         </div>`;

    const emptyResetBtn = $('emptyResetBtn');
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetAllFilters);
  } catch (e) {
    if (e.name === 'AbortError') return;
    $('resultSummary').textContent = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <p class="error" role="alert">Không thể tải danh sách game: ${esc(e.message)}</p>
        <button type="button" id="retryGamesBtn" class="secondary">Thử lại</button>
      </div>`;
    const retryBtn = $('retryGamesBtn');
    if (retryBtn) retryBtn.addEventListener('click', loadGames);
  } finally {
    listEl.classList.remove('is-loading');
    listEl.setAttribute('aria-busy', 'false');
  }
}

async function loadLatestPosts() {
  try {
    const posts = (await api('/posts')).slice(0, 3);
    $('latestPosts').innerHTML = posts.length
      ? posts.map((p) => `
        <a class="card post-mini-card" href="/posts.html#post-${p.id}">
          <div>
            <h3>${esc(p.title)}</h3>
            <p class="game-desc">${esc(p.content)}</p>
          </div>
          <div class="muted">${esc(p.username)} · ${fmtDate(p.createdAt)} · ${p.commentCount} bình luận</div>
        </a>`).join('')
      : '<p class="muted">Chưa có bài viết cộng đồng nào.</p>';
  } catch {
    $('latestPosts').innerHTML = '<p class="muted">Không tải được bài viết mới nhất.</p>';
  }
}

$('q').addEventListener('input', () => {
  updateControlsVisibility();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadGames, 250);
});

['genre', 'platform', 'sort'].forEach((id) => $(id).addEventListener('change', loadGames));
$('resetFilter').addEventListener('click', resetAllFilters);
$('clearSearch').addEventListener('click', () => {
  $('q').value = '';
  $('q').focus();
  loadGames();
});

// Phím tắt `/` nhảy nhanh vào ô tìm kiếm, `Esc` xóa nhanh khi đang tìm
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
    e.preventDefault();
    $('q').focus();
  } else if (e.key === 'Escape' && document.activeElement === $('q')) {
    if ($('q').value) {
      $('q').value = '';
      loadGames();
    } else {
      $('q').blur();
    }
  }
});

const initialFilters = restoreFiltersFromState();
loadStats();
loadLatestPosts();
loadFilters(initialFilters).then(loadGames);
