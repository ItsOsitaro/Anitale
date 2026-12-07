import { animeRowsBy, mangaItemsBy } from './repo.js';
import { rowToItem } from './shape.js';

const STATUS_ORDER = ['completed', 'watching', 'on_hold', 'planned', 'dropped'];

const isoDate = (value) => {
  if (!value) return '';
  const date = new Date(String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

const episodeTotal = (item) => {
  const raw = String(item?.information?.find((row) => row.label === 'Episodes')?.value || '').replace(/[^\d]/g, '');
  const total = Number(raw);
  return Number.isFinite(total) && total > 0 ? total : 0;
};

const episodeMinutes = (item) => {
  const text = String(item?.information?.find((row) => row.label === 'Duration')?.value || '');
  const hours = Number(/(\d+)\s*hr/i.exec(text)?.[1] || 0);
  const minutes = Number(/(\d+)\s*min/i.exec(text)?.[1] || 0);
  return hours * 60 + minutes || 0;
};

const publicItem = (item) => item && ({
  slug: item.slug,
  malId: item.malId ?? null,
  title: item.title,
  titleFa: item.titleFa || '',
  image: item.image || '',
  genres: item.genres || [],
  chapters: item.chapters ?? null,
  information: item.information || [],
});

// Small, public-only data needed by the profile's overview. Large list pages
// are fetched separately, so a first profile view never hydrates every title.
export const buildProfileSnapshot = (entries) => {
  const chunks = (items) => {
    const result = [];
    for (let index = 0; index < items.length; index += 400) result.push(items.slice(index, index + 400));
    return result;
  };
  const animeItems = new Map(chunks(entries.anime.map((entry) => entry.slug)).flatMap((slugChunk) => animeRowsBy({ slugs: slugChunk })).map(rowToItem).map((item) => [item.slug, item]));
  const mangaItems = new Map(chunks(entries.manga.map((entry) => entry.slug)).flatMap((slugChunk) => mangaItemsBy({ slugs: slugChunk })).map((item) => [item.slug, item]));
  const all = ['anime', 'manga'].flatMap((mediaType) => entries[mediaType].map((entry) => ({
    entry,
    mediaType,
    item: (mediaType === 'manga' ? mangaItems : animeItems).get(entry.slug) || null,
  })));
  const statusCounts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));
  const mediaStats = Object.fromEntries(['anime', 'manga'].map((mediaType) => [mediaType, {
    total: 0,
    statusCounts: Object.fromEntries(STATUS_ORDER.map((status) => [status, 0])),
    ratingCount: 0,
    ratingTotal: 0,
    average: null,
    progress: 0,
    rewatched: 0,
    daysWatched: 0,
    daysApprox: false,
  }]));
  const genreCounts = new Map();
  let episodes = 0;
  let chapters = 0;
  let minutes = 0;
  let skippedTitles = 0;
  for (const { entry, mediaType, item } of all) {
    const status = entry.status in statusCounts ? entry.status : 'watching';
    const scopedStats = mediaStats[mediaType];
    scopedStats.total += 1;
    scopedStats.statusCounts[status] += 1;
    if (entry.rating != null) {
      scopedStats.ratingCount += 1;
      scopedStats.ratingTotal += entry.rating;
    }
    scopedStats.progress += entry.progress || 0;
    if (mediaType === 'anime') scopedStats.rewatched += entry.rewatch || 0;
    statusCounts[status] += 1;
    if (entry.progress) {
      if (mediaType === 'manga') chapters += entry.progress;
      else episodes += entry.progress;
    }
    if (mediaType === 'anime') {
      const total = episodeTotal(item);
      const watched = entry.progress || (entry.status === 'completed' ? total : 0);
      const episodeCount = watched + (entry.rewatch || 0) * (total || watched);
      const duration = episodeMinutes(item);
      if (episodeCount && duration) minutes += episodeCount * duration;
      else if (episodeCount) skippedTitles += 1;
      if (episodeCount && duration) scopedStats.daysWatched += (episodeCount * duration) / 1440;
      else if (episodeCount) scopedStats.daysApprox = true;
    }
    if (status !== 'dropped') for (const genre of item?.genres || []) genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
  }
  const rated = all.filter(({ entry }) => entry.rating != null);
  const average = rated.length ? rated.reduce((sum, { entry }) => sum + entry.rating, 0) / rated.length : null;
  const safeRow = ({ entry, mediaType, item }) => ({
    entry: { slug: entry.slug, status: entry.status, rating: entry.rating ?? null, progress: entry.progress ?? null, added: isoDate(entry.added), updated: isoDate(entry.updated) },
    mediaType,
    item: publicItem(item),
  });
  const topRated = rated.filter(({ entry }) => entry.rating >= 8)
    .sort((a, b) => b.entry.rating - a.entry.rating || String(b.entry.updated || '').localeCompare(String(a.entry.updated || '')))
    .slice(0, 5)
    .map(safeRow);
  const recent = [...all]
    .sort((a, b) => String(b.entry.updated || b.entry.added || '').localeCompare(String(a.entry.updated || a.entry.added || '')))
    .map(safeRow);
  for (const stats of Object.values(mediaStats)) {
    stats.average = stats.ratingCount ? stats.ratingTotal / stats.ratingCount : null;
    delete stats.ratingTotal;
  }
  const topGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([genre, count]) => ({ genre, count }));
  const uniqueGenres = new Set(all.filter(({ entry }) => entry.status !== 'dropped').flatMap(({ item }) => item?.genres || []));
  return {
    total: all.length,
    entryCounts: { anime: entries.anime.length, manga: entries.manga.length },
    ratingCount: rated.length,
    average,
    statusCounts,
    mediaStats,
    episodes,
    chapters,
    daysWatched: minutes / 1440,
    daysApprox: skippedTitles > 0,
    topGenres,
    topRated,
    recent: recent.slice(0, 6),
    recentByMedia: {
      anime: recent.filter((row) => row.mediaType === 'anime').slice(0, 5),
      manga: recent.filter((row) => row.mediaType === 'manga').slice(0, 5),
    },
    activity: recent.slice(0, 30),
    achievementCounts: {
      completed: statusCounts.completed,
      rated: rated.length,
      genres: uniqueGenres.size,
      manga: entries.manga.filter((entry) => entry.status === 'completed').length,
    },
  };
};
