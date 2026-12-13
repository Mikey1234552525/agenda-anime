'use strict';
const fs = require('fs');
const path = require('path');
// YumeCal — robot d'envoi des notifications push (GitHub Actions).
// Toutes les 15 min : récupère les sorties du jour (AniList, data.json en
// repli), compare avec les anime suivis de chaque utilisateur (Firestore),
// et envoie une notification FCM à ceux dont un anime suivi vient de sortir.
// Ne jamais envoyer deux fois la même alerte : chaque notification est
// enregistrée dans l'état du robot (collection robotState, document par
// utilisateur) et ignorée ensuite. L'état vit hors du document
// utilisateur : celui-ci (collection, mangas, progression…) peut
// dépasser la limite Firestore de 40 000 entrées d'index, et toute
// écriture dedans échoue alors (« too many index entries »).
// Les heures sont celles de Paris (Europe/Paris), comme dans l'appli.
// Variables d'environnement : FIREBASE_SERVICE_ACCOUNT (JSON du compte de
// service, secret GitHub — jamais dans le dépôt), DRY_RUN=1 pour tester
// sans rien envoyer. Usage local : node notify.js --self-test (hors ligne).

const ANILIST_URL = 'https://graphql.anilist.co';
const ANILIST_QUERY = 'query ($start: Int, $end: Int, $page: Int) { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) { airingAt episode media { id idMal isAdult title { romaji english native } coverImage { large extraLarge } averageScore description siteUrl } } } }';
const DATA_JSON_URL = 'https://raw.githubusercontent.com/Mikey1234552525/agenda-anime/main/data.json';
const SITE_URL = 'https://mikey1234552525.github.io/agenda-anime/';
const TIMEZONE = 'Europe/Paris';
const WINDOW_BEFORE_MS = 16 * 60 * 1000; // une exécution manquée ou en retard reste couverte
const WINDOW_AFTER_MS = 2 * 60 * 1000; // les crons GitHub peuvent démarrer un peu en avance
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const JS_DAY_TO_INDEX = [6, 0, 1, 2, 3, 4, 5];

// Même normalisation que dans app.js (titres Adkami, romaji AniList, etc.).
function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'anime';
}

// --- Fuseau Europe/Paris (le robot tourne en UTC sur GitHub) ---
function parisParts(date) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const parts = {};
  for (const p of fmt.formatToParts(date)) parts[p.type] = p.value;
  return { year: +parts.year, month: +parts.month, day: +parts.day, hour: +parts.hour, minute: +parts.minute };
}
function parisOffsetMs(date) {
  const p = parisParts(date);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const rounded = Math.floor(date.getTime() / 60000) * 60000;
  return asUTC - rounded;
}
function parisTimeToEpoch(year, month, day, hour, minute) {
  let guess = Date.UTC(year, month - 1, day, hour, minute) - 3600000;
  for (let i = 0; i < 2; i++) guess = Date.UTC(year, month - 1, day, hour, minute) - parisOffsetMs(new Date(guess));
  return guess;
}
function todayInParis(now) {
  const p = parisParts(now);
  const weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return {
    ...p,
    dayKey: DAYS[JS_DAY_TO_INDEX[weekday]],
    dateStr: p.year + '-' + String(p.month).padStart(2, '0') + '-' + String(p.day).padStart(2, '0'),
  };
}

// --- Sorties du jour ---
async function fetchAnilistToday(now) {
  const today = todayInParis(now);
  // Bornes de la semaine (lundi 00:00 → lundi suivant 00:00, heure de Paris).
  const dayOffset = (new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay() + 6) % 7;
  const mondayDate = new Date(Date.UTC(today.year, today.month - 1, today.day - dayOffset));
  const start = Math.floor(parisTimeToEpoch(mondayDate.getUTCFullYear(), mondayDate.getUTCMonth() + 1, mondayDate.getUTCDate(), 0, 0) / 1000);
  const end = start + 7 * 86400;
  const releases = [];
  let page = 1;
  let hasNext = true;
  while (hasNext && page <= 8) {
    const res = await fetch(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { start, end, page } }),
    });
    if (!res.ok) throw new Error('AniList indisponible (HTTP ' + res.status + ')');
    const json = await res.json();
    if (json.errors) throw new Error('AniList : ' + ((json.errors[0] && json.errors[0].message) || 'erreur inconnue'));
    const pageData = (json.data && json.data.Page) || {};
    for (const s of (pageData.airingSchedules || [])) {
      const m = s.media || {};
      if (m.isAdult) continue;
      const d = new Date(s.airingAt * 1000);
      const relDay = todayInParis(d);
      if (relDay.dateStr !== today.dateStr) continue;
      const title = (m.title && (m.title.romaji || m.title.english || m.title.native)) || 'Sans titre';
      releases.push({
        airingAt: s.airingAt,
        episode: s.episode || null,
        title,
        titleEnglish: (m.title && (m.title.english || m.title.romaji)) || title,
        timeStr: String(relDay.hour).padStart(2, '0') + ':' + String(relDay.minute).padStart(2, '0'),
        source: 'anilist',
      });
    }
    hasNext = !!(pageData.pageInfo && pageData.pageInfo.hasNextPage);
    page += 1;
  }
  return releases;
}

async function fetchDataJsonToday(now) {
  const today = todayInParis(now);
  const res = await fetch(DATA_JSON_URL);
  if (!res.ok) throw new Error('data.json indisponible (HTTP ' + res.status + ')');
  const json = await res.json();
  const items = Array.isArray((json.days || {})[today.dayKey]) ? json.days[today.dayKey] : [];
  const seen = new Set();
  const releases = [];
  for (const a of items) {
    const m = /^(\d{1,2}):(\d{2})/.exec((a.broadcast && a.broadcast.time) || '');
    if (!m) continue;
    const title = a.title_english || a.title || 'Sans titre';
    const airingAt = Math.floor(parisTimeToEpoch(today.year, today.month, today.day, +m[1], +m[2]) / 1000);
    const dedupKey = slugify(title) + '|' + (a.episodes || '?') + '|' + airingAt;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    releases.push({
      airingAt,
      episode: a.episodes || null,
      title,
      titleEnglish: title,
      timeStr: String(m[1]).padStart(2, '0') + ':' + m[2],
      source: 'data.json',
    });
  }
  return releases;
}

// --- Correspondance suivi ↔ sortie (même tolérance que dans app.js) ---
// On compare le titre suivi avec le titre romaji ET le titre anglais de
// la sortie : les titres AniList (romaji) diffèrent souvent du titre
// enregistré au moment du suivi (Adkami, anglais…).
function findReleaseForFollow(followTitle, releases) {
  if (!followTitle) return null;
  const slug = slugify(followTitle);
  const byExact = releases.find((r) => (r.titleEnglish || r.title) === followTitle || r.title === followTitle);
  if (byExact) return byExact;
  if (slug === 'anime') return null;
  const slugsOf = (r) => [slugify(r.title), slugify(r.titleEnglish)].filter((s) => s && s !== 'anime');
  const bySlug = releases.find((r) => slugsOf(r).includes(slug));
  if (bySlug) return bySlug;
  return releases.find((r) => slugsOf(r).some((s) => s.includes(slug) || slug.includes(s))) || null;
}

// Compaction cloud (v134) : les gros blocs du document utilisateur
// sont écrits en chaînes JSON par l'appli (limite Firestore de
// 40 000 entrées d'index). Lecture double format : JSON prioritaire,
// ancien champ imbriqué en repli (document pas encore migré).
function parseCloudJson(json, fallback) {
  if (typeof json !== 'string' || !json) return fallback;
  try {
    const v = JSON.parse(json);
    return (v && typeof v === 'object') ? v : fallback;
  } catch { return fallback; }
}
function snapshotsOf(user) {
  const u = (user && typeof user === 'object') ? user : {};
  const fromJson = parseCloudJson(u.snapshotsJson, null);
  if (fromJson && !Array.isArray(fromJson)) {
    return Object.assign({}, (u.snapshots && typeof u.snapshots === 'object') ? u.snapshots : {}, fromJson);
  }
  return (u.snapshots && typeof u.snapshots === 'object') ? u.snapshots : {};
}
function mangaFollowedOf(prefs) {
  const p = (prefs && typeof prefs === 'object') ? prefs : {};
  const fromJson = parseCloudJson(p.mangaFollowedJson, null);
  if (Array.isArray(fromJson)) return fromJson;
  return Array.isArray(p.mangaFollowed) ? p.mangaFollowed : [];
}

// Pour un utilisateur : les sorties à notifier maintenant (fenêtre de
// 16 min avant → 2 min après l'heure de sortie, jamais deux fois).
// Rappel 15 min avant la sortie : fenêtre 13 à 30 min avant la diffusion
// (le robot tourne toutes les 15 min : une fenêtre de 17 min garantit
// qu'une exécution tombe dedans). Clé anti-doublon distincte de la sortie.
const REMIND_MIN_BEFORE_MS = 13 * 60 * 1000;
const REMIND_MAX_BEFORE_MS = 30 * 60 * 1000;

function decideNotificationsForUser(user, releases, nowMs) {
  const out = [];
  const followed = Array.isArray(user.followed) ? user.followed : [];
  const snapshots = snapshotsOf(user);
  const lastNotified = (user.lastNotified && typeof user.lastNotified === 'object') ? user.lastNotified : {};
  const prefs = (user.prefs && typeof user.prefs === 'object') ? user.prefs : {};
  const muted = new Set(Array.isArray(prefs.mutedNotifs) ? prefs.mutedNotifs.map(String) : []);
  const remindOn = prefs.remind15 !== false;
  for (const id of followed) {
    if (muted.has(String(id))) continue;
    const info = snapshots[id] || {};
    const title = info.title || String(id);
    const rel = findReleaseForFollow(title, releases);
    if (!rel) continue;
    const airingMs = rel.airingAt * 1000;
    // Sortie : de 2 min avant à 16 min après la diffusion.
    if (airingMs >= nowMs - WINDOW_BEFORE_MS && airingMs <= nowMs + WINDOW_AFTER_MS) {
      const key = String(id) + '|' + rel.airingAt;
      if (!lastNotified[key]) out.push({ key, kind: 'release', followId: id, title, episode: rel.episode, timeStr: rel.timeStr, airingAt: rel.airingAt });
    }
    // Rappel : de 30 à 13 min avant la diffusion.
    if (remindOn && airingMs >= nowMs + REMIND_MIN_BEFORE_MS && airingMs <= nowMs + REMIND_MAX_BEFORE_MS) {
      const key = 'remind|' + String(id) + '|' + rel.airingAt;
      if (!lastNotified[key]) out.push({ key, kind: 'remind', followId: id, title, episode: rel.episode, timeStr: rel.timeStr, airingAt: rel.airingAt, mins: Math.round((airingMs - nowMs) / 60000) });
    }
  }
  return out;
}

// Même nettoyage que cleanTitleForSearch dans app.js (suffixes de saison).
function cleanTitleForSearch(title) {
  return String(title || '')
    .replace(/\s*\(\s*saison\s+\d+\s*\)\s*$/i, '')
    .replace(/\s*\(\s*season\s+\d+\s*\)\s*$/i, '')
    .replace(/\s+saison\s+\d+\s*$/i, '')
    .replace(/\s+season\s+\d+\s*$/i, '')
    .trim();
}

// --- Plateforme de streaming (même liste que dans app.js) ---
// Le clic sur une notification ouvre la page de l'anime sur la plateforme
// choisie par l'utilisateur (recherche vérifiée pour chaque plateforme).
const PLATFORMS = {
  crunchyroll: { name: 'Crunchyroll', search: (q) => 'https://www.crunchyroll.com/fr/search?q=' + encodeURIComponent(q) },
  adn: { name: 'ADN', search: (q) => 'https://animationdigitalnetwork.com/video?search=' + encodeURIComponent(q) },
  netflix: { name: 'Netflix', search: (q) => 'https://www.netflix.com/search?q=' + encodeURIComponent(q) },
  prime: { name: 'Prime Video', search: (q) => 'https://www.primevideo.com/search/?phrase=' + encodeURIComponent(q) },
  plex: { name: 'Plex', search: (q) => { const e = plexDirect[slugify(cleanTitleForSearch(q))]; return (e && e.plex_slug) ? 'https://watch.plex.tv/show/' + e.plex_slug : 'https://watch.plex.tv/search?query=' + encodeURIComponent(q); } },
};
// Pages Plex directes (plex.json, préparé côté Muse) : quand Plex
// connaît la série, le clic ouvre directement sa page.
let plexDirect = {};
try {
  const rawPlex = fs.readFileSync(path.join(__dirname, '..', '..', 'plex.json'), 'utf8');
  const parsedPlex = JSON.parse(rawPlex);
  if (parsedPlex && parsedPlex.items) plexDirect = parsedPlex.items;
} catch (_) { /* plex.json absent : recherche Plex en repli */ }
// Titres français (tmdb.json, préparé côté Muse) : la notification
// affiche le titre français quand TMDB le connaît, sinon le titre
// d'origine. L'URL de la plateforme garde le titre d'origine (le
// comportement du clic ne change pas).
let tmdbFr = {};
try {
  const rawTmdb = fs.readFileSync(path.join(__dirname, '..', '..', 'tmdb.json'), 'utf8');
  const parsedTmdb = JSON.parse(rawTmdb);
  if (parsedTmdb && parsedTmdb.items) tmdbFr = parsedTmdb.items;
} catch (_) { /* tmdb.json absent : titre d'origine en repli */ }
// Titre de base d'une série (sans marqueur de saison) : comme dans
// app.js — sert à retrouver l'entrée tmdb.json quand le titre porte
// un « S3 » final (« Kusuriya no Hitorigoto S3 », v118).
function baseTitleFor(title) {
  return cleanTitleForSearch(title || '')
    .replace(/\s+s\d+\s*$/i, '')
    .replace(/\s+(?:ii|iii|iv)\s*$/i, '')
    .replace(/[:·]\s*$/, '')
    .trim();
}
// Titre français d'un anime (ou le titre d'origine en repli). La clé
// est le slug du titre nettoyé, comme dans tmdb.json ; pour les arcs
// (« Tokyo Revengers: Seiya Kessen-hen »), on essaie aussi le titre
// de base ; pour les titres en « S3 », on essaie aussi le titre sans
// le marqueur de saison (v118). Seul title_fr compte : un nom anglais
// dans l'entrée ne doit jamais être pris pour un titre français.
function frenchTitleFor(title, map) {
  const m = map || tmdbFr;
  const keys = [slugify(cleanTitleForSearch(title || ''))];
  const base = String(title || '').replace(/\s*:\s*[^:]*$/, '').trim();
  const baseKey = slugify(cleanTitleForSearch(base));
  if (baseKey && baseKey !== keys[0]) keys.push(baseKey);
  const cleanSlug = slugify(cleanTitleForSearch(title || ''));
  const baseSlug = slugify(baseTitleFor(title || ''));
  if (baseSlug && baseSlug !== keys[0] && !keys.includes(baseSlug)) keys.push(baseSlug);
  for (const k of keys) {
    const entry = m && m[k];
    const fr = entry && typeof entry.title_fr === 'string' ? entry.title_fr.trim() : '';
    // Un title_fr égal au titre romaji (à la casse et au marqueur de
    // saison près) n'apporte rien : on le traite comme absent.
    if (fr && slugify(fr) !== cleanSlug && slugify(fr) !== baseSlug) return fr;
  }
  return title;
}
function platformUrlFor(title, platform) {
  const p = PLATFORMS[platform] || PLATFORMS.crunchyroll;
  return p.search(title || '');
}
function platformName(platform) {
  return (PLATFORMS[platform] || PLATFORMS.crunchyroll).name;
}
// Plateforme du clic sur la notification : la première de celles choisies
// par l'utilisateur (une notification ne peut ouvrir qu'une seule page).
// Ancien réglage unique (prefs.platform) accepté en repli.
function platformForUser(user) {
  const prefs = (user && user.prefs) || {};
  if (Array.isArray(prefs.platforms)) {
    const ok = prefs.platforms.filter((p) => PLATFORMS[p]);
    if (ok.length) return ok[0];
  }
  if (typeof prefs.platform === 'string' && PLATFORMS[prefs.platform]) return prefs.platform;
  return 'crunchyroll';
}

function buildMessageData(n, platform, frMap) {
  const body = n.kind === 'remind'
    ? 'Ép. ' + n.episode + ' · sort dans ' + n.mins + ' min (' + n.timeStr + ')'
    : n.episode
      ? 'Ép. ' + n.episode + ' · ' + n.timeStr + ' — l’épisode vient de sortir !'
      : 'L’épisode vient de sortir ! (' + n.timeStr + ')';
  return { title: frenchTitleFor(n.title, frMap), body, url: platformUrlFor(n.title, platform), tag: n.key };
}

// On ne garde que les alertes de moins de 7 jours (100 maximum).
function pruneLastNotified(map, nowMs) {
  const cutoff = Math.floor(nowMs / 1000) - 7 * 86400;
  const entries = Object.entries(map || {}).filter(([, v]) => typeof v === 'number' && v >= cutoff);
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, 100));
}

// État anti-doublon du robot, lu depuis robotState/{uid} et fusionné
// avec l'ancien état encore présent dans le document utilisateur
// (user.lastNotified, prefs.mangaNotified) : migration douce, aucune
// notification déjà envoyée n'est renvoyée. En cas de conflit,
// robotState gagne (c'est lui qui reçoit toutes les nouvelles
// écritures). Fonction pure, testée en self-test.
function mergeRobotState(user, robotState) {
  const u = (user && typeof user === 'object') ? user : {};
  const prefs = (u.prefs && typeof u.prefs === 'object') ? u.prefs : {};
  const rs = (robotState && typeof robotState === 'object') ? robotState : {};
  const asMap = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  return {
    lastNotified: Object.assign({}, asMap(u.lastNotified), asMap(rs.lastNotified)),
    mangaNotified: Object.assign({}, asMap(prefs.mangaNotified), asMap(rs.mangaNotified)),
  };
}

// --- Nouveaux chapitres manga (v126) ---
// Pour chaque utilisateur avec des mangas suivis appariés MangaDex, on
// récupère le dernier chapitre FR/EN et on notifie seulement un chapitre
// récent (48 h), au-delà de la progression lue et du dernier chapitre
// déjà notifié (prefs.mangaNotified { mangadexId: chapitre }). Premier
// passage pour un manga : on initialise l'état sans notifier, pour ne
// pas envoyer une avalanche d'anciens chapitres.
// Requêtes groupées : GET /chapter?manga[]=... est refusé par l'API
// MangaDex (400 vérifié, « manga » est un paramètre unique), donc on
// groupe autrement : /manga?ids[]=... (100 par requête) donne le
// dernier chapitre téléversé de chaque manga, /chapter?ids[]=...
// (100 par requête) donne son détail. Si ce chapitre n'est ni FR ni EN,
// repli ciblé sur le feed FR/EN du manga concerné seulement.
const MANGADEX_API = 'https://api.mangadex.org';
const MANGADEX_UA = 'YumeCal/1.0 (+https://mikey1234552525.github.io/agenda-anime/)';
const MANGA_NOTIF_WINDOW_MS = 48 * 60 * 60 * 1000;
function mangaDexIdOfEntry(entry) {
  if (!entry) return null;
  if (entry.mangadexId) return String(entry.mangadexId);
  return (entry.id && String(entry.id).indexOf('anilist-') !== 0) ? String(entry.id) : null;
}
// Décision pure pour un utilisateur. latestByDexId : { dexId:
// { chapter, readableAtMs, chapterId, externalUrl } }.
function decideMangaNotificationsForUser(user, latestByDexId, nowMs) {
  const prefs = (user && user.prefs && typeof user.prefs === 'object') ? user.prefs : {};
  const followed = mangaFollowedOf(prefs);
  const previous = (prefs.mangaNotified && typeof prefs.mangaNotified === 'object' && !Array.isArray(prefs.mangaNotified))
    ? prefs.mangaNotified : {};
  const notifications = [];
  const notified = {};
  let changed = false;
  if (prefs.notifs === 'off' || prefs.mangaNotifs === false) {
    return { notifications, notified: previous, changed: false };
  }
  const followedDexIds = new Set();
  for (const entry of followed) {
    const dexId = mangaDexIdOfEntry(entry);
    if (!dexId || followedDexIds.has(dexId)) continue;
    followedDexIds.add(dexId);
    const latest = latestByDexId ? latestByDexId[dexId] : null;
    const prevRaw = previous[dexId];
    const prev = (typeof prevRaw === 'number' && isFinite(prevRaw)) ? prevRaw : null;
    if (!latest || latest.chapter == null || !isFinite(latest.chapter)) {
      // Pas d'info fraîche (échec réseau, aucun chapitre FR/EN) : on
      // garde l'état connu, on ne réinitialise pas.
      if (prev != null) notified[dexId] = prev;
      continue;
    }
    const progress = Math.max(0, Number(entry.progress) || 0);
    if (prev == null) {
      // Premier passage : initialiser sans notifier.
      notified[dexId] = latest.chapter;
      changed = true;
      continue;
    }
    const recent = latest.readableAtMs != null && isFinite(latest.readableAtMs) &&
      latest.readableAtMs <= nowMs + 5 * 60 * 1000 &&
      nowMs - latest.readableAtMs <= MANGA_NOTIF_WINDOW_MS;
    if (latest.chapter > progress && latest.chapter > prev && recent) {
      notifications.push({
        mangadexId: dexId,
        title: entry.title || 'Manga',
        chapter: latest.chapter,
        chapterId: latest.chapterId || null,
        externalUrl: latest.externalUrl || null,
      });
    }
    // L'état avance dès qu'un chapitre plus récent est connu et déjà
    // publié (notifié ou non : déjà lu, ou trop ancien pour alerter).
    const published = latest.readableAtMs == null || latest.readableAtMs <= nowMs + 5 * 60 * 1000;
    notified[dexId] = (latest.chapter > prev && published) ? latest.chapter : prev;
    if (notified[dexId] !== prev) changed = true;
  }
  // Nettoyage : les mangas plus suivis sortent de l'état (comme
  // lastNotified, on ne garde pas d'historique inutile).
  for (const dexId of Object.keys(previous)) {
    if (!followedDexIds.has(dexId)) changed = true;
  }
  return { notifications, notified, changed };
}
function buildMangaMessageData(n) {
  const chapterLabel = Number.isInteger(n.chapter) ? String(n.chapter) : String(n.chapter);
  return {
    title: n.title,
    body: 'Ch. ' + chapterLabel + ' vient de sortir !',
    url: n.externalUrl || (n.chapterId ? 'https://mangadex.org/chapter/' + n.chapterId : 'https://mangadex.org/title/' + n.mangadexId),
    tag: 'manga|' + n.mangadexId + '|' + chapterLabel,
  };
}
async function mangadexGetJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': MANGADEX_UA } });
  if (res.status === 429) throw new Error('MangaDex rate-limit (HTTP 429)');
  if (!res.ok) throw new Error('MangaDex indisponible (HTTP ' + res.status + ')');
  return res.json();
}
function chunkArray(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
// Dernier chapitre FR/EN de chaque manga (voir l'en-tête de section
// pour la stratégie de requêtes groupées). Les échecs partiels
// laissent simplement les mangas concernés sans info fraîche.
async function fetchMangaDexLatest(dexIds) {
  const latestByDexId = {};
  const unique = Array.from(new Set((dexIds || []).filter(Boolean).map(String)));
  if (!unique.length) return latestByDexId;
  const latestUploadedByManga = {};
  for (const chunk of chunkArray(unique, 100)) {
    const p = new URLSearchParams();
    chunk.forEach((id) => p.append('ids[]', id));
    p.append('limit', '100');
    ['safe', 'suggestive', 'erotica', 'pornographic'].forEach((r) => p.append('contentRating[]', r));
    const json = await mangadexGetJson(MANGADEX_API + '/manga?' + p.toString());
    for (const m of (json && json.data) || []) {
      const uploaded = m && m.attributes && m.attributes.latestUploadedChapter;
      if (m && m.id && uploaded) latestUploadedByManga[m.id] = uploaded;
    }
  }
  const chapterIds = Array.from(new Set(Object.values(latestUploadedByManga)));
  const chapterById = {};
  for (const chunk of chunkArray(chapterIds, 100)) {
    const p = new URLSearchParams();
    chunk.forEach((id) => p.append('ids[]', id));
    p.append('limit', '100');
    const json = await mangadexGetJson(MANGADEX_API + '/chapter?' + p.toString());
    for (const c of (json && json.data) || []) {
      if (c && c.id) chapterById[c.id] = c;
    }
  }
  const needFeed = [];
  for (const dexId of unique) {
    const uploadedId = latestUploadedByManga[dexId];
    const ch = uploadedId ? chapterById[uploadedId] : null;
    const a = ch && ch.attributes;
    const lang = a && a.translatedLanguage;
    if (ch && (lang === 'fr' || lang === 'en') && a.chapter != null && isFinite(parseFloat(a.chapter))) {
      // Dernier téléversé toutes langues confondues et il est FR/EN :
      // c'est aussi le plus récent en FR/EN.
      latestByDexId[dexId] = {
        chapter: parseFloat(a.chapter),
        readableAtMs: Date.parse(a.readableAt || a.publishAt || '') || null,
        chapterId: ch.id,
        externalUrl: a.externalUrl || null,
      };
    } else {
      needFeed.push(dexId);
    }
  }
  // Repli ciblé : dernier chapitre FR/EN via le feed du manga, rythmé
  // pour rester loin des limites MangaDex (pas de rafale).
  for (const dexId of needFeed) {
    const p = new URLSearchParams();
    p.append('translatedLanguage[]', 'fr');
    p.append('translatedLanguage[]', 'en');
    p.append('order[readableAt]', 'desc');
    p.append('limit', '1');
    p.append('contentRating[]', 'safe');
    p.append('contentRating[]', 'suggestive');
    try {
      const json = await mangadexGetJson(MANGADEX_API + '/manga/' + dexId + '/feed?' + p.toString());
      const ch = json && Array.isArray(json.data) ? json.data[0] : null;
      const a = ch && ch.attributes;
      if (ch && a && a.chapter != null && isFinite(parseFloat(a.chapter))) {
        latestByDexId[dexId] = {
          chapter: parseFloat(a.chapter),
          readableAtMs: Date.parse(a.readableAt || a.publishAt || '') || null,
          chapterId: ch.id,
          externalUrl: a.externalUrl || null,
        };
      }
    } catch (e) {
      console.log('[yumecal] MangaDex feed ' + dexId + ' : ' + e.message);
      if (/429/.test(e.message)) break; // rate-limit : arrêt net, on réessaiera au prochain passage
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return latestByDexId;
}

async function main() {
  const dryRun = ['1', 'oui', 'true', 'yes'].includes(String(process.env.DRY_RUN || '').toLowerCase().trim()) ||
    process.argv.includes('--dry-run');
  const nowMs = Date.now();
  const today = todayInParis(new Date(nowMs));
  console.log('[yumecal] ' + today.dateStr + ' (' + today.dayKey + ', Europe/Paris) — recherche des sorties du jour…');
  let releases = [];
  let source = '';
  let sourceOk = false;
  try {
    releases = await fetchAnilistToday(new Date(nowMs));
    source = 'AniList';
    sourceOk = true;
  } catch (e) {
    console.log('[yumecal] AniList indisponible : ' + e.message + ' — repli sur data.json.');
  }
  if (!releases.length) {
    try {
      releases = await fetchDataJsonToday(new Date(nowMs));
      source = source ? source + ' + data.json' : 'data.json';
      sourceOk = true;
    } catch (e) {
      console.log('[yumecal] data.json indisponible : ' + e.message);
    }
  }
  if (!sourceOk) {
    // Échec global : aucune source de sorties, on ne peut rien décider.
    console.error('[yumecal] ERREUR : AniList et data.json tous deux indisponibles.');
    process.exitCode = 1;
    return;
  }
  // Test de notification (test-notif.json à la racine du dépôt, facultatif) :
  // une sortie factice (ex. « Test notif ») qu'un utilisateur peut suivre
  // pour vérifier la réception d'une notification. Lu depuis le dépôt
  // (checkout de l'action) ; absent ou invalide = ignoré silencieusement.
  try {
    const rawTest = fs.readFileSync(path.join(__dirname, '..', '..', 'test-notif.json'), 'utf8');
    const test = JSON.parse(rawTest);
    const testMs = test && test.airingAt ? Date.parse(String(test.airingAt)) : NaN;
    const testTitle = test && typeof test.title === 'string' ? test.title.trim() : '';
    if (testTitle && Number.isFinite(testMs)) {
      const m = /T(\d{2}):(\d{2})/.exec(String(test.airingAt || ''));
      const hh = m ? m[1] : String((new Date(testMs).getUTCHours() + 1) % 24).padStart(2, '0');
      const mm = m ? m[2] : String(new Date(testMs).getUTCMinutes()).padStart(2, '0');
      releases.push({
        airingAt: Math.floor(testMs / 1000),
        episode: (test && Number.isFinite(+test.episode)) ? +test.episode : null,
        title: testTitle,
        titleEnglish: testTitle,
        timeStr: hh + ':' + mm,
        source: 'test',
      });
      console.log('[yumecal] sortie de test ajoutée : « ' + testTitle + ' » à ' + hh + ':' + mm + '.');
    }
  } catch (_) { /* pas de test-notif.json : rien à ajouter */ }
  console.log('[yumecal] ' + releases.length + ' sortie(s) aujourd’hui (' + (source || 'aucune source') + ').');

  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT || '';
  if (!rawSa) {
    console.error('[yumecal] ERREUR : secret FIREBASE_SERVICE_ACCOUNT manquant (à ajouter dans les secrets GitHub du dépôt).');
    process.exitCode = 1;
    return;
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(rawSa);
  } catch {
    console.error('[yumecal] ERREUR : FIREBASE_SERVICE_ACCOUNT n’est pas du JSON valide.');
    process.exitCode = 1;
    return;
  }
  const admin = require('firebase-admin');
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  const db = admin.firestore();
  let snap;
  try {
    snap = await db.collection('users').get();
  } catch (e) {
    // Échec global : sans la liste des comptes, rien à traiter.
    console.error('[yumecal] ERREUR : liste des utilisateurs illisible : ' + e.message);
    process.exitCode = 1;
    return;
  }
  console.log('[yumecal] ' + snap.size + ' compte(s) à vérifier.');

  // Nouveaux chapitres manga (v126) : derniers chapitres FR/EN des
  // mangas suivis par les comptes éligibles, en requêtes groupées.
  // Un échec MangaDex ne bloque jamais les notifications d'épisodes.
  let mangaLatestByDexId = {};
  try {
    const dexIds = new Set();
    for (const doc of snap.docs) {
      const u = doc.data() || {};
      const prefs = u.prefs || {};
      if (prefs.notifs === 'off' || prefs.mangaNotifs === false) continue;
      if (!Array.isArray(u.fcmTokens) || !u.fcmTokens.filter(Boolean).length) continue;
      for (const entry of mangaFollowedOf(prefs)) {
        const dexId = mangaDexIdOfEntry(entry);
        if (dexId) dexIds.add(dexId);
      }
    }
    if (dexIds.size) {
      mangaLatestByDexId = await fetchMangaDexLatest(Array.from(dexIds));
      console.log('[yumecal] MangaDex : ' + Object.keys(mangaLatestByDexId).length + '/' + dexIds.size + ' manga(s) avec un dernier chapitre FR/EN connu.');
    }
  } catch (e) {
    console.log('[yumecal] MangaDex indisponible : ' + e.message + ' — chapitres manga ignorés ce passage.');
    mangaLatestByDexId = {};
  }

  let usersChecked = 0;
  let toSend = 0;
  let sent = 0;
  let skippedOff = 0;
  let accountErrors = 0;
  for (const doc of snap.docs) {
    usersChecked += 1;
    // Isolation par compte : une erreur sur un compte est journalisée
    // et n'empêche ni les autres comptes ni la fin propre du run.
    try {
      const user = doc.data() || {};
      if (user.prefs && user.prefs.notifs === 'off') { skippedOff += 1; continue; }
      let tokens = Array.isArray(user.fcmTokens) ? user.fcmTokens.filter(Boolean) : [];
      // État anti-doublon : robotState/{uid}, fusionné avec l'ancien
      // état du document utilisateur (migration douce). Si la lecture
      // échoue, on saute ce compte plutôt que risquer des doublons.
      const stateRef = db.collection('robotState').doc(doc.id);
      let robotState = {};
      try {
        const stateSnap = await stateRef.get();
        robotState = (stateSnap.exists && stateSnap.data()) || {};
      } catch (e) {
        accountErrors += 1;
        console.log('[yumecal] ' + doc.id + ' : état robot illisible, compte sauté ce passage : ' + e.message);
        continue;
      }
      const state = mergeRobotState(user, robotState);
      const effectiveUser = Object.assign({}, user, {
        lastNotified: state.lastNotified,
        prefs: Object.assign({}, user.prefs || {}, { mangaNotified: state.mangaNotified }),
      });
      // Écriture de l'état complet (les deux cartes d'un coup, sans
      // merge : le nettoyage des vieilles entrées doit vraiment
      // s'appliquer). Jamais dans le document utilisateur.
      const saveState = async () => {
        if (dryRun) return;
        await stateRef.set({
          lastNotified: state.lastNotified,
          mangaNotified: state.mangaNotified,
          updatedAt: nowMs,
        });
      };
      // Nettoyage des tokens FCM morts : il écrit dans le document
      // utilisateur, qui peut refuser toute écriture (limite d'index).
      // Isolé : un échec est journalisé, sans bloquer l'état
      // anti-doublon ni faire échouer le run.
      const cleanupTokens = async (invalidTokens) => {
        if (dryRun || !invalidTokens.length) return;
        const remaining = tokens.filter((t) => !invalidTokens.includes(t));
        try {
          await doc.ref.set({ fcmTokens: remaining }, { merge: true });
          tokens = remaining;
          console.log('[yumecal] ' + doc.id + ' : ' + invalidTokens.length + ' token(s) FCM mort(s) retiré(s).');
        } catch (e) {
          console.log('[yumecal] ' + doc.id + ' : nettoyage des tokens FCM impossible (document utilisateur), ignoré : ' + e.message);
        }
      };
      const planned = decideNotificationsForUser(effectiveUser, releases, nowMs);
      const mangaDecision = decideMangaNotificationsForUser(effectiveUser, mangaLatestByDexId, nowMs);
      if (!planned.length && !mangaDecision.notifications.length && !mangaDecision.changed) continue;
      if (!tokens.length) {
        // Sans token, on n'initialise pas non plus l'état manga : le
        // premier passage avec token initialisera sans avalanche.
        if (planned.length || mangaDecision.notifications.length) {
          console.log('[yumecal] ' + doc.id + ' : ' + (planned.length + mangaDecision.notifications.length) + ' alerte(s) mais aucun token FCM.');
        }
        continue;
      }
      toSend += planned.length + mangaDecision.notifications.length;
      const platform = platformForUser(user);
      for (const n of planned) {
        const data = buildMessageData(n, platform);
        if (dryRun) {
          console.log('[yumecal] [DRY RUN] ' + doc.id + ' → « ' + data.title + ' » : ' + data.body + ' → ' + data.url + ' (' + platformName(platform) + ')');
          continue;
        }
        let res;
        try {
          res = await admin.messaging().sendEachForMulticast({ tokens, data });
        } catch (e) {
          // Échec d'envoi : on n'enregistre pas l'alerte, on
          // réessaiera au prochain passage dans la fenêtre.
          accountErrors += 1;
          console.log('[yumecal] ' + doc.id + ' → échec envoi « ' + data.title + ' » : ' + e.message);
          continue;
        }
        const invalidTokens = [];
        res.responses.forEach((r, i) => {
          if (!r.success && r.error && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(r.error.code)) invalidTokens.push(tokens[i]);
        });
        console.log('[yumecal] ' + doc.id + ' → « ' + data.title + ' » : ' + res.successCount + '/' + tokens.length + ' token(s) OK' + (res.failureCount ? ', ' + res.failureCount + ' échec(s)' : ''));
        if (res.successCount > 0) sent += 1;
        // Enregistre l'alerte dans robotState pour ne pas la renvoyer.
        state.lastNotified = pruneLastNotified(Object.assign({}, state.lastNotified, { [n.key]: n.airingAt }), nowMs);
        try {
          await saveState();
        } catch (e) {
          accountErrors += 1;
          console.log('[yumecal] ' + doc.id + ' : enregistrement de l’état anti-doublon impossible : ' + e.message);
        }
        await cleanupTokens(invalidTokens);
      }
      // Notifications nouveaux chapitres manga + état anti-doublon.
      if (mangaDecision.notifications.length || mangaDecision.changed) {
        let mangaStateOk = true;
        const invalidMangaTokens = [];
        for (const n of mangaDecision.notifications) {
          const data = buildMangaMessageData(n);
          if (dryRun) {
            console.log('[yumecal] [DRY RUN] ' + doc.id + ' → « ' + data.title + ' » : ' + data.body + ' → ' + data.url);
            continue;
          }
          try {
            const res = await admin.messaging().sendEachForMulticast({ tokens, data });
            res.responses.forEach((r, i) => {
              if (!r.success && r.error && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(r.error.code)) invalidMangaTokens.push(tokens[i]);
            });
            console.log('[yumecal] ' + doc.id + ' → « ' + data.title + ' » : ' + data.body + ' (' + res.successCount + '/' + tokens.length + ' token(s) OK)');
            if (res.successCount > 0) sent += 1;
          } catch (e) {
            // Échec d'envoi : on n'avance pas l'état, on réessaiera au
            // prochain passage plutôt que de perdre l'alerte.
            mangaStateOk = false;
            accountErrors += 1;
            console.log('[yumecal] ' + doc.id + ' → échec envoi chapitre manga : ' + e.message);
          }
        }
        if (!dryRun && mangaStateOk) {
          state.mangaNotified = mangaDecision.notified;
          try {
            await saveState();
          } catch (e) {
            accountErrors += 1;
            console.log('[yumecal] ' + doc.id + ' : enregistrement de l’état manga impossible : ' + e.message);
          }
          await cleanupTokens(invalidMangaTokens);
        }
      }
    } catch (e) {
      accountErrors += 1;
      console.log('[yumecal] ' + doc.id + ' : erreur compte, passage au suivant : ' + e.message);
    }
  }
  console.log('[yumecal] Terminé : ' + usersChecked + ' compte(s), ' + toSend + ' notification(s) prévue(s), ' + sent + ' envoyée(s)' + (dryRun ? ' (DRY RUN, rien envoyé)' : '') + ', ' + skippedOff + ' compte(s) avec les notifications coupées' + (accountErrors ? ', ' + accountErrors + ' erreur(s) de compte journalisée(s)' : '') + '.');
}

// --- Tests hors ligne : node notify.js --self-test ---
function selfTest() {
  let pass = 0;
  let fail = 0;
  const check = (name, cond) => {
    if (cond) { pass += 1; console.log('  OK  ' + name); }
    else { fail += 1; console.log('  ÉCHEC  ' + name); }
  };
  console.log('[self-test] Conversions Europe/Paris :');
  check('14:00 Paris en hiver = 13:00 UTC', parisTimeToEpoch(2026, 12, 10, 14, 0) === Date.UTC(2026, 11, 10, 13, 0));
  check('14:00 Paris en été = 12:00 UTC', parisTimeToEpoch(2026, 7, 10, 14, 0) === Date.UTC(2026, 6, 10, 12, 0));
  check('00:30 Paris le 10 déc. = 23:30 UTC le 9 déc.', parisTimeToEpoch(2026, 12, 10, 0, 30) === Date.UTC(2026, 11, 9, 23, 30));
  const t = todayInParis(new Date(Date.UTC(2026, 11, 9, 23, 30)));
  check('9 déc. 23:30 UTC = 10 déc. à Paris (jeudi)', t.dateStr === '2026-12-10' && t.dayKey === 'thursday');
  console.log('[self-test] Correspondance des titres :');
  const rels = [
    { airingAt: 1700000000, episode: 10, title: 'Juuou Mujin Dandivine', titleEnglish: 'Juuou Mujin Dandivine', timeStr: '18:00' },
    { airingAt: 1700003600, episode: 22, title: 'Kikansha no Mahou wa Tokubetsu desu', titleEnglish: 'The Reincarnation of the Strongest Exorcist in Another World', timeStr: '18:15' },
  ];
  check('titre exact', !!findReleaseForFollow('Juuou Mujin Dandivine', rels));
  check('titre anglais', !!findReleaseForFollow('The Reincarnation of the Strongest Exorcist in Another World', rels));
  check('titre partiel (romaji)', !!findReleaseForFollow('Kikansha no Mahou', rels));
  check('pas de faux positif', !findReleaseForFollow('One Piece', rels));
  check('pas de faux positif sur titre court', !findReleaseForFollow('Tensei', rels));
  console.log('[self-test] Fenêtre de notification et anti-doublon :');
  const nowMs = 1700000000 * 1000;
  const user = {
    followed: ['anilist-1', 'anilist-2'],
    snapshots: { 'anilist-1': { title: 'Juuou Mujin Dandivine' }, 'anilist-2': { title: 'Kikansha no Mahou wa Tokubetsu desu' } },
    lastNotified: {},
  };
  const relsNow = [
    { airingAt: 1700000000 - 600, episode: 10, title: 'Juuou Mujin Dandivine', titleEnglish: 'Juuou Mujin Dandivine', timeStr: '18:00' },
    { airingAt: 1700000000 + 5400, episode: 22, title: 'Kikansha no Mahou wa Tokubetsu desu', titleEnglish: 'Kikansha no Mahou wa Tokubetsu desu', timeStr: '18:15' },
  ];
  const planned = decideNotificationsForUser(user, relsNow, nowMs);
  check('sortie il y a 10 min → notifiée', planned.some((n) => n.followId === 'anilist-1'));
  check('sortie dans 90 min → pas notifiée', !planned.some((n) => n.followId === 'anilist-2'));
  const userDup = Object.assign({}, user, { lastNotified: { 'anilist-1|1699999400': 1699999400 } });
  check('déjà notifiée → pas renvoyée', decideNotificationsForUser(userDup, relsNow, nowMs).length === 0);
  const old = decideNotificationsForUser(user, [{ airingAt: 1700000000 - 20 * 60, episode: 9, title: 'Juuou Mujin Dandivine', titleEnglish: 'Juuou Mujin Dandivine', timeStr: '17:40' }], nowMs);
  check('sortie il y a 20 min → trop tard', old.length === 0);
  console.log('[self-test] Rappel 15 min et coupure par anime :');
  const relsRemind = [
    { airingAt: 1700000000 + 20 * 60, episode: 10, title: 'Juuou Mujin Dandivine', titleEnglish: 'Juuou Mujin Dandivine', timeStr: '18:20' },
  ];
  const plannedRemind = decideNotificationsForUser(user, relsRemind, nowMs);
  check('sortie dans 20 min → rappel planifié', plannedRemind.some((n) => n.kind === 'remind' && n.followId === 'anilist-1'));
  check('rappel : pas de notif de sortie en même temps', !plannedRemind.some((n) => n.kind === 'release'));
  const userMuted = Object.assign({}, user, { prefs: { mutedNotifs: ['anilist-1'] } });
  check('anime coupé → ni rappel ni sortie', decideNotificationsForUser(userMuted, relsRemind, nowMs).length === 0 && decideNotificationsForUser(userMuted, relsNow, nowMs).length === 0);
  const userNoRemind = Object.assign({}, user, { prefs: { remind15: false } });
  check('rappel désactivé → pas de rappel', !decideNotificationsForUser(userNoRemind, relsRemind, nowMs).some((n) => n.kind === 'remind'));
  const userRemindDup = Object.assign({}, user, { lastNotified: { 'remind|anilist-1|1700001200': 1700001200 } });
  check('rappel déjà envoyé → pas renvoyé', !decideNotificationsForUser(userRemindDup, relsRemind, nowMs).some((n) => n.kind === 'remind'));
  const msgRemind = buildMessageData({ title: 'Juuou Mujin Dandivine', episode: 10, timeStr: '18:20', key: 'remind|x|1', kind: 'remind', mins: 20 }, 'crunchyroll');
  check('message rappel : épisode + minutes + heure', msgRemind.body.indexOf('Ép. 10') === 0 && msgRemind.body.indexOf('20 min') > 0 && msgRemind.body.indexOf('18:20') > 0);
  const pruned = pruneLastNotified({ 'a|1': 1700000000, 'b|2': 1700000000 - 8 * 86400 }, nowMs);
  check('prune : garde les alertes récentes, jette les vieilles', !!pruned['a|1'] && !pruned['b|2']);
  const msg = buildMessageData({ title: 'Juuou Mujin Dandivine', episode: 10, timeStr: '18:00', key: 'x|1' }, 'crunchyroll', {});
  check('message : titre + épisode + heure', msg.title === 'Juuou Mujin Dandivine' && msg.body.indexOf('Ép. 10') === 0 && msg.body.indexOf('18:00') > 0);
  console.log('[self-test] Titres français (v114) :');
  const frMap = {
    'kusuriya-no-hitorigoto': { title: 'Kusuriya no Hitorigoto', title_fr: 'Les Carnets de l’apothicaire' },
    'koori-no-jouheki': { title: 'Koori no Jouheki' },
    'tokyo-revengers': { title: 'Tokyo Revengers', title_fr: 'Tokyo Revengers' },
    'shingeki-no-kyojin': { title: 'Shingeki no Kyojin', title_fr: 'L’Attaque des Titans' },
  };
  check('titre français connu', frenchTitleFor('Kusuriya no Hitorigoto', frMap) === 'Les Carnets de l’apothicaire');
  check('titre avec « S3 » → titre français de la série', frenchTitleFor('Kusuriya no Hitorigoto S3', frMap) === 'Les Carnets de l’apothicaire');
  check('sans titre français → titre d’origine', frenchTitleFor('Koori no Jouheki', frMap) === 'Koori no Jouheki');
  check('titre inconnu → titre d’origine', frenchTitleFor('One Piece', frMap) === 'One Piece');
  check('arc → titre français de la série', frenchTitleFor('Tokyo Revengers: Seiya Kessen-hen', frMap) === 'Tokyo Revengers');
  check('arc Shingeki → titre français', frenchTitleFor('Shingeki no Kyojin: The Final Season', frMap) === 'L’Attaque des Titans');
  check('le nom anglais de repli n’est jamais un titre français', frenchTitleFor('Koori no Jouheki', { 'koori-no-jouheki': { title: 'The Ramparts of Ice' } }) === 'Koori no Jouheki');
  const msgFr = buildMessageData({ title: 'Kusuriya no Hitorigoto', episode: 59, timeStr: '16:00', key: 'z|3' }, 'crunchyroll', frMap);
  check('message : titre français, url en titre d’origine', msgFr.title === 'Les Carnets de l’apothicaire' && msgFr.url === 'https://www.crunchyroll.com/fr/search?q=Kusuriya%20no%20Hitorigoto');
  const msgFrS3 = buildMessageData({ title: 'Kusuriya no Hitorigoto S3', episode: 59, timeStr: '16:00', key: 'z|4' }, 'crunchyroll', frMap);
  check('message avec « S3 » : titre français, url en titre d’origine avec S3', msgFrS3.title === 'Les Carnets de l’apothicaire' && msgFrS3.url === 'https://www.crunchyroll.com/fr/search?q=Kusuriya%20no%20Hitorigoto%20S3');
  console.log('[self-test] Liens plateforme (clic sur la notification) :');
  check('Crunchyroll : recherche de l’anime', platformUrlFor('Juuou Mujin Dandivine', 'crunchyroll') === 'https://www.crunchyroll.com/fr/search?q=Juuou%20Mujin%20Dandivine');
  check('ADN : recherche de l’anime', platformUrlFor('Naruto', 'adn') === 'https://animationdigitalnetwork.com/video?search=Naruto');
  check('Netflix : recherche de l’anime', platformUrlFor('Naruto', 'netflix') === 'https://www.netflix.com/search?q=Naruto');
  check('Prime Video : recherche de l’anime', platformUrlFor('Naruto', 'prime') === 'https://www.primevideo.com/search/?phrase=Naruto');
  check('Plex : recherche de l’anime', platformUrlFor('Naruto', 'plex') === 'https://watch.plex.tv/search?query=Naruto');
  check('Plex : page directe quand Plex connaît la série', platformUrlFor('Tokyo Revengers S4', 'plex') === 'https://watch.plex.tv/show/tokyo-revengers');
  check('plateforme inconnue → Crunchyroll', platformUrlFor('Naruto', 'inconnue').indexOf('crunchyroll.com') > 0);
  check('message : url = page Crunchyroll de l’anime', msg.url === 'https://www.crunchyroll.com/fr/search?q=Juuou%20Mujin%20Dandivine');
  check('message ADN : url = page ADN de l’anime', buildMessageData({ title: 'Naruto', episode: 1, timeStr: '18:00', key: 'y|2' }, 'adn').url === 'https://animationdigitalnetwork.com/video?search=Naruto');
  console.log('[self-test] Plateforme du clic (plusieurs choix possibles) :');
  check('première plateforme choisie', platformForUser({ prefs: { platforms: ['adn', 'crunchyroll'] } }) === 'adn');
  check('ancien réglage unique accepté', platformForUser({ prefs: { platform: 'prime' } }) === 'prime');
  check('aucun réglage → Crunchyroll', platformForUser({ prefs: {} }) === 'crunchyroll');
  check('plateforme inconnue ignorée', platformForUser({ prefs: { platforms: ['inconnue', 'netflix'] } }) === 'netflix');
  console.log('[self-test] Nouveaux chapitres manga (v126) :');
  const mangaNow = 1700000000 * 1000;
  const mangaUser = (over) => Object.assign({
    prefs: Object.assign({
      mangaFollowed: [{ id: 'anilist-1', anilistId: 1, mangadexId: 'dex-1', title: 'One Piece', progress: 100 }],
      mangaNotified: { 'dex-1': 100 },
    }, over || {}),
  });
  const latestRecent = { 'dex-1': { chapter: 101, readableAtMs: mangaNow - 3600000, chapterId: 'ch-101', externalUrl: null } };
  const decNew = decideMangaNotificationsForUser(mangaUser(), latestRecent, mangaNow);
  check('manga : nouveau chapitre récent → notifié', decNew.notifications.length === 1 && decNew.notifications[0].chapter === 101);
  check('manga : état avancé après notification', decNew.notified['dex-1'] === 101 && decNew.changed);
  const decDup = decideMangaNotificationsForUser(mangaUser({ mangaNotified: { 'dex-1': 101 } }), latestRecent, mangaNow);
  check('manga : déjà notifié → pas renvoyé', decDup.notifications.length === 0);
  const decRead = decideMangaNotificationsForUser(
    mangaUser({ mangaFollowed: [{ id: 'anilist-1', mangadexId: 'dex-1', title: 'One Piece', progress: 105 }] }),
    latestRecent, mangaNow);
  check('manga : chapitre déjà lu (≤ progression) → pas notifié', decRead.notifications.length === 0);
  const decFirst = decideMangaNotificationsForUser(mangaUser({ mangaNotified: {} }), latestRecent, mangaNow);
  check('manga : premier passage → initialisé sans notifier', decFirst.notifications.length === 0 && decFirst.notified['dex-1'] === 101 && decFirst.changed);
  const decOld = decideMangaNotificationsForUser(mangaUser(),
    { 'dex-1': { chapter: 101, readableAtMs: mangaNow - 72 * 3600000, chapterId: 'ch-101' } }, mangaNow);
  check('manga : chapitre de plus de 48 h → pas notifié, état avancé', decOld.notifications.length === 0 && decOld.notified['dex-1'] === 101);
  check('manga : notifications coupées → rien', decideMangaNotificationsForUser(mangaUser({ notifs: 'off' }), latestRecent, mangaNow).notifications.length === 0);
  check('manga : interrupteur manga coupé → rien', decideMangaNotificationsForUser(mangaUser({ mangaNotifs: false }), latestRecent, mangaNow).notifications.length === 0);
  const decManual = decideMangaNotificationsForUser(
    mangaUser({ mangaFollowed: [{ id: 'dex-9', title: 'Frieren', progress: 10 }], mangaNotified: { 'dex-9': 10 } }),
    { 'dex-9': { chapter: 11, readableAtMs: mangaNow - 60000, chapterId: 'ch-11' } }, mangaNow);
  check('manga : suivi manuel (id MangaDex) → notifié', decManual.notifications.length === 1);
  const decPrune = decideMangaNotificationsForUser(mangaUser({ mangaNotified: { 'dex-1': 100, 'dex-parti': 42 } }), latestRecent, mangaNow);
  check('manga : état nettoyé des mangas plus suivis', !('dex-parti' in decPrune.notified));
  const decNoInfo = decideMangaNotificationsForUser(mangaUser(), {}, mangaNow);
  check('manga : pas d info fraîche → état gardé, rien envoyé', decNoInfo.notifications.length === 0 && decNoInfo.notified['dex-1'] === 100 && !decNoInfo.changed);
  const mangaMsg = buildMangaMessageData({ mangadexId: 'dex-1', title: 'One Piece', chapter: 101, chapterId: 'ch-101', externalUrl: null });
  check('manga : message titre + chapitre + lien MangaDex', mangaMsg.title === 'One Piece' && mangaMsg.body === 'Ch. 101 vient de sortir !' && mangaMsg.url === 'https://mangadex.org/chapter/ch-101');
  console.log('[self-test] État robot hors document utilisateur (robotState) :');
  const stOldOnly = mergeRobotState(
    { lastNotified: { 'a|1': 111 }, prefs: { mangaNotified: { 'dex-1': 100 } } }, {});
  check('état : ancien seul conservé (migration douce)', stOldOnly.lastNotified['a|1'] === 111 && stOldOnly.mangaNotified['dex-1'] === 100);
  const stNewOnly = mergeRobotState({}, { lastNotified: { 'b|2': 222 }, mangaNotified: { 'dex-2': 5 } });
  check('état : nouveau seul conservé', stNewOnly.lastNotified['b|2'] === 222 && stNewOnly.mangaNotified['dex-2'] === 5);
  const stConflict = mergeRobotState(
    { lastNotified: { 'a|1': 111, 'c|3': 333 }, prefs: { mangaNotified: { 'dex-1': 100, 'dex-3': 7 } } },
    { lastNotified: { 'a|1': 999 }, mangaNotified: { 'dex-1': 101 } });
  check('état : conflit = robotState gagne, le reste fusionné',
    stConflict.lastNotified['a|1'] === 999 && stConflict.lastNotified['c|3'] === 333 &&
    stConflict.mangaNotified['dex-1'] === 101 && stConflict.mangaNotified['dex-3'] === 7);
  const stEmpty = mergeRobotState(null, null);
  check('état : rien des deux côtés = cartes vides', Object.keys(stEmpty.lastNotified).length === 0 && Object.keys(stEmpty.mangaNotified).length === 0);
  const stBad = mergeRobotState({ lastNotified: 'pas une carte', prefs: { mangaNotified: [1, 2] } }, { lastNotified: 42 });
  check('état : valeurs invalides ignorées', Object.keys(stBad.lastNotified).length === 0 && Object.keys(stBad.mangaNotified).length === 0);
  console.log('[self-test] Compaction cloud v134 (chaînes JSON) :');
  const mangaJsonUser = mangaUser({
    mangaFollowed: [{ id: 'anilist-9', mangadexId: 'dex-vieux', title: 'Vieux format', progress: 1 }],
    mangaFollowedJson: JSON.stringify([{ id: 'anilist-1', anilistId: 1, mangadexId: 'dex-1', title: 'One Piece', progress: 100 }]),
    mangaNotified: { 'dex-1': 100 },
  });
  check('compaction : mangaFollowedJson prioritaire sur l ancien champ',
    mangaFollowedOf(mangaJsonUser.prefs).length === 1 && mangaFollowedOf(mangaJsonUser.prefs)[0].mangadexId === 'dex-1');
  check('compaction : décision manga via mangaFollowedJson',
    decideMangaNotificationsForUser(mangaJsonUser, latestRecent, mangaNow).notifications.length === 1);
  check('compaction : JSON illisible = repli ancien champ',
    mangaFollowedOf({ mangaFollowedJson: '{pas du json', mangaFollowed: [{ mangadexId: 'dex-1' }] })[0].mangadexId === 'dex-1');
  check('compaction : aucun champ = liste vide', mangaFollowedOf({}).length === 0 && mangaFollowedOf(null).length === 0);
  const snapJsonUser = {
    snapshots: { 'anilist-1': { title: 'Ancien titre' } },
    snapshotsJson: JSON.stringify({ 'anilist-1': { title: 'Juuou Mujin Dandivine' }, 'anilist-2': { title: 'Autre' } }),
  };
  check('compaction : snapshotsJson prioritaire, union avec l ancien',
    snapshotsOf(snapJsonUser)['anilist-1'].title === 'Juuou Mujin Dandivine' && !!snapshotsOf(snapJsonUser)['anilist-2']);
  check('compaction : snapshots ancien format seul conservé',
    snapshotsOf({ snapshots: { a: { title: 'X' } } }).a.title === 'X');
  console.log('[self-test] ' + pass + ' OK, ' + fail + ' échec(s).');
  return fail === 0;
}

if (require.main === module) {
  if (process.argv.includes('--self-test')) {
    process.exitCode = selfTest() ? 0 : 1;
  } else {
    main().catch((err) => {
      console.error('[yumecal] ERREUR : ' + (err && err.message ? err.message : err));
      process.exitCode = 1;
    });
  }
}

module.exports = { parseCloudJson, snapshotsOf, mangaFollowedOf, slugify, parisParts, parisTimeToEpoch, todayInParis, findReleaseForFollow, decideNotificationsForUser, buildMessageData, pruneLastNotified, mergeRobotState, platformUrlFor, platformName, platformForUser, frenchTitleFor, mangaDexIdOfEntry, decideMangaNotificationsForUser, buildMangaMessageData, selfTest };
