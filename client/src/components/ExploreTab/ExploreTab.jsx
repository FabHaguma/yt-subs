import { useMemo, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { findMatches, getPace, getTopWords, getWords } from '../../utils/explore';
import { formatClock } from '../../utils/subtitles';
import Timeline from './Timeline';
import styles from './ExploreTab.module.css';

const READING_PACE = 238; // average silent reading speed, in words a minute
const LIST_LIMIT = 30;

/** One row per subtitle line, even when it contains the words more than once */
const groupByLine = (matches) => {
  const lines = [];
  for (const match of matches) {
    const line = lines[lines.length - 1];
    if (line?.cueIndex === match.cueIndex) line.matches.push(match);
    else lines.push({ cueIndex: match.cueIndex, matches: [match] });
  }
  return lines;
};

const highlight = (text, matches) => {
  const parts = [];
  let position = 0;
  for (const match of matches) {
    const from = Math.max(position, match.from);
    const to = Math.min(match.to, text.length);
    parts.push(text.slice(position, from), <mark key={from} className={styles.mark}>{text.slice(from, to)}</mark>);
    position = to;
  }
  return [...parts, text.slice(position)];
};

function Moment({ matches, cue, onSeek }) {
  return (
    <li>
      <button type="button" className={styles.moment} onClick={() => onSeek(cue.start)}>
        <span className={styles.momentTime}><Play size={12} aria-hidden="true" /> {formatClock(cue.start)}</span>
        <span>{highlight(cue.text, matches)}</span>
      </button>
    </li>
  );
}

function ExploreTab({ subtitles, videoDuration, currentTime, onSeek }) {
  const { words, duration, topWords, pace } = useMemo(() => {
    const spoken = getWords(subtitles);
    const total = Math.max(videoDuration || 0, subtitles[subtitles.length - 1].end, 1);
    return { words: spoken, duration: total, topWords: getTopWords(spoken), pace: getPace(spoken, total) };
  }, [subtitles, videoDuration]);

  const [query, setQuery] = useState(topWords[0] ?? '');
  const [showAll, setShowAll] = useState(false);
  const matches = useMemo(() => findMatches(words, query), [words, query]);
  const lines = useMemo(() => groupByLine(matches), [matches]);

  const search = (value) => {
    setQuery(value);
    setShowAll(false);
  };

  const trimmed = query.trim();
  const listed = showAll ? lines : lines.slice(0, LIST_LIMIT);

  return (
    <div>
      <dl className={styles.stats}>
        <div><dt>Words spoken</dt><dd>{words.length.toLocaleString()}</dd></div>
        <div><dt>Average pace</dt><dd>{Math.round(words.length / (duration / 60))} <small>words a minute</small></dd></div>
        <div>
          <dt>Time to read it</dt>
          <dd>{formatClock((words.length / READING_PACE) * 60)} <small>instead of {formatClock(duration)}</small></dd>
        </div>
      </dl>

      <label className={styles.searchLabel} htmlFor="explore-search">Find every time something is said</label>
      <div className={styles.searchField}>
        <Search size={18} aria-hidden="true" />
        <input
          id="explore-search"
          type="search"
          placeholder="Type a word or phrase"
          value={query}
          onChange={(event) => search(event.target.value)}
        />
      </div>

      {topWords.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Words said most in this video">
          {topWords.map((word) => (
            <button
              key={word}
              type="button"
              className={styles.chip}
              aria-pressed={trimmed.toLowerCase() === word}
              onClick={() => search(word)}
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <p className={styles.rowTitle} role="status">
        {trimmed
          ? `“${trimmed}” is said ${matches.length === 1 ? 'once' : `${matches.length.toLocaleString()} times`}`
          : 'Type a word to see when it is said'}
      </p>

      <Timeline
        duration={duration}
        matches={matches}
        cues={subtitles}
        pace={pace}
        currentTime={currentTime}
        onSeek={onSeek}
      />

      {matches.length > 0 && (
        <>
          <ul className={styles.moments}>
            {listed.map((line) => (
              <Moment
                key={line.cueIndex}
                matches={line.matches}
                cue={subtitles[line.cueIndex]}
                onSeek={onSeek}
              />
            ))}
          </ul>
          {listed.length < lines.length && (
            <button type="button" className={styles.showAll} onClick={() => setShowAll(true)}>
              Show all {lines.length.toLocaleString()} moments
            </button>
          )}
        </>
      )}

      {pace.length > 2 && (
        <details className={styles.paceTable}>
          <summary>Talking pace as a table</summary>
          <table>
            <thead><tr><th scope="col">From</th><th scope="col">Words a minute</th></tr></thead>
            <tbody>
              {pace.map((bin) => (
                <tr key={bin.start}>
                  <td><button type="button" onClick={() => onSeek(bin.start)}>{formatClock(bin.start)}</button></td>
                  <td>{bin.pace}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}

export default ExploreTab;
