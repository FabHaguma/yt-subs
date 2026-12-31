/**
 * A cue is one subtitle line: { start, end, text } with times in seconds.
 */

const pad = (value, length = 2) => String(value).padStart(length, '0');

/**
 * Format seconds as HH:MM:SS
 */
export const formatTime = (seconds) => {
  const total = Math.floor(seconds);
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
};

/**
 * Format seconds the way YouTube does: 4:05 or 1:04:05
 */
export const formatClock = (seconds) => formatTime(seconds).replace(/^00:0?/, '').replace(/^0(?=\d:)/, '');

/**
 * Format seconds as HH:MM:SS,mmm (SRT) or HH:MM:SS.mmm (VTT)
 */
const formatPrecise = (seconds, separator) => {
  const ms = Math.round(seconds * 1000);
  return `${formatTime(ms / 1000)}${separator}${pad(ms % 1000, 3)}`;
};

/**
 * Convert the server's transcript ({ text, offset, duration } in ms) to cues
 */
export const toCues = (transcript) => transcript.map(({ text, offset, duration }) => ({
  start: offset / 1000,
  end: (offset + duration) / 1000,
  text,
}));

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?`;
const RANGE_LINE = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);
const TIMED_LINE = new RegExp(String.raw`^\s*\[?${TIME}\]?\s*(.*)$`);
// YouTube adds a spoken version of each time ("1 minute, 5 seconds") when its transcript is copied
const SPOKEN_TIME = /^\d+ (?:hour|minute|second)s?(?:, \d+ (?:hour|minute|second)s?)*$/;

const toSeconds = (hours, minutes, seconds, fraction) =>
  Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(`0.${fraction ?? 0}`);

/**
 * Read cues from pasted text or a file: SRT, VTT, or a transcript copied from YouTube.
 * Returns an empty array when the text has no timestamps.
 */
export const parseTranscript = (input) => {
  const lines = input.replace(/^\uFEFF/, '').split(/\r?\n/);
  const isSubtitleFile = lines.some((line) => RANGE_LINE.test(line));
  const cues = [];
  let current = null;

  for (const line of lines) {
    const range = isSubtitleFile && line.match(RANGE_LINE);
    const timed = !isSubtitleFile && line.match(TIMED_LINE);

    if (range) {
      current = { start: toSeconds(...range.slice(1, 5)), end: toSeconds(...range.slice(5, 9)), text: [] };
      cues.push(current);
    } else if (timed) {
      current = { start: toSeconds(...timed.slice(1, 5)), end: null, text: [timed[5]] };
      cues.push(current);
    } else if (isSubtitleFile && !line.trim()) {
      current = null; // a blank line ends the cue, so numbering and notes are skipped
    } else if (current && !SPOKEN_TIME.test(line.trim())) {
      current.text.push(line);
    }
  }

  return cues
    .map((cue) => ({ ...cue, text: cue.text.join(' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() }))
    .filter((cue) => cue.text)
    .sort((a, b) => a.start - b.start)
    .map((cue, index, all) => ({ ...cue, end: cue.end ?? all[index + 1]?.start ?? cue.start + 3 }));
};

/**
 * Format subtitles for clipboard copy
 * @param {Array} subtitles - Array of cues
 * @param {boolean} withTimestamps - Whether to include timestamps
 * @returns {string} Formatted text
 */
export const formatSubtitlesForCopy = (subtitles, withTimestamps) => {
  if (withTimestamps) {
    return subtitles.map(s => `[${formatTime(s.start)}] ${s.text}`).join('\n');
  }
  return getFullText(subtitles);
};

/**
 * Get full text from subtitles (without timestamps)
 * @param {Array} subtitles - Array of cues
 * @returns {string} Combined text
 */
export const getFullText = (subtitles) => {
  return subtitles.map(s => s.text).join(' ');
};

/**
 * Download subtitles in various formats (client-side generation)
 * @param {Object} options - Download options
 * @param {Array} options.subtitles - Array of cues
 * @param {string} options.title - Video title
 * @param {string} options.channel - Channel name
 * @param {string} options.format - Format: 'txt', 'json', 'srt', or 'vtt'
 */
export const downloadSubtitles = ({ subtitles, title, channel, format }) => {
  let content = '';
  // Sanitize filename parts to remove invalid characters
  const safeTitle = (title || 'subtitles').replace(/[<>:"/\\|?*]/g, '_');
  const safeChannel = channel ? channel.replace(/[<>:"/\\|?*]/g, '_') : '';
  const baseFilename = safeChannel ? `${safeChannel} - ${safeTitle}` : safeTitle;
  let filename = `${baseFilename}.${format}`;
  let type = 'text/plain';

  switch (format) {
    case 'json':
      content = JSON.stringify(
        subtitles.map(s => ({ start: formatTime(s.start), end: formatTime(s.end), text: s.text })), null, 2
      );
      type = 'application/json';
      break;
    case 'srt':
      content = subtitles.map((s, i) => {
        return `${i + 1}\n${formatPrecise(s.start, ',')} --> ${formatPrecise(s.end, ',')}\n${s.text}\n`;
      }).join('\n');
      type = 'application/x-subrip';
      break;
    case 'vtt':
      content = 'WEBVTT\n\n' + subtitles.map(s => {
        return `${formatPrecise(s.start, '.')} --> ${formatPrecise(s.end, '.')}\n${s.text}\n`;
      }).join('\n');
      type = 'text/vtt';
      break;
    default:
      content = getFullText(subtitles);
  }

  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * Copy text to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<void>}
 */
export const copyToClipboard = async (text) => {
  await navigator.clipboard.writeText(text);
};
