
'use strict';

// ÉLEÓNÓRA — административная панель
const URL_BASE = 'https://gfibzjurpeiibruxpxtc.supabase.co';
const KEY = 'sb_publishable_Rgb1a9RORIc5r2odqj751w_4N1v9iND';
const UID = '15c97f03-86a7-4cbd-bf05-c2999e872336';
const BUCKET = 'music';

let token = '';
let user = null;
let albums = [];
let selectedAlbum = null;
let busy = false;

const $ = id => document.getElementById(id);

const platforms = [
  ['yandex', 'Яндекс Музыка'],
  ['spotify', 'Spotify'],
  ['apple', 'Apple Music'],
  ['vk', 'VK Музыка'],
  ['youtube', 'YouTube Music'],
  ['tiktok', 'TikTok']
];

function msg(text) {
  const el = $('status');
  if (el) el.textContent = text;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);
}

function authHeaders(extra = {}) {
  return {
    apikey: KEY,
    Authorization: 'Bearer ' + token,
    ...extra
  };
}

async function request(path, options = {}) {
  const response = await fetch(URL_BASE + path, {
    ...options,
    cache: 'no-store',
    headers: {
      ...authHeaders(),
      ...(options.headers || {})
    }
  });

  const body = await response.text();
  let data = null;

  if (body) {
    try {
      data = JSON.parse(body);
    } catch {
      data = body;
    }
  }

  if (!response.ok) {
    const detail = typeof data === 'string'
      ? data
      : JSON.stringify(data);

    throw new Error(detail || ('HTTP ' + response.status));
  }

  return data;
}

function setBusy(value) {
  busy = value;

  [
    'saveAlbum',
    'saveTrack',
    'saveNews',
    'newAlbum',
    'newTrack'
  ].forEach(id => {
    const button = $(id);
    if (button) button.disabled = value;
  });
}

async function login() {
  msg('Выполняется вход…');

  const response = await fetch(
    URL_BASE + '/auth/v1/token?grant_type=password',
    {
      method: 'POST',
      headers: {
        apikey: KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: $('email').value.trim(),
        password: $('password').value
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.msg ||
      data.message ||
      data.error_description ||
      'Не удалось войти'
    );
  }

  if (data.user?.id !== UID) {
    throw new Error(
      'Эта учётная запись не является разрешённым администратором.'
    );
  }

  token = data.access_token;
  user = data.user;

  $('login').hidden = true;
  $('login').classList.add('hidden');

  $('panel').hidden = false;
  $('panel').classList.remove('hidden');

  $('who').textContent = user.email || '';

  msg('Вход выполнен. Загружаю данные…');

  await refreshAll();

  msg('Готово. Все изменения сохраняются в Supabase.');
}

async function upload(file) {
  if (!file) return null;

  const cleanName = file.name.normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'upload';

  const path = Date.now() + '_' + cleanName;

  const response = await fetch(
    URL_BASE + '/storage/v1/object/' +
    BUCKET + '/' + encodeURIComponent(path),
    {
      method: 'POST',
      headers: authHeaders({
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'true'
      }),
      body: file
    }
  );

  if (!response.ok) {
    throw new Error(
      'Ошибка загрузки файла: ' + await response.text()
    );
  }

  return URL_BASE +
    '/storage/v1/object/public/' +
    BUCKET + '/' + encodeURIComponent(path);
}

function linkFields(containerId, values = {}) {
  const container = $(containerId);
  if (!container) return;

  container.innerHTML = platforms.map(([key, label]) => `
    <div>
      <label>${label}</label>
      <input
        data-link="${key}"
        type="url"
        inputmode="url"
        placeholder="https://…"
        value="${esc(values[key] || '')}"
      >
    </div>
  `).join('');
}

function readLinks(containerId) {
  const result = {};
  const container = $(containerId);

  if (!container) return result;

  container.querySelectorAll('[data-link]').forEach(input => {
    const value = input.value.trim();

    if (value) {
      result[input.dataset.link] = value;
    }
  });

  return result;
}

function clearTrackForm() {
  $('trackId').value = '';
  $('trackTitle').value = '';
  $('audioFile').value = '';
  $('trackPublished').checked = true;

  linkFields('trackLinks');
}

function clearAlbum() {
  selectedAlbum = null;

  $('albumId').value = '';
  $('albumTitle').value = '';
  $('albumDesc').value = '';
  $('albumOrder').value = String(albums.length + 1);

  $('albumPublished').checked = true;
  $('coverFile').value = '';

  linkFields('albumLinks');

  $('trackList').innerHTML =
    '<p class="muted">Сначала сохраните альбом, затем добавляйте песни.</p>';

  clearTrackForm();

  msg('Форма нового альбома.');
}

async function refreshAll(options = {}) {
  const keepSelected = options.keepSelected !== false;

  const previousId = keepSelected
    ? (selectedAlbum?.id || $('albumId').value || '')
    : '';

  albums = await request(
    '/rest/v1/albums?select=*&order=sort_order.asc'
  );

  if (!Array.isArray(albums)) albums = [];

  $('albumList').innerHTML = albums.length
    ? albums.map(album => `
      <div class="item">
        <strong>${esc(album.title)}</strong>
        · ${album.published ? 'опубликован' : 'черновик'}

        <button
          type="button"
          class="secondary"
          data-edit-album="${esc(album.id)}"
        >Изменить</button>
      </div>
    `).join('')
    : '<p class="muted">Альбомов пока нет.</p>';

  $('albumList')
    .querySelectorAll('[data-edit-album]')
    .forEach(button => {
      button.addEventListener('click', () => {
        selectAlbum(button.dataset.editAlbum)
          .catch(error => {
            msg('Ошибка открытия альбома: ' + error.message);
          });
      });
    });

  const news = await request(
    '/rest/v1/news?select=*&order=created_at.desc'
  );

  $('newsList').innerHTML = news.length
    ? news.map(item => `
      <div class="item">
        ${esc(item.title)}
        · ${item.published ? 'опубликована' : 'черновик'}

        <button
          type="button"
          class="danger"
          data-del-news="${esc(item.id)}"
        >Удалить</button>
      </div>
    `).join('')
    : '<p class="muted">Новостей пока нет.</p>';

  $('newsList')
    .querySelectorAll('[data-del-news]')
    .forEach(button => {
      button.addEventListener('click', () => {
        deleteNews(button.dataset.delNews)
          .catch(error => {
            msg('Ошибка удаления новости: ' + error.message);
          });
      });
    });

  const selectedStillExists =
    previousId &&
    albums.some(album =>
      String(album.id) === String(previousId)
    );

  if (selectedStillExists) {
    await selectAlbum(previousId);
  } else if (albums.length) {
    await selectAlbum(albums[0].id);
  } else {
    clearAlbum();
  }
}

async function selectAlbum(id) {
  const album = albums.find(item =>
    String(item.id) === String(id)
  );

  if (!album) {
    throw new Error(
      'Альбом не найден в списке. Обновите страницу.'
    );
  }

  selectedAlbum = album;

  $('albumId').value = album.id;
  $('albumTitle').value = album.title || '';
  $('albumDesc').value = album.description || '';
  $('albumOrder').value = album.sort_order ?? 1;

  $('albumPublished').checked = !!album.published;
  $('coverFile').value = '';

  linkFields('albumLinks', album.links || {});

  clearTrackForm();

  await refreshTracks();

  msg('Открыт альбом: ' + (album.title || 'без названия'));
}

async function refreshTracks() {
  if (!selectedAlbum) {
    $('trackList').innerHTML =
      '<p class="muted">Выберите или создайте альбом.</p>';
    return;
  }

  const list = await request(
    '/rest/v1/tracks?select=*&album_id=eq.' +
    encodeURIComponent(selectedAlbum.id) +
    '&order=sort_order.asc'
  );

  $('trackList').innerHTML = list.length
    ? list.map(track => `
      <div class="item">
        <strong>${esc(track.title)}</strong>
        · ${track.published ? 'опубликована' : 'черновик'}

        <button
          type="button"
          class="secondary"
          data-edit-track="${esc(track.id)}"
        >Изменить</button>

        <button
          type="button"
          class="danger"
          data-del-track="${esc(track.id)}"
        >Удалить</button>
      </div>
    `).join('')
    : '<p class="muted">В этом альбоме пока нет песен.</p>';

  $('trackList')
    .querySelectorAll('[data-edit-track]')
    .forEach(button => {
      button.addEventListener('click', () => {
        const track = list.find(item =>
          String(item.id) === String(button.dataset.editTrack)
        );

        if (!track) return;

        $('trackId').value = track.id;
        $('trackTitle').value = track.title || '';
        $('trackPublished').checked = !!track.published;
        $('audioFile').value = '';

        linkFields('trackLinks', track.links || {});

        msg(
          'Редактирование песни: ' +
          (track.title || 'без названия') +
          '. Если новый MP3 не выбран, прежний файл сохранится.'
        );

        $('trackTitle').scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      });
    });

  $('trackList')
    .querySelectorAll('[data-del-track]')
    .forEach(button => {
      button.addEventListener('click', () => {
        deleteTrack(button.dataset.delTrack)
          .catch(error => {
            msg('Ошибка удаления песни: ' + error.message);
          });
      });
    });
}

async function saveAlbum() {
  const id = $('albumId').value.trim();

  const existing = id
    ? albums.find(item => String(item.id) === String(id))
    : null;

  let coverUrl =
    existing?.cover_url ||
    selectedAlbum?.cover_url ||
    null;

  const file = $('coverFile').files[0];

  if (file) {
    coverUrl = await upload(file);
  }

  const row = {
    title: $('albumTitle').value.trim(),
    description: $('albumDesc').value.trim(),
    sort_order: Number($('albumOrder').value) || 1,
    published: $('albumPublished').checked,
    cover_url: coverUrl,
    links: readLinks('albumLinks')
  };

  if (!row.title) {
    throw new Error('Укажи название альбома.');
  }

  let saved;

  if (id) {
    const result = await request(
      '/rest/v1/albums?id=eq.' + encodeURIComponent(id),
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(row)
      }
    );

    saved = result?.[0];

    if (!saved) {
      saved = { ...existing, ...row, id };
    }
  } else {
    const result = await request('/rest/v1/albums', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(row)
    });

    saved = result?.[0];
  }

  const savedId = saved?.id || id;

  selectedAlbum = saved || null;

  await refreshAll({ keepSelected: false });

  if (savedId) {
    await selectAlbum(savedId);
  }

  msg(
    'Альбом сохранён. Главная страница получит обновлённые данные из Supabase.'
  );
}

async function saveTrack() {
  if (!selectedAlbum) {
    throw new Error('Сначала создай или выбери альбом.');
  }

  const id = $('trackId').value.trim();
  const title = $('trackTitle').value.trim();

  if (!title) {
    throw new Error('Укажи название песни.');
  }

  const file = $('audioFile').files[0];

  let audioUrl = file ? await upload(file) : null;

  if (id && !audioUrl) {
    const oldRows = await request(
      '/rest/v1/tracks?select=audio_url&id=eq.' +
      encodeURIComponent(id)
    );

    audioUrl = oldRows[0]?.audio_url || null;
  }

  if (!audioUrl) {
    throw new Error('Выбери MP3-файл для новой песни.');
  }

  const row = {
    album_id: selectedAlbum.id,
    title,
    audio_url: audioUrl,
    published: $('trackPublished').checked,
    links: readLinks('trackLinks')
  };

  if (id) {
    await request(
      '/rest/v1/tracks?id=eq.' + encodeURIComponent(id),
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(row)
      }
    );
  } else {
    const existing = await request(
      '/rest/v1/tracks?select=id&album_id=eq.' +
      encodeURIComponent(selectedAlbum.id)
    );

    row.sort_order = existing.length + 1;

    await request('/rest/v1/tracks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(row)
    });
  }

  clearTrackForm();

  await refreshTracks();

  msg(
    'Песня сохранена. Публичная страница покажет её, если альбом и песня опубликованы.'
  );
}

async function deleteTrack(id) {
  if (!confirm('Удалить эту песню из каталога?')) return;

  await request(
    '/rest/v1/tracks?id=eq.' + encodeURIComponent(id),
    { method: 'DELETE' }
  );

  clearTrackForm();

  await refreshTracks();

  msg('Песня удалена из каталога. Файл в хранилище оставлен.');
}

async function saveNews() {
  const row = {
    title: $('newsTitle').value.trim(),
    content: $('newsContent').value.trim(),
    published: $('newsPublished').checked
  };

  if (!row.title) {
    throw new Error('Укажи заголовок новости.');
  }

  await request('/rest/v1/news', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify(row)
  });

  $('newsTitle').value = '';
  $('newsContent').value = '';

  await refreshAll();

  msg('Новость сохранена.');
}

async function deleteNews(id) {
  if (!confirm('Удалить новость?')) return;

  await request(
    '/rest/v1/news?id=eq.' + encodeURIComponent(id),
    { method: 'DELETE' }
  );

  await refreshAll();

  msg('Новость удалена.');
}

async function runAction(action, errorPrefix) {
  if (busy) return;

  setBusy(true);

  try {
    await action();
  } catch (error) {
    console.error(error);
    msg(errorPrefix + ': ' + error.message);
  } finally {
    setBusy(false);
  }
}

// Кнопки и события
$('loginBtn').addEventListener('click', () => {
  runAction(login, 'Ошибка входа');
});

$('password').addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    runAction(login, 'Ошибка входа');
  }
});

$('logoutBtn').addEventListener('click', () => {
  token = '';
  user = null;
  albums = [];
  selectedAlbum = null;

  $('panel').hidden = true;
  $('panel').classList.add('hidden');

  $('login').hidden = false;
  $('login').classList.remove('hidden');

  $('password').value = '';

  msg('Вы вышли из кабинета.');
});

$('saveAlbum').addEventListener('click', () => {
  runAction(saveAlbum, 'Ошибка сохранения альбома');
});

$('saveTrack').addEventListener('click', () => {
  runAction(saveTrack, 'Ошибка сохранения песни');
});

$('saveNews').addEventListener('click', () => {
  runAction(saveNews, 'Ошибка сохранения новости');
});

$('newAlbum').addEventListener('click', clearAlbum);

$('newTrack').addEventListener('click', () => {
  clearTrackForm();

  msg(
    'Форма новой песни. Выбранный альбом: ' +
    (selectedAlbum?.title || 'не выбран')
  );
});

linkFields('albumLinks');
linkFields('trackLinks');
