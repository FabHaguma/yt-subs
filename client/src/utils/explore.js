/**
 * Transcript analysis for the Explore tab. Everything runs in the browser.
 */

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

// Words too common to say anything about a video (English and French, with spoken filler)
const COMMON_WORDS = new Set(`
a about actually after again all almost also always am an and another any anything are around as at away back be because
been before being between both but by came can cannot come could day did didn different do does doesn doing don done down
each else end even ever every everything few first for from get gets getting give go goes going gonna good got gotta great
guys had has have having he hello her here hey him his how i if in into is isn it its just keep kind know last less let like
little ll look lot made make makes making many may maybe me mean might more most much must my need never new next no not
nothing now of off oh ok okay old on once one only or other our out over own part people pretty probably put quite re
really right said same say saying says see she should since so some something sort still stuff such sure take tell than
thank thanks that the their them then there these they thing things think this those though three through time to today too
try trying two uh um under until up us use used using ve very wanna want wanted was wasn way we well went were what when
where which while who whole why will with won work would yeah year years yes yet you your
alors apres au aussi autre aux avant avec avoir bah bien bon ca car ce cela ces cest cet cette chez comme comment dans de
des deux dire dit donc du elle elles en encore entre est et etait ete etre eu euh fait faire faut hein ici il ils jai je
juste la le les leur leurs lui ma mais me meme mes moi moins mon ne non nos notre nous on ont ou oui par parce pas peu peut
plus pour pourquoi quand que quel quelle qui quoi sa sans se sera ses si son sont sur ta tes toi ton tous tout toute toutes
tres trop tu un une va vais voila vos votre vous vraiment y
`.trim().split(/\s+/));

const LATIN_WORD = /^[a-z0-9]+$/;

/** Compare words without case or accents, so "cafe" finds "Café" */
const normalize = (word) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();

/** Blank out sound descriptions such as [Music] or (Laughter), keeping every other character in place */
const withoutSounds = (text) => text.replace(/\[[^\]]*\]|\([^)]*\)/g, (match) => ' '.repeat(match.length));

const splitWords = (text) => [...segmenter.segment(withoutSounds(text))].filter((part) => part.isWordLike);

/**
 * List every spoken word with its position in the text and an estimated time
 */
export const getWords = (cues) => cues.flatMap((cue, cueIndex) => {
  const parts = splitWords(cue.text);
  const end = Math.max(cue.start, Math.min(cue.end, cues[cueIndex + 1]?.start ?? cue.end));
  return parts.map(({ segment, index }, position) => ({
    word: normalize(segment),
    label: segment.toLowerCase(),
    time: cue.start + ((end - cue.start) * position) / parts.length,
    cueIndex,
    from: index,
    to: index + segment.length,
  }));
});

/**
 * Find a word or phrase. The last word may be unfinished, so results appear while typing.
 */
export const findMatches = (words, query) => {
  const wanted = splitWords(query).map((part) => normalize(part.segment));
  if (wanted.length === 0) return [];

  const last = wanted.length - 1;
  const matches = [];
  for (let i = 0; i + last < words.length; i += 1) {
    const found = wanted.every((word, offset) => (
      offset === last ? words[i + offset].word.startsWith(word) : words[i + offset].word === word
    ));
    if (found) {
      const { time, cueIndex, from } = words[i];
      const end = words[i + last];
      // A phrase can run into the next line: highlight up to the end of its first one
      matches.push({ time, cueIndex, from, to: end.cueIndex === cueIndex ? end.to : Infinity });
    }
  }
  return matches;
};

/**
 * The words that stand out most in this video
 */
export const getTopWords = (words, limit = 12) => {
  const counts = new Map();
  for (const { word, label } of words) {
    const tooShort = LATIN_WORD.test(word) && word.length < 3;
    const isContraction = word.includes("'"); // "that's", "we're"
    if (tooShort || isContraction || /^\d+$/.test(word) || COMMON_WORDS.has(word)) continue;
    const entry = counts.get(word) ?? { label, count: 0 };
    entry.count += 1;
    counts.set(word, entry);
  }
  return [...counts.values()]
    .filter((entry) => entry.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => entry.label);
};

const BIN_SECONDS = [10, 15, 20, 30, 60, 120, 300, 600];
const MAX_BINS = 48;

/**
 * Words per minute across the video, in equal slices of time
 */
export const getPace = (words, duration) => {
  const size = BIN_SECONDS.find((seconds) => duration / seconds <= MAX_BINS) ?? Math.ceil(duration / MAX_BINS);
  const count = Math.max(1, Math.round(duration / size));
  const bins = Array.from({ length: count }, (_, index) => ({
    start: index * size,
    // The last slice takes whatever time is left over
    end: index === count - 1 ? duration : (index + 1) * size,
    words: 0,
  }));
  for (const { time } of words) bins[Math.min(count - 1, Math.floor(time / size))].words += 1;
  return bins.map((bin) => ({ ...bin, pace: Math.round(bin.words / ((bin.end - bin.start) / 60)) }));
};
