'use strict';

const URL_BASE = 'https://gfibzjurpeiibruxpxtc.supabase.co';
const KEY = 'sb_publishable_Rgb1a9RORIc5r2odqj751w_4N1v9iND';
const UID = '15c97f03-86a7-4cbd-bf05-c2999e872336';
const BUCKET = 'music';

let token = '';
let user = null;
let albums = [];
let selectedAlbum = null;
let tracks = [];

const $ = id => document.getElementById(id);

function status(message, error = false) {
  const el = $('status');
  if (el) {
    el.textContent = message;
    el.style.color = error ? '#ff8b8b' : '#d9bd79';
  }
}

function headers(extra = {}) {
  return {
    apikey: KEY,
    Authorization: `Bearer ${token || KEY}`,
    ...extra
  };
}

async function request(path, options = {}) {
  const r = await fetch(URL_BASE + path, {
    ...options,
    headers: {
      ...headers(),
      ...(options.headers || {})
    }
  });

  const raw = await r.text();
  let data;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!r.ok) {
    throw new Error(
      data?.message ||
      data?.msg ||
      data?.hint ||
      raw ||
      `HTTP ${r.status}`
    );
  }

  return data;
}

const restHeaders = () => ({
  'Content-Type': 'application/json',
  Prefer: 'return=representation'
});

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

/* ИСПРАВЛЕННОЕ ОТОБРАЖЕНИЕ ПАНЕЛИ */

function showPanel(on) {
  const login = $('login');
  const panel = $('panel');

  if (login) {
    if (on) {
      login.hidden = true;
      login.style.display = 'none';
    } else {
      login.hidden = false;
      login.style.removeProperty('display');
    }
  }

  if (panel) {
    if (on) {
      panel.hidden = false;
      panel.style.removeProperty('display');
    } else {
      panel.hidden = true;
      panel.style.display = 'none';
    }
  }

  if ($('who')) {
    $('who').textContent = user?.email || '';
  }
}

/* ССЫЛКИ НА ПЛОЩАДКИ */

function linksRead(id) {
  const el = $(id);
  if (!el) return {};

  if ('value' in el && el.value.trim()) {
    try {
      return JSON.parse(el.value);
    } catch {
      throw new Error(`Проверь формат ссылок в поле ${id}.`);
    }
  }

  const out = {};

  el.querySelectorAll('input,textarea').forEach(x => {
    const k = x.dataset.platform || x.name || x.id;

    if (k && x.value.trim()) {
      out[k] = x.value.trim();
    }
  });

  return out;
}

function linksWrite(id, value) {
  const el = $(id);
  if (!el) return;

  const v = value && typeof value === 'object' ? value : {};

  if ('value' in el) {
    el.value = JSON.stringify(v, null, 2);
    return;
  }

  el.querySelectorAll('input,textarea').forEach(x => {
    const k = x.dataset.platform || x.name || x.id;
    if (k) x.value = v[k] || '';
  });
}

/* ВХОД */

async function login() {
  const email = $('email')?.value.trim();
  const password = $('password')?.value;

  if (!email || !password) {
    throw new Error('Введите email и пароль.');
  }

  status('Выполняется вход…');

  const r = await fetch(
    `${URL_BASE}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    }
  );

  const d = await r.json();

  if (!r.ok) {
    throw new Error(d.msg || d.message || 'Ошибка входа.');
  }

  if (d.user?.id !== UID) {
    throw new Error('У этого аккаунта нет доступа к кабинету.');
  }

  token = d.access_token;
  user = d.user;

  showPanel(true);

  status('Вход выполнен. Загружаю данные…');

  await refreshAll();

  status('Вы вошли. Данные загружены.');
}

async function logout() {
  try {
    if (token) {
      await fetch(`${URL_BASE}/auth/v1/logout`, {
        method: 'POST',
        headers: headers()
      });
    }
  } catch (_) {}

  token = '';
  user = null;
  selectedAlbum = null;
  albums = [];
  tracks = [];

  showPanel(false);
  status('Вы вышли из кабинета.');
}

/* ЗАГРУЗКА ДАННЫХ */

async function refreshAll() {
  const [a, n] = await Promise.all([
    request('/rest/v1/albums?select=*&order=sort_order.asc,created_at.desc'),
    request('/rest/v1/news?select=*&order=created_at.desc')
  ]);

  albums = Array.isArray(a) ? a : [];

  renderAlbums();
  renderNews(Array.isArray(n) ? n : []);

  if (selectedAlbum) {
    selectedAlbum =
      albums.find(x => String(x.id) === String(selectedAlbum.id)) || null;
  }

  if (!selectedAlbum && albums.length) {
    selectedAlbum = albums[0];
  }

  if (selectedAlbum) {
    await selectAlbum(selectedAlbum.id);
  } else {
    clearAlbum();
    renderTracks([]);
  }
}

/* АЛЬБОМЫ */

function renderAlbums() {
  const root = $('albumList');
  if (!root) return;

  root.innerHTML = '';

  if (!albums.length) {
    root.textContent = 'Альбомов пока нет.';
    return;
  }

  albums.forEach(a => {
    const row = document.createElement('div');
    row.className = 'list-row';

    row.innerHTML = `
      <span>${esc(a.title)}</span>
      <button type="button" data-album="${esc(a.id)}">
        Изменить
      </button>
    `;

    root.appendChild(row);
  });

  root.querySelectorAll('[data-album]').forEach(b => {
    b.addEventListener('click', () => selectAlbum(b.dataset.album));
  });
}

async function selectAlbum(id) {
  selectedAlbum = albums.find(
    a => String(a.id) === String(id)
  );

  if (!selectedAlbum) return;

  if ($('albumId')) $('albumId').value = selectedAlbum.id || '';
  if ($('albumTitle')) $('albumTitle').value = selectedAlbum.title || '';
  if ($('albumDesc')) $('albumDesc').value = selectedAlbum.description || '';
  if ($('albumOrder')) $('albumOrder').value = selectedAlbum.sort_order ?? 0;

  if ($('albumPublished')) {
    $('albumPublished').checked = !!selectedAlbum.published;
  }

  linksWrite('albumLinks', selectedAlbum.links || {});

  await refreshTracks();
}

function clearAlbum() {
  selectedAlbum = null;

  if ($('albumId')) $('albumId').value = '';
  if ($('albumTitle')) $('albumTitle').value = '';
  if ($('albumDesc')) $('albumDesc').value = '';
  if ($('albumOrder')) $('albumOrder').value = '0';
  if ($('coverFile')) $('coverFile').value = '';

  if ($('albumPublished')) {
    $('albumPublished').checked = true;
  }

  linksWrite('albumLinks', {});
  renderTracks([]);
}

/* ЗАГРУЗКА ФАЙЛОВ */

function cleanFileName(name) {
  const ext = (name.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const base = name
    .replace(/\.[^.]+$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'upload';

  return `${Date.now()}_${base}.${ext}`;
}

async function upload(file) {
  if (!file) return '';

  const name = cleanFileName(file.name);

  const r = await fetch(
    `${URL_BASE}/storage/v1/object/${BUCKET}/${encodeURIComponent(name)}`,
    {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: file
    }
  );

  const raw = await r.text();
  let d;

  try {
    d = raw ? JSON.parse(raw) : null;
  } catch {
    d = raw;
  }

  if (!r.ok) {
    throw new Error(
      d?.message || d?.error || raw || 'Ошибка загрузки файла.'
    );
  }

  return `${URL_BASE}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(name)}`;
}

/* СОХРАНЕНИЕ АЛЬБОМА */

async function saveAlbum() {
  if (!token) {
    throw new Error('Сначала войдите в кабинет.');
  }

  const title = $('albumTitle')?.value.trim();

  if (!title) {
    throw new Error('Введите название альбома.');
  }

  status('Сохраняю альбом…');

  let cover_url = selectedAlbum?.cover_url || '';

  const file = $('coverFile')?.files?.[0];

  if (file) {
    cover_url = await upload(file);
  }

  const payload = {
    title,
    description: $('albumDesc')?.value.trim() || '',
    sort_order: Number($('albumOrder')?.value || 0),
    published: !!$('albumPublished')?.checked,
    cover_url,
    links: linksRead('albumLinks')
  };

  const id = $('albumId')?.value || selectedAlbum?.id;

  const rows = await request(
    id
      ? `/rest/v1/albums?id=eq.${encodeURIComponent(id)}`
      : '/rest/v1/albums',
    {
      method: id ? 'PATCH' : 'POST',
      headers: restHeaders(),
      body: JSON.stringify(payload)
    }
  );

  if (rows?.[0]) {
    selectedAlbum = rows[0];
  }

  await refreshAll();

  status('Альбом сохранён.');
}

/* ТРЕКИ */

async function refreshTracks() {
  if (!selectedAlbum?.id) {
    renderTracks([]);
    return;
  }

  const r = await request(
    `/rest/v1/tracks?select=*&album_id=eq.${encodeURIComponent(selectedAlbum.id)}&order=sort_order.asc,created_at.asc`
  );

  tracks = Array.isArray(r) ? r : [];

  renderTracks(tracks);
}

function renderTracks(items) {
  const root = $('trackList');
  if (!root) return;

  root.innerHTML = '';

  if (!items.length) {
    root.textContent = 'В этом альбоме пока нет треков.';
    return;
  }

  items.forEach(t => {
    const row = document.createElement('div');
    row.className = 'list-row';

    row.innerHTML = `
      <span>${esc(t.title)}</span>
      <button type="button" data-track="${esc(t.id)}">
        Изменить
      </button>
      <button type="button" data-delete="${esc(t.id)}">
        Удалить
      </button>
    `;

    root.appendChild(row);
  });

  root.querySelectorAll('[data-track]').forEach(b => {
    b.addEventListener('click', () => editTrack(b.dataset.track));
  });

  root.querySelectorAll('[data-delete]').forEach(b => {
    b.addEventListener('click', () => deleteTrack(b.dataset.delete));
  });
}

function editTrack(id) {
  const t = tracks.find(x => String(x.id) === String(id));

  if (!t) return;

  if ($('trackId')) $('trackId').value = t.id;
  if ($('trackTitle')) $('trackTitle').value = t.title || '';
  if ($('trackPublished')) $('trackPublished').checked = !!t.published;
  if ($('audioFile')) $('audioFile').value = '';

  linksWrite('trackLinks', t.links || {});

  status(`Редактируется: ${t.title}`);
}

function clearTrack() {
  if ($('trackId')) $('trackId').value = '';
  if ($('trackTitle')) $('trackTitle').value = '';
  if ($('audioFile')) $('audioFile').value = '';

  if ($('trackPublished')) {
    $('trackPublished').checked = true;
  }

  linksWrite('trackLinks', {});
}

async function saveTrack() {
  if (!token) {
    throw new Error('Сначала войдите в кабинет.');
  }

  if (!selectedAlbum?.id) {
    throw new Error('Сначала выберите альбом.');
  }

  const title = $('trackTitle')?.value.trim();

  if (!title) {
    throw new Error('Введите название песни.');
  }

  status('Сохраняю трек…');

  const id = $('trackId')?.value;

  const old = tracks.find(
    t => String(t.id) === String(id)
  );

  let audio_url = old?.audio_url || '';

  const file = $('audioFile')?.files?.[0];

  if (file) {
    audio_url = await upload(file);
  }

  if (!audio_url) {
    throw new Error('Выберите аудиофайл.');
  }

  const payload = {
    album_id: selectedAlbum.id,
    title,
    audio_url,
    published: !!$('trackPublished')?.checked,
    sort_order: old?.sort_order ?? tracks.length,
    links: linksRead('trackLinks')
  };

  await request(
    id
      ? `/rest/v1/tracks?id=eq.${encodeURIComponent(id)}`
      : '/rest/v1/tracks',
    {
      method: id ? 'PATCH' : 'POST',
      headers: restHeaders(),
      body: JSON.stringify(payload)
    }
  );

  await refreshTracks();

  clearTrack();

  status('Трек сохранён.');
}

/* УДАЛЕНИЕ ТРЕКА */

async function deleteTrack(id) {
  if (!confirm('Удалить этот трек?')) return;

  await request(
    `/rest/v1/tracks?id=eq.${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' }
    }
  );

  await refreshTracks();

  status('Трек удалён.');
}

/* НОВОСТИ */

async function saveNews() {
  if (!token) {
    throw new Error('Сначала войдите в кабинет.');
  }

  const title = $('newsTitle')?.value.trim();
  const content = $('newsContent')?.value.trim();

  if (!title || !content) {
    throw new Error('Заполните заголовок и текст новости.');
  }

  status('Сохраняю новость…');

  await request('/rest/v1/news', {
    method: 'POST',
    headers: restHeaders(),
    body: JSON.stringify({
      title,
      content,
      published: !!$('newsPublished')?.checked
    })
  });

  if ($('newsTitle')) $('newsTitle').value = '';
  if ($('newsContent')) $('newsContent').value = '';
  if ($('newsPublished')) $('newsPublished').checked = true;

  const n = await request(
    '/rest/v1/news?select=*&order=created_at.desc'
  );

  renderNews(Array.isArray(n) ? n : []);

  status('Новость сохранена.');
}

function renderNews(items) {
  const root = $('newsList');
  if (!root) return;

  root.innerHTML = '';

  if (!items.length) {
    root.textContent = 'Новостей пока нет.';
    return;
  }

  items.forEach(n => {
    const row = document.createElement('div');
    row.className = 'list-row';
    row.textContent = n.title || 'Без названия';
    root.appendChild(row);
  });
}

/* ОБРАБОТЧИКИ КНОПОК */

function action(fn) {
  return async () => {
    try {
      await fn();
    } catch (e) {
      console.error(e);
      status(`Ошибка сохранения: ${e.message}`, true);
    }
  };
}

document.addEventListener('DOMContentLoaded', () => {
  $('loginBtn')?.addEventListener('click', action(login));
  $('logoutBtn')?.addEventListener('click', action(logout));

  $('saveAlbum')?.addEventListener('click', action(saveAlbum));
  $('saveTrack')?.addEventListener('click', action(saveTrack));
  $('saveNews')?.addEventListener('click', action(saveNews));

  $('newAlbum')?.addEventListener('click', clearAlbum);
  $('newTrack')?.addEventListener('click', clearTrack);

  showPanel(false);

  status('Введите email и пароль администратора.');
});