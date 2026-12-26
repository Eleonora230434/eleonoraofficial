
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
let creatingAlbum = false;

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
    throw new Error(
      typeof data === 'string' ? data : JSON.stringify(data)
    );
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

  await refreshAll({ keepSelected: false });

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
    if (value) result[input.dataset.link] = value;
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
  creatingAlbum = true;

  $('albumId').value = '';
  $('albumTitle').value = '';
  $('albumDesc').value = '';
  $('albumOrder').value = String(albums.length + 1);
  $('albumPublished').checked = true;
  $('coverFile').value = '';

  linkFields('albumLinks');

  $('trackList').innerHTML =
    '<p class="muted">Сначала сохраните новый альбом, затем добавляйте песни.</p>';

  clearTrackForm();

  msg('Создание нового альбома. Старые альбомы останутся в коллекции.');
}

async function refreshAll(options = {}) {
  const keepSelected = options.keepSelected !== false;

  const previousId = keepSelected
    ? (selectedAlbum?.id || $('albumId').value || '')
    : '';

  albums = await request(
    '/rest/v1/albums?select=*&order=sort_order.asc,created_at.desc'
  );

  if (!Array.isArray(albums)) albums = [];

  $('albumList').innerHTML = albums.length
    ? albums.map((album, index) => `
      <div class="item">
        <strong>${esc(album.title)}</strong>
        · ${index === 0 ? 'главный альбом' : 'в коллекции'}
        · ${album.published ? 'опубликован' : 'черновик'}

        <button
          type="button"
          class="secondary"
          data-edit-album="${esc(album.id)}"
        >Изменить</button>

        ${index !== 0 ? `
          <button
            type="button"
            data-main-album="${esc(album.id)}"
          >Сделать главным</button>

          <button
            type="button"
            class="danger"
            data-del-album="${esc(album.id)}"
          >Удалить</button>
        ` : ''}
      </div>
    `).join('')
    : '<p class="muted">Альбомов пока нет.</p>';

  $('albumList').querySelectorAll('[data-edit-album]')
    .forEach(button => {
      button.addEventListener('click', () => {
        selectAlbum(button.dataset.editAlbum).catch(error => {
          msg('Ошибка открытия альбома: ' + error.message);
        });
      });
    });

  $('albumList').querySelectorAll('[data-main-album]')
    .forEach(button => {
      button.addEventListener('click', () => {
        runAction(
          () => setMainAlbum(button.dataset.mainAlbum),
          'Ошибка переключения альбома'
        );
      });
    });

  $('albumList').querySelectorAll('[data-del-album]')
    .forEach(button => {
      button.addEventListener('click', () => {
        runAction(
          () => deleteAlbum(button.dataset.delAlbum),
          'Ошибка удаления альбома'
        );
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

  $('newsList').querySelectorAll('[data-del-news]')
    .forEach(button => {
      button.addEventListener('click', () => {
        deleteNews(button.dataset.delNews).catch(error => {
          msg('Ошибка удаления новости: ' + error.message);
        });
      });
    });

  if (previousId && albums.some(a => String(a.id) === String(previousId))) {
    await selectAlbum(previousId);
  } else if (albums.length) {
    await selectAlbum(albums[0].id);
  } else {
    clearAlbum();
  }
}

async function setMainAlbum(id) {
  const chosen = albums.find(a => String(a.id) === String(id));

  if (!chosen) {
    throw new Error('Альбом не найден.');
  }

  const ordered = [
    chosen,
    ...albums.filter(a => String(a.id) !== String(id))
  ];

  for (let i = 0; i < ordered.length; i++) {
    await request(
      '/rest/v1/albums?id=eq.' + encodeURIComponent(ordered[i].id),
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          sort_order: i
        })
      }
    );
  }

  await refreshAll({ keepSelected: false });

  msg('Главный альбом изменён: ' + chosen.title);
}

async function deleteAlbum(id) {
  const album = albums.find(item => String(item.id) === String(id));

  if (!album) {
    throw new Error('Альбом не найден.');
  }

  const mainAlbum = albums[0];

  if (mainAlbum && String(mainAlbum.id) === String(id)) {
    throw new Error('Нельзя удалить главный альбом.');
  }

  const confirmed = confirm(
    'Удалить альбом «' + album.title + '»?\n\n' +
    'Записи всех песен этого альбома также будут удалены.\n' +
    'Главный альбом «' + (mainAlbum?.title || '') + '» останется без изменений.\n\n' +
    'Продолжить?'
  );

  if (!confirmed) return;

  await request(
    '/rest/v1/albums?id=eq.' + encodeURIComponent(id),
    {
      method: 'DELETE',
      headers: {
        Prefer: 'return=minimal'
      }
    }
  );

  if (selectedAlbum && String(selectedAlbum.id) === String(id)) {
    selectedAlbum = null;
    creatingAlbum = false;
  }

  await refreshAll({ keepSelected: false });

  msg('Тестовый альбом «' + album.title + '» удалён из каталога.');
}

async function selectAlbum(id) {
  const album = albums.find(item => String(item.id) === String(id));

  if (!album) {
    throw new Error('Альбом не найден. Обновите страницу.');
  }

  creatingAlbum = false;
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

  const albumId = selectedAlbum.id;

  const list = await request(
    '/rest/v1/tracks?select=*&album_id=eq.' +
    encodeURIComponent(albumId) +
    '&order=sort_order.asc'
  );

  if (!selectedAlbum || String(selectedAlbum.id) !== String(albumId)) {
    return;
  }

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

  $('trackList').querySelectorAll('[data-edit-track]')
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

        msg('Редактирование песни: ' + (track.title || 'без названия'));
      });
    });

  $('trackList').querySelectorAll('[data-del-track]')
    .forEach(button => {
      button.addEventListener('click', () => {
        deleteTrack(button.dataset.delTrack).catch(error => {
          msg('Ошибка удаления песни: ' + error.message);
        });
      });
    });
}

async function saveAlbum() {
  const id = $('albumId').value.trim();

  if (creatingAlbum && id) {
    throw new Error(
      'ID старого альбома не очищен. Нажми «Новый альбом» ещё раз.'
    );
  }

  const existing = id
    ? albums.find(item => String(item.id) === String(id))
    : null;

  if (id && !existing) {
    throw new Error(
      'Не удалось подтвердить выбранный альбом. Обнови страницу.'
    );
  }

  const title = $('albumTitle').value.trim();

  if (!title) {
    throw new Error('Укажи название альбома.');
  }

  let coverUrl = existing?.cover_url || null;
  const file = $('coverFile').files[0];

  if (file) {
    coverUrl = await upload(file);
  }

  const row = {
    title,
    description: $('albumDesc').value.trim(),
    sort_order: Number($('albumOrder').value) || 1,
    published: $('albumPublished').checked,
    cover_url: coverUrl,
    links: readLinks('albumLinks')
  };

  let saved;

  if (creatingAlbum || !id) {
    msg('Создаю отдельную запись нового альбома…');

    const result = await request('/rest/v1/albums', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(row)
    });

    if (!Array.isArray(result) || !result[0]?.id) {
      throw new Error(
        'Supabase не вернул созданный альбом. Проверь таблицу albums. Не нажимай сохранение повторно.'
      );
    }

    saved = result[0];
  } else {
    msg('Сохраняю изменения выбранного альбома…');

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

    if (!Array.isArray(result) || !result[0]?.id) {
      throw new Error('Supabase не подтвердил обновление альбома.');
    }

    saved = result[0];
  }

  creatingAlbum = false;
  selectedAlbum = saved;

  await refreshAll({ keepSelected: false });
  await selectAlbum(saved.id);

  msg(
    'Альбом «' + saved.title +
    '» сохранён. ID: ' + saved.id
  );
}

async function saveTrack() {
  if (!selectedAlbum || creatingAlbum) {
    throw new Error('Сначала сохрани новый альбом, затем добавляй песни.');
  }

  const albumId = selectedAlbum.id;
  const id = $('trackId').value.trim();
  const title = $('trackTitle').value.trim();

  if (!title) {
    throw new Error('Укажи название песни.');
  }

  const file = $('audioFile').files[0];
  let audioUrl = file ? await upload(file) : null;

  if (id && !audioUrl) {
    const oldRows = await request(
      '/rest/v1/tracks?select=audio_url,album_id&id=eq.' +
      encodeURIComponent(id)
    );

    if (!oldRows.length || String(oldRows[0].album_id) !== String(albumId)) {
      throw new Error('Песня не принадлежит выбранному альбому.');
    }

    audioUrl = oldRows[0].audio_url || null;
  }

  if (!audioUrl) {
    throw new Error('Выбери MP3-файл для новой песни.');
  }

  const row = {
    album_id: albumId,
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
      encodeURIComponent(albumId)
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

  if (selectedAlbum && String(selectedAlbum.id) === String(albumId)) {
    clearTrackForm();
    await refreshTracks();
  }

  msg('Песня сохранена в альбоме.');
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
  creatingAlbum = false;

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
