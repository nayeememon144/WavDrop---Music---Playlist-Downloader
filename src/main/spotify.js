/**
 * Resolves Spotify track, album, and playlist URLs without requiring API keys
 * by parsing Spotify's public embed page JSON and falling back to oEmbed.
 */

const SPOTIFY_URL_REGEX =
  /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i;

function parseSpotifyUrl(url) {
  const match = String(url || '').trim().match(SPOTIFY_URL_REGEX);
  if (!match) return null;
  return { type: match[1].toLowerCase(), id: match[2] };
}

function isSpotifyUrl(url) {
  return Boolean(parseSpotifyUrl(url));
}

function extractEmbedJson(html) {
  // Spotify embed pages include a <script id="__NEXT_DATA__" type="application/json">...</script>
  const nextDataMatch = html.match(
    /<script\s+id="__NEXT_DATA__"\s+type="application\/json">([\s\S]*?)<\/script>/i
  );
  if (!nextDataMatch) return null;
  try {
    return JSON.parse(nextDataMatch[1]);
  } catch {
    return null;
  }
}

function pickBestImage(images) {
  if (!Array.isArray(images) || images.length === 0) return null;
  const sorted = [...images].sort((a, b) => (b.width || 0) - (a.width || 0));
  return sorted[0]?.url || null;
}

function normalizeTrackFromEntity(entity, fallbackAlbum = '', fallbackCover = null) {
  const title = entity.name || entity.title || 'Unknown Track';
  const artistsList = Array.isArray(entity.artists)
    ? entity.artists.map((a) => a.name).filter(Boolean)
    : [];
  const artist =
    artistsList.join(', ') ||
    entity.subtitle ||
    entity.artist ||
    'Unknown Artist';
  const album = entity.album?.name || fallbackAlbum || '';
  const coverUrl =
    pickBestImage(entity.album?.images) ||
    pickBestImage(entity.images) ||
    pickBestImage(entity.coverArt?.sources) ||
    fallbackCover ||
    null;

  return {
    source: 'spotify',
    id: entity.id || entity.uri || `${artist}-${title}`,
    title,
    artist,
    album,
    coverUrl,
    durationMs: entity.duration_ms || entity.duration || 0,
    searchQuery: `${artist} - ${title} audio`,
  };
}

async function fetchOEmbedFallback(url) {
  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
  const res = await fetch(oembedUrl);
  if (!res.ok) {
    throw new Error(`Spotify oEmbed failed (${res.status})`);
  }
  const data = await res.json();
  return {
    collectionTitle: data.title || 'Spotify Track',
    tracks: [
      {
        source: 'spotify',
        id: url,
        title: data.title || 'Unknown Track',
        artist: data.author_name || '',
        album: '',
        coverUrl: data.thumbnail_url || null,
        durationMs: 0,
        searchQuery: `${data.title || ''} ${data.author_name || ''} audio`.trim(),
      },
    ],
  };
}

async function resolveSpotifyUrl(url) {
  const parsed = parseSpotifyUrl(url);
  if (!parsed) {
    throw new Error('Invalid Spotify URL. Expected track, album, or playlist link.');
  }

  const embedUrl = `https://open.spotify.com/embed/${parsed.type}/${parsed.id}`;
  const res = await fetch(embedUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
  });

  if (!res.ok) {
    return fetchOEmbedFallback(url);
  }

  const html = await res.text();
  const nextData = extractEmbedJson(html);
  const entity = nextData?.props?.pageProps?.state?.data?.entity;

  if (!entity) {
    return fetchOEmbedFallback(url);
  }

  if (parsed.type === 'track') {
    const track = normalizeTrackFromEntity(entity);
    return {
      collectionTitle: `${track.artist} - ${track.title}`,
      tracks: [track],
    };
  }

  const collectionTitle = entity.name || entity.title || `Spotify ${parsed.type}`;
  const collectionCover =
    pickBestImage(entity.images) ||
    pickBestImage(entity.coverArt?.sources) ||
    null;
  const rawTrackList = Array.isArray(entity.trackList) ? entity.trackList : [];

  if (rawTrackList.length === 0) {
    return fetchOEmbedFallback(url);
  }

  const tracks = rawTrackList.map((item) => {
    const title = item.title || item.name || 'Unknown Track';
    const artist = item.subtitle || item.artist || 'Unknown Artist';
    return {
      source: 'spotify',
      id: item.uri || item.uid || `${artist}-${title}`,
      title,
      artist,
      album: parsed.type === 'album' ? collectionTitle : '',
      coverUrl: collectionCover,
      durationMs: item.duration || 0,
      searchQuery: `${artist} - ${title} audio`,
    };
  });

  return {
    collectionTitle,
    tracks,
  };
}

module.exports = {
  isSpotifyUrl,
  parseSpotifyUrl,
  resolveSpotifyUrl,
};
