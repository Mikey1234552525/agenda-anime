// Agenda anime — données côté client via l'API publique Jikan (MyAnimeList).
// Adkami n'a pas d'API et bloque les appels serveur (Cloudflare) : on ne
// prétend donc pas scraper Adkami. Les fiches renvoient vers Adkami et MAL.

const DAYS = [
  { key: 'monday', label: 'Lun', full: 'Lundi' },
  { key: 'tuesday', label: 'Mar', full: 'Mardi' },
  { key: 'wednesday', label: 'Mer', full: 'Mercredi' },
  { key: 'thursday', label: 'Jeu', full: 'Jeudi' },
  { key: 'friday', label: 'Ven', full: 'Vendredi' },
  { key: 'saturday', label: 'Sam', full: 'Samedi' },
  { key: 'sunday', label: 'Dim', full: 'Dimanche' },
];

// JS : 0 = dimanche … 6 = samedi. DAYS commence lundi.
const JS_DAY_TO_INDEX = [6, 0, 1, 2, 3, 4, 5];

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 h
const FOLLOWED_KEY = 'agenda-anime-followed';
const SNAPSHOT_KEY = 'agenda-anime-followed-info';

const daysNav = document.getElementById('days');
const searchInput = document.getElementById('search');
const followedFilterBtn = document.getElementById('followedFilter');
const statusEl = document.getElementById('status');
const animeListEl = document.getElementById('animeList');
const dayTitleEl = document.getElementById('dayTitle');
const emptyMsgEl = document.getElementById('emptyMsg');
const followedSection = document.getElementById('followedSection');
const followedListEl = document.getElementById('followedList');
const installBtn = document.getElementById('installBtn');

let currentDay = DAYS[JS_DAY_TO_INDEX[new Date().getDay()]].key;
let currentItems = [];
let onlyFollowed = false;

function getFollowed() {
  try { return JSON.parse(localStorage.getItem(FOLLOWED_KEY) || '[]'); }
  catch { return []; }
}

function getSnapshots() {
  try { return JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || '{}'); }
  catch { return {}; }
}

function saveFollowed(ids, snapshots) {
  localStorage.setItem(FOLLOWED_KEY, JSON.stringify(ids));
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshots));
}

function isFollowed(malId) {
  return getFollowed().includes(malId);
}

function toggleFollow(anime) {
  const ids = getFollowed();
  const snapshots = getSnapshots();
  const i = ids.indexOf(anime.mal_id);
  if (i >= 0) {
    ids.splice(i, 1);
    delete snapshots[anime.mal_id];
  } else {
    ids.push(anime.mal_id);
    snapshots[anime.mal_id] = {
      title: anime.title_english || anime.title,
      image: anime.images && anime.images.jpg ? anime.images.jpg.image_url : '',
      day: currentDay,
      url: anime.url || '',
    };
  }
  saveFollowed(ids, snapshots);
  renderList();
  renderFollowedSection();
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shortSynopsis(text) {
  if (!text) return '';
  return text.length > 160 ? text.slice(0, 157).trim() + '…' : text;
}

function dayLabel(key) {
  const d = DAYS.find((x) => x.key === key);
  return d ? d.full : key;
}

async function fetchFromJikan(dayKey) {
  const cacheKey = 'agenda-anime-cache-' + dayKey;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached.ts && Date.now() - cached.ts < CACHE_TTL_MS && Array.isArray(cached.data)) {
        return { items: cached.data, fromCache: true };
      }
    }
  } catch { /* cache illisible : on refait l'appel */ }

  const url = 'https://api.jikan.moe/v4/schedules?filter=' + dayKey + '&sfw=true&limit=25';
  const res = await fetch(url);
  if (!res.ok) throw new Error('API Jikan indisponible (HTTP ' + res.status + ')');
  const json = await res.json();
  const items = Array.isArray(json.data) ? json.data : [];
  try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: items })); } catch { /* stockage plein */ }
  return { items, fromCache: false };
}

async function fetchFallback() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) return [];
    const json = await res.json();
    const days = json.days || {};
    return days[currentDay] || [];
  } catch { return []; }
}

function renderDays() {
  daysNav.innerHTML = '';
  DAYS.forEach((d) => {
    const btn = document.createElement('button');
    btn.className = 'day-btn' + (d.key === currentDay ? ' active' : '');
    btn.textContent = d.label;
    btn.setAttribute('aria-label', d.full);
    btn.addEventListener('click', () => {
      currentDay = d.key;
      renderDays();
      loadDay();
    });
    daysNav.appendChild(btn);
  });
}

function renderList() {
  const q = searchInput.value.trim().toLowerCase();
  const followed = getFollowed();
  let items = currentItems;
  if (onlyFollowed) items = items.filter((a) => followed.includes(a.mal_id));
  if (q) {
    items = items.filter((a) => {
      const hay = ((a.title || '') + ' ' + (a.title_english || '') + ' ' + (a.title_japanese || '')).toLowerCase();
      return hay.includes(q);
    });
  }

  dayTitleEl.textContent = 'Sorties — ' + dayLabel(currentDay) + (onlyFollowed ? ' · Mes suivis' : '');
  animeListEl.innerHTML = '';
  emptyMsgEl.hidden = items.length > 0;

  items.forEach((a) => {
    const li = document.createElement('li');
    li.className = 'card';
    const img = a.images && a.images.jpg ? a.images.jpg.image_url : '';
    const title = a.title_english || a.title || 'Sans titre';
    const time = a.broadcast && a.broadcast.time ? a.broadcast.time + ' JST' : 'Heure non indiquée';
    const score = a.score ? '⭐ ' + a.score : 'Score : —';
    const eps = a.episodes ? a.episodes + ' ép.' : 'Épisodes : —';
    const genres = (a.genres || []).map((g) => g.name).join(' · ');
    const following = isFollowed(a.mal_id);

    li.innerHTML =
      (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '') +
      '<div class="card-body">' +
        '<h3>' + esc(title) + '</h3>' +
        '<p class="meta">🕐 ' + esc(time) + ' · ' + esc(score) + ' · ' + esc(eps) + '</p>' +
        (genres ? '<p class="genres">' + esc(genres) + '</p>' : '') +
        (a.synopsis ? '<p class="synopsis">' + esc(shortSynopsis(a.synopsis)) + '</p>' : '') +
        '<div class="card-actions">' +
          '<button class="follow-btn' + (following ? ' following' : '') + '" data-mal="' + a.mal_id + '">' +
            (following ? '★ Suivi' : '☆ Suivre') +
          '</button>' +
          (a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">MyAnimeList ↗</a>' : '') +
          '<a href="https://www.adkami.com/" target="_blank" rel="noopener">Voir sur Adkami ↗</a>' +
        '</div>' +
      '</div>';

    li.querySelector('.follow-btn').addEventListener('click', () => toggleFollow(a));
    animeListEl.appendChild(li);
  });
}

function renderFollowedSection() {
  const snapshots = getSnapshots();
  const ids = getFollowed();
  if (ids.length === 0) {
    followedSection.hidden = true;
    followedListEl.innerHTML = '';
    return;
  }
  followedSection.hidden = false;
  followedListEl.innerHTML = '';
  ids.forEach((id) => {
    const info = snapshots[id] || { title: 'Anime #' + id };
    const li = document.createElement('li');
    li.innerHTML =
      '<span><strong>' + esc(info.title) + '</strong>' +
      (info.day ? ' <small>· ' + esc(dayLabel(info.day)) + '</small>' : '') + '</span>' +
      '<span><a href="https://www.adkami.com/" target="_blank" rel="noopener">Adkami ↗</a>' +
      (info.url ? ' · <a href="' + esc(info.url) + '" target="_blank" rel="noopener">MAL ↗</a>' : '') + '</span>';
    followedListEl.appendChild(li);
  });
}

async function loadDay() {
  statusEl.classList.remove('error');
  statusEl.textContent = 'Chargement des sorties de ' + dayLabel(currentDay).toLowerCase() + '…';
  renderList();
  try {
    const { items, fromCache } = await fetchFromJikan(currentDay);
    currentItems = items;
    statusEl.textContent = items.length
      ? items.length + ' anime ce jour-là' + (fromCache ? ' (données en cache, moins de 6 h)' : '') + '.'
      : 'Aucun anime trouvé pour ce jour-là.';
  } catch (err) {
    const fallback = await fetchFallback();
    currentItems = fallback;
    if (fallback.length > 0) {
      statusEl.textContent = 'L\'API des sorties ne répond pas pour le moment, voici les dernières données enregistrées.';
    } else {
      statusEl.classList.add('error');
      statusEl.textContent = 'Impossible de récupérer les sorties du jour : vérifie ta connexion puis réessaie (bouton Actualiser du navigateur). Aucune donnée en cache pour ce jour.';
    }
  }
  renderList();
}

// Filtre "Mes suivis" + recherche
followedFilterBtn.addEventListener('click', () => {
  onlyFollowed = !onlyFollowed;
  followedFilterBtn.classList.toggle('active', onlyFollowed);
  followedFilterBtn.setAttribute('aria-pressed', String(onlyFollowed));
  renderList();
});
searchInput.addEventListener('input', renderList);

// Installation PWA
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

// Service worker (cache de l'appli uniquement, pas des données Jikan)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

renderDays();
renderFollowedSection();
loadDay();
