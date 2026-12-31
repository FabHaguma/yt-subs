const axios = require('axios');
const { extractVideoId, sanitizeFilename } = require('../utils');
const cache = require('../utils/cache');

const PLAYER_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
const PLAYER_CLIENT = { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30, hl: 'en' };
const USER_AGENT = 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip';
const TIMEOUT_MS = 15 * 1000;
const BLOCKED_TTL_MS = 60 * 1000;

/**
 * Error that carries an HTTP status and a code the client can act on.
 */
const serviceError = (message, statusCode, code) => Object.assign(new Error(message), { statusCode, code });

/**
 * Ask YouTube for a video's details and caption tracks.
 * Metadata and subtitles are requested one after the other, so the answer is cached.
 * @param {string} videoId - YouTube video ID
 * @returns {Promise<Object>} { blocked, reason, details, tracks }
 */
const getPlayer = async (videoId) => {
  const cacheKey = cache.generateKey('video', videoId, 'player');
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const { data } = await axios.post(
    PLAYER_URL,
    { context: { client: PLAYER_CLIENT }, videoId },
    { headers: { 'User-Agent': USER_AGENT }, timeout: TIMEOUT_MS }
  );

  const reason = data.playabilityStatus?.reason;
  const player = {
    // YouTube refuses most requests from data-centre addresses with this message
    blocked: /not a bot/i.test(reason ?? ''),
    reason,
    details: data.videoDetails,
    tracks: data.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [],
  };

  cache.set(cacheKey, player, player.blocked ? BLOCKED_TTL_MS : undefined);
  return player;
};

/**
 * Get video metadata. Falls back to YouTube's public oEmbed endpoint, which
 * still gives the title and channel when the player request is blocked.
 * @param {string} input - YouTube video URL or video ID
 * @returns {Promise<Object>} Video metadata
 */
const getMetadata = async (input) => {
  const videoId = extractVideoId(input);
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const player = await getPlayer(videoId).catch((error) => {
    console.warn('YouTube player request failed:', error.message);
    return null;
  });

  if (player?.details?.title) {
    return {
      id: videoId,
      title: player.details.title,
      channel: player.details.author,
      thumbnail,
      duration: Number(player.details.lengthSeconds) || null,
      viewCount: Number(player.details.viewCount) || null,
    };
  }

  try {
    const { data } = await axios.get('https://www.youtube.com/oembed', {
      params: { format: 'json', url: `https://www.youtube.com/watch?v=${videoId}` },
      timeout: TIMEOUT_MS,
    });
    return { id: videoId, title: data.title, channel: data.author_name, thumbnail, duration: null, viewCount: null };
  } catch (error) {
    if (error.response) {
      throw serviceError('This video does not exist, is private, or cannot be shown here.', 404, 'not_found');
    }
    throw serviceError('Could not reach YouTube. Please try again.', 502, 'unreachable');
  }
};

/**
 * Get the caption tracks, or explain why there are none.
 */
const getTracks = async (videoId) => {
  let player;
  try {
    player = await getPlayer(videoId);
  } catch (error) {
    console.warn('YouTube player request failed:', error.message);
    throw serviceError('Could not reach YouTube. Please try again.', 502, 'unreachable');
  }

  if (player.blocked) {
    throw serviceError('YouTube blocked subtitle requests from our server.', 502, 'blocked');
  }
  if (player.tracks.length === 0) {
    throw serviceError(player.reason || 'This video has no captions.', 404, 'no_captions');
  }
  return player.tracks;
};

const isGenerated = (track) => track.kind === 'asr';

/**
 * Get the caption languages available for a video
 * @param {string} input - YouTube video URL or video ID
 * @returns {Promise<Object>} Available languages
 */
const getAvailableLanguages = async (input) => {
  const videoId = extractVideoId(input);
  const languages = (await getTracks(videoId)).map((track) => ({
    language: track.name?.runs?.[0]?.text ?? track.name?.simpleText ?? track.languageCode,
    language_code: track.languageCode,
    is_generated: isGenerated(track),
    is_translatable: Boolean(track.isTranslatable),
  }));

  return {
    video_id: videoId,
    manual: languages.filter((language) => !language.is_generated),
    generated: languages.filter((language) => language.is_generated),
  };
};

/**
 * Choose a caption track. A language the caller asked for must exist. Without
 * one, prefer English and otherwise use the language spoken in the video.
 */
const pickTrack = (tracks, languageCode, preferGenerated) => {
  const inLanguage = (code) => {
    const matches = tracks.filter((track) => track.languageCode === code);
    const candidates = matches.length > 0
      ? matches
      : tracks.filter((track) => track.languageCode.startsWith(`${code}-`));
    return candidates.find((track) => isGenerated(track) === preferGenerated) ?? candidates[0];
  };

  if (languageCode) {
    const track = inLanguage(languageCode);
    if (track) return track;
    const available = [...new Set(tracks.map((t) => t.languageCode))].join(', ');
    throw serviceError(`No "${languageCode}" captions for this video. Available: ${available}.`, 404, 'no_captions');
  }

  const spoken = tracks.find(isGenerated)?.languageCode;
  return inLanguage('en') ?? (spoken && inLanguage(spoken)) ?? tracks[0];
};

/**
 * Download a caption track
 * @returns {Promise<Array>} [{ text, offset, duration }] with times in milliseconds
 */
const fetchTranscript = async (track) => {
  const url = new URL(track.baseUrl);
  url.searchParams.set('fmt', 'json3');

  const { data } = await axios.get(url.href, {
    headers: { 'User-Agent': USER_AGENT },
    timeout: TIMEOUT_MS,
  });

  const transcript = (data?.events ?? [])
    .map((event) => ({
      text: (event.segs ?? []).map((seg) => seg.utf8 ?? '').join('').replace(/\s+/g, ' ').trim(),
      offset: event.tStartMs ?? 0,
      duration: event.dDurationMs ?? 0,
    }))
    .filter((entry) => entry.text);

  // Auto-generated captions overlap: end each line when the next one starts
  transcript.forEach((entry, index) => {
    const gap = (transcript[index + 1]?.offset ?? Infinity) - entry.offset;
    if (gap > 0) entry.duration = Math.min(entry.duration, gap);
  });

  return transcript;
};

/**
 * Get subtitles in the requested format
 * @param {string} input - YouTube video URL or video ID
 * @param {string} [languageCode] - Language code. Default: English, or the spoken language
 * @param {string} format - Output format: 'srt', 'vtt', 'txt', 'json'
 * @param {boolean} preferGenerated - Prefer auto-generated subtitles
 * @returns {Promise<Object>} Formatted subtitles and metadata
 */
const getSubtitles = async (input, languageCode, format = 'txt', preferGenerated = false) => {
  const videoId = extractVideoId(input);
  const track = pickTrack(await getTracks(videoId), languageCode, preferGenerated);

  const cacheKey = cache.generateKey('captions', videoId, track.languageCode, track.kind);
  let transcript = cache.get(cacheKey);
  if (!transcript) {
    transcript = await fetchTranscript(track).catch((error) => {
      console.warn('Caption download failed:', error.message);
      return [];
    });
    if (transcript.length === 0) {
      throw serviceError('YouTube did not return the captions for this video.', 502, 'blocked');
    }
    cache.set(cacheKey, transcript);
  }

  const metadata = await getMetadata(videoId);

  return {
    content: formatTranscript(transcript, format),
    filename: generateFilename(metadata, track.languageCode, format),
    format,
    languageCode: track.languageCode,
    metadata,
  };
};

/**
 * Format transcript to different formats (matching Python app)
 * @param {Array} transcript - Raw transcript data
 * @param {string} format - Output format
 * @returns {string} Formatted content
 */
const formatTranscript = (transcript, format) => {
  switch (format.toLowerCase()) {
    case 'srt':
      return formatToSRT(transcript);
    case 'vtt':
      return formatToVTT(transcript);
    case 'txt':
      return formatToTXT(transcript);
    case 'json':
      return JSON.stringify(transcript, null, 2);
    default:
      return formatToSRT(transcript);
  }
};

/**
 * Format transcript to SRT format
 */
const formatToSRT = (transcript) => {
  let srt = '';
  transcript.forEach((entry, index) => {
    const startTime = formatTime(entry.offset);
    const endTime = formatTime(entry.offset + entry.duration);
    srt += `${index + 1}\n${startTime} --> ${endTime}\n${entry.text}\n\n`;
  });
  return srt;
};

/**
 * Format transcript to VTT format
 */
const formatToVTT = (transcript) => {
  let vtt = 'WEBVTT\n\n';
  transcript.forEach((entry) => {
    const startTime = formatTime(entry.offset, '.');
    const endTime = formatTime(entry.offset + entry.duration, '.');
    vtt += `${startTime} --> ${endTime}\n${entry.text}\n\n`;
  });
  return vtt;
};

/**
 * Format transcript to plain text
 */
const formatToTXT = (transcript) => {
  return transcript.map(entry => entry.text).join(' ');
};

/**
 * Format milliseconds as HH:MM:SS,mmm. SRT uses a comma, VTT a full stop.
 */
const formatTime = (ms, separator = ',') => {
  const pad = (value, length = 2) => String(value).padStart(length, '0');
  const seconds = Math.floor(ms / 1000);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}${separator}${pad(Math.floor(ms % 1000), 3)}`;
};

/**
 * Generate filename like Python app: "channel - title [lang].ext"
 */
const generateFilename = (metadata, languageCode, format) => {
  const channel = sanitizeFilename(metadata.channel || 'unknown');
  const title = sanitizeFilename(metadata.title || 'video');
  return `${channel} - ${title} [${languageCode}].${format}`;
};

module.exports = {
  getMetadata,
  getAvailableLanguages,
  getSubtitles,
};
