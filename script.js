
'use strict';

// ÉLEÓNÓRA — публичная часть сайта
// Все опубликованные данные загружаются из Supabase.

const SUPABASE_URL =
  'https://gfibzjurpeiibruxpxtc.supabase.co';

const SUPABASE_KEY =
  'sb_publishable_Rgb1a9RORIc5r2odqj751w_4N1v9iND';

const API = SUPABASE_URL + '/rest/v1/';

const headers = {
  apikey: SUPABASE_KEY,
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache'
};

const $ = id => document.getElementById(id);

const escapeHtml = value =>
  String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);

let albums = [];
let tracks = [];
let current = -1;
let lang = 'ru';

let activeAlbumLinks = {};
let activeTrackLinks = {};
let selectedAlbumId = null;

let refreshTimer = null;
let loadSequence = 0;
let albumLoadSequence = 0;

const audio = $('siteAudio');

const words = {
  ru: {
    choose: 'Выберите композицию',
    play: 'Слушать альбом',
    count: count => `${count} КОМПОЗИЦИЙ`
  },

  kz: {
    choose: 'Әнді таңдаңыз',
    play: 'Альбомды тыңдау',
    count: count => `${count} ӘН`
  },

  en: {
    choose: 'Choose a track',
    play: 'Listen to album',
    count: count => `${count} TRACKS`
  }
};

function fmt(value) {
  return Number.isFinite(value)
    ? `${Math.floor(value / 60)}:${String(
        Math.floor(value % 60)
      ).padStart(2, '0')}`
    : '0:00';
}

// Отображение списка композиций
function renderTracks() {
  const list = $('trackList');

  if (!list) return;

  list.innerHTML = tracks.map((track, index) => `
    <li>
      <span class="num">
        ${String(index + 1).padStart(2, '0')}
      </span>

      <button
        class="track-play"
        type="button"
        data-track="${index}"
      >
        <span class="track-name">
          ${escapeHtml(track.title)}
        </span>

        <span class="play-symbol">
          ${
            index === current && audio && !audio.paused
              ? 'Ⅱ'
              : '♫'
          }
        </span>
      </button>
    </li>
  `).join('');

  const meta = $('heroMeta');

  if (meta) {
    meta.textContent = words[lang].count(tracks.length);
  }
}

// Отображение альбомов
function renderAlbums() {
  const container = $('albumCards');

  if (!container) return;

  container.innerHTML = albums.map(album => `
    <button
      class="album-card ${
        String(album.id) === String(selectedAlbumId)
          ? 'selected'
          : ''
      }"
      type="button"
      data-album="${escapeHtml(album.id)}"
    >
      <div
        class="album-art"
        ${
          album.cover_url
            ? `style="background-image:url('${escapeHtml(
                album.cover_url
              )}');background-size:cover;background-position:center"`
            : ''
        }
      >
        ${album.cover_url ? '' : escapeHtml(album.title)}
      </div>

      <span>${escapeHtml(album.title)}</span>
    </button>
  `).join('');
}

// Запрос к Supabase
async function get(path) {
  const response = await fetch(API + path, {
    headers,
    cache: 'no-store'
  });

  const body = await response.text();

  if (!response.ok) {
    throw new Error(
      'Supabase ' + response.status + ': ' + body
    );
  }

  return body ? JSON.parse(body) : [];
}

// Ссылки на музыкальные площадки
function applyLinks(links = {}) {
  document.querySelectorAll('[data-platform]').forEach(element => {
    const key = element.dataset.platform;
    const url = links[key] || '';

    if (url && /^https?:\/\//i.test(url)) {
      element.href = url;
      element.target = '_blank';
      element.rel = 'noopener noreferrer';

      element.classList.remove('platform-disabled');

      element.removeAttribute('aria-disabled');
      element.removeAttribute('tabindex');
    } else {
      element.removeAttribute('href');

      element.classList.add('platform-disabled');

      element.setAttribute('aria-disabled', 'true');
      element.setAttribute('tabindex', '-1');
    }
  });
}

// Обновление большой фотографии на первом экране
function updateHeroImage(imageUrl) {
  const hero = document.querySelector('.hero');

  if (!hero) return;

  const safeImage = imageUrl || 'assets/eleonora-hero.jpeg';

  hero.style.setProperty(
    '--hero-album-image',
    `url("${safeImage.replace(/["\\]/g, '')}")`
  );
}

// Загрузка выбранного альбома
async function loadAlbum(album, options = {}) {
  if (!album) return;

  const sequence = ++albumLoadSequence;

  selectedAlbumId = album.id;

  activeAlbumLinks = album.links || {};
  activeTrackLinks = {};

  $('heroAlbum').textContent =
    album.title || 'ÉLEÓNÓRA';

  $('heroMeta').textContent =
    words[lang].count(0);

  const heroImage =
    album.cover_url || 'assets/eleonora-hero.jpeg';

  $('mainCover').src = heroImage;

  $('mainCover').alt =
    album.title || 'ÉLEÓNÓRA';

  updateHeroImage(heroImage);

  applyLinks(activeAlbumLinks);

  renderAlbums();

  const songList = await get(
    'tracks?select=id,title,audio_url,sort_order,links' +
    '&album_id=eq.' +
    encodeURIComponent(album.id) +
    '&published=eq.true' +
    '&order=sort_order.asc'
  );

  if (sequence !== albumLoadSequence) return;

  tracks = Array.isArray(songList)
    ? songList
    : [];

  current = -1;

  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  renderTracks();

  if (!tracks.length) {
    $('nowPlaying').textContent =
      'В этом альбоме пока нет опубликованных песен';
  } else if (!options.keepMessage) {
    $('nowPlaying').textContent =
      words[lang].choose;
  }
}

// Основная загрузка сайта
async function load(options = {}) {
  const status = $('dataStatus');

  if (status) {
    status.textContent =
      'Загружаю опубликованные материалы…';
  }

  const sequence = ++loadSequence;

  try {
    const freshAlbums = await get(
      'albums?select=id,title,description,cover_url,sort_order,published,links' +
      '&published=eq.true' +
      '&order=sort_order.asc'
    );

    if (sequence !== loadSequence) return;

    albums = Array.isArray(freshAlbums)
      ? freshAlbums
      : [];

    if (albums.length) {
      const preferred = albums.find(album =>
        String(album.id) === String(selectedAlbumId)
      );

      const albumToShow = preferred || albums[0];

      await loadAlbum(albumToShow, {
        keepMessage: options.keepMessage
      });

    } else {
      selectedAlbumId = null;

      activeAlbumLinks = {};
      activeTrackLinks = {};

      tracks = [];
      current = -1;

      renderAlbums();
      renderTracks();
      applyLinks({});

      $('heroAlbum').textContent =
        'Новые релизы скоро';

      $('mainCover').src =
        'assets/eleonora-hero.jpeg';

      $('mainCover').alt = 'ÉLEÓNÓRA';

      updateHeroImage('assets/eleonora-hero.jpeg');

      $('nowPlaying').textContent =
        'Новые композиции скоро появятся';

      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    }

    const news = await get(
      'news?select=title,content,created_at' +
      '&published=eq.true' +
      '&order=created_at.desc'
    );

    if (sequence !== loadSequence) return;

    $('newsList').innerHTML = news.length
      ? news.map(item => `
          <article class="news-card">
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.content)}</p>
          </article>
        `).join('')
      : `
          <article class="news-card">
            <h3>Новости скоро появятся</h3>
            <p>Следите за обновлениями ÉLEÓNÓRA.</p>
          </article>
        `;

    if (status) {
      status.textContent =
        'Сайт обновлён: данные загружены из кабинета.';
    }

  } catch (error) {
    console.error('Ошибка загрузки Supabase:', error);

    if (status) {
      status.textContent =
        'Не удалось загрузить данные из Supabase: ' +
        error.message;
    }
  }
}

// Воспроизведение песни
async function play(index) {
  if (!tracks.length || !audio) return;

  current = (index + tracks.length) % tracks.length;

  const track = tracks[current];

  activeTrackLinks = track.links || {};

  $('nowPlaying').textContent = track.title;

  applyLinks(
    Object.keys(activeTrackLinks).length
      ? activeTrackLinks
      : activeAlbumLinks
  );

  audio.src = track.audio_url;

  try {
    await audio.play();
  } catch (error) {
    console.error('Ошибка воспроизведения:', error);

    $('nowPlaying').textContent =
      'Не удалось воспроизвести файл. Проверьте ссылку на аудио.';
  }

  updatePlayer();
}

// Обновление музыкального плеера
function updatePlayer() {
  if (!audio) return;

  $('togglePlay').textContent =
    audio.paused ? '▶' : 'Ⅱ';

  $('playerTime').textContent =
    fmt(audio.currentTime);

  $('playerDuration').textContent =
    fmt(audio.duration);

  if (
    Number.isFinite(audio.duration) &&
    audio.duration > 0
  ) {
    $('seekBar').value = Math.round(
      audio.currentTime / audio.duration * 1000
    );
  }

  document.querySelectorAll('[data-track]').forEach(button => {
    const playing =
      Number(button.dataset.track) === current &&
      !audio.paused;

    button.classList.toggle('is-playing', playing);

    const symbol =
      button.querySelector('.play-symbol');

    if (symbol) {
      symbol.textContent = playing ? 'Ⅱ' : '♫';
    }
  });
}

// Нажатие на песню
$('trackList').addEventListener('click', event => {
  const button = event.target.closest('[data-track]');

  if (button) {
    play(Number(button.dataset.track));
  }
});

// Нажатие на альбом
$('albumCards').addEventListener('click', event => {
  const button = event.target.closest('[data-album]');

  if (!button) return;

  const album = albums.find(item =>
    String(item.id) === String(button.dataset.album)
  );

  if (album) {
    loadAlbum(album).catch(error =>
      console.error(error)
    );
  }
});

// Кнопка слушать альбом
$('listenAlbum').addEventListener('click', () => {
  play(0);
});

// Основная кнопка плеера
$('togglePlay').addEventListener('click', () => {
  if (!tracks.length) return;

  if (current < 0) {
    play(0);
  } else if (audio.paused) {
    audio.play().catch(error =>
      console.error(error)
    );
  } else {
    audio.pause();
  }

  updatePlayer();
});

// Предыдущая песня
$('prevTrack').addEventListener('click', () => {
  if (!tracks.length) return;

  play(
    current <= 0
      ? tracks.length - 1
      : current - 1
  );
});

// Следующая песня
$('nextTrack').addEventListener('click', () => {
  if (!tracks.length) return;

  play(
    current < 0
      ? 0
      : (current + 1) % tracks.length
  );
});

// События аудиоплеера
audio.addEventListener('timeupdate', updatePlayer);
audio.addEventListener('loadedmetadata', updatePlayer);
audio.addEventListener('play', updatePlayer);
audio.addEventListener('pause', updatePlayer);

audio.addEventListener('ended', () => {
  if (tracks.length) {
    play((current + 1) % tracks.length);
  }
});

// Перемотка
$('seekBar').addEventListener('input', event => {
  if (audio.duration) {
    audio.currentTime =
      Number(event.target.value) / 1000 * audio.duration;
  }
});

// Переключение языка
$('lang').addEventListener('change', event => {
  lang = event.target.value in words
    ? event.target.value
    : 'ru';

  renderTracks();
});

// Обновление при возвращении на страницу
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    load({ keepMessage: true });
  }
});

window.addEventListener('focus', () => {
  load({ keepMessage: true });
});

// Автоматическая проверка новых изменений каждые 30 секунд
renderTracks();

load();

refreshTimer = window.setInterval(() => {
  if (!document.hidden) {
    load({ keepMessage: true });
  }
}, 30000);
