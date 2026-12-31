import { useState } from 'react';
import { formatClock } from '../../utils/subtitles';
import styles from './ExploreTab.module.css';

const percent = (value, total) => `${Math.min(100, Math.max(0, (value / total) * 100))}%`;

const nearest = (matches, time) => matches.reduce(
  (best, match) => (Math.abs(match.time - time) < Math.abs(best.time - time) ? match : best)
);

/**
 * Two rows over one time axis: when the searched words are said, and how fast people talk.
 * Clicking either row plays the video from there.
 */
function Timeline({ duration, matches, cues, pace, currentTime, onSeek }) {
  const [hover, setHover] = useState(null);

  const timeAt = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
  };
  const binAt = (time) => pace.find((bin) => time < bin.end) ?? pace[pace.length - 1];

  const matchTarget = (event) => {
    if (matches.length === 0) return null;
    const match = nearest(matches, timeAt(event));
    const cue = cues[match.cueIndex];
    return { row: 'matches', at: match.time, seek: cue.start, value: formatClock(cue.start), detail: cue.text };
  };
  const paceTarget = (event) => {
    const bin = binAt(timeAt(event));
    return {
      row: 'pace',
      at: (bin.start + bin.end) / 2,
      seek: bin.start,
      value: `${bin.pace} words a minute`,
      detail: `${formatClock(bin.start)} to ${formatClock(bin.end)}`,
    };
  };

  const rowEvents = (getTarget) => ({
    onPointerMove: (event) => setHover(getTarget(event)),
    onPointerLeave: () => setHover(null),
    onClick: (event) => {
      const target = getTarget(event);
      if (target) onSeek(target.seek);
    },
  });

  const highest = Math.max(...pace.map((bin) => bin.pace), 1);
  const fastest = pace.find((bin) => bin.pace === highest);
  const tooltipSide = hover && hover.at > duration / 2 ? styles.tooltipLeft : styles.tooltipRight;

  const tooltip = (row) => hover?.row === row && (
    <div className={`${styles.tooltip} ${tooltipSide}`} style={{ left: percent(hover.at, duration) }}>
      <strong>{hover.value}</strong>
      <span>{hover.detail}</span>
    </div>
  );
  const playhead = currentTime !== null && (
    <div className={styles.playhead} style={{ left: percent(currentTime, duration) }} />
  );

  return (
    <div className={styles.timeline}>
      {/* The list of moments and the pace table give the same information to keyboards and screen readers */}
      <div className={styles.matchRow} aria-hidden="true" {...rowEvents(matchTarget)}>
        {matches.map((match, index) => (
          <div
            key={index}
            className={`${styles.tick} ${hover?.row === 'matches' && hover.at === match.time ? styles.tickActive : ''}`}
            style={{ left: percent(match.time, duration) }}
          />
        ))}
        {playhead}
        {tooltip('matches')}
      </div>

      {pace.length > 2 && (
        <>
          <div className={styles.rowTitle}>
            Talking pace, words a minute
            <span className={styles.rowNote}>Fastest: {highest} at {formatClock(fastest.start)}</span>
          </div>
          <div className={styles.paceRow} aria-hidden="true" {...rowEvents(paceTarget)}>
            {pace.map((bin) => (
              <div
                key={bin.start}
                className={styles.paceSlot}
                style={{ left: percent(bin.start, duration), width: percent(bin.end - bin.start, duration) }}
              >
                <div
                  className={`${styles.paceBar} ${hover?.row === 'pace' && hover.seek === bin.start ? styles.paceBarActive : ''}`}
                  style={{ height: percent(bin.pace, highest) }}
                />
              </div>
            ))}
            {playhead}
            {tooltip('pace')}
          </div>
        </>
      )}

      <div className={styles.axis} aria-hidden="true">
        {[0, 0.25, 0.5, 0.75, 1].map((part) => <span key={part}>{formatClock(duration * part)}</span>)}
      </div>
    </div>
  );
}

export default Timeline;
