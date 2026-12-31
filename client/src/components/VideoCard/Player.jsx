import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import styles from './VideoCard.module.css';

let apiPromise = null;

/** Load YouTube's player script the first time someone presses play */
const loadYouTubeApi = () => {
  apiPromise ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      apiPromise = null;
      reject(new Error('Could not load the YouTube player'));
    };
    document.head.append(script);
  });
  return apiPromise;
};

/**
 * Thumbnail that turns into the YouTube player when clicked or when a moment is chosen.
 * Remount it (with a key) to change video.
 */
function Player({ videoId, title, thumbnail, seek, onSeek, onTime }) {
  const frameRef = useRef(null);
  const playerRef = useRef(null);
  const seekRef = useRef(seek);
  const [failed, setFailed] = useState(false);
  const started = seek !== null;

  useEffect(() => {
    seekRef.current = seek;
    if (!seek) return;
    frameRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    playerRef.current?.seekTo(seek.time, true);
    playerRef.current?.playVideo();
  }, [seek]);

  useEffect(() => {
    if (!started || failed) return undefined;
    let cancelled = false;
    let timer;
    let player;

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      const host = document.createElement('div');
      frameRef.current.append(host);
      player = new YT.Player(host, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(seekRef.current.time) },
        events: {
          onReady: () => {
            playerRef.current = player;
            player.seekTo(seekRef.current.time, true);
            timer = setInterval(() => onTime(player.getCurrentTime()), 500);
          },
          onError: () => setFailed(true),
        },
      });
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      playerRef.current = null;
      player?.destroy?.();
    };
  }, [started, failed, videoId, onTime]);

  if (failed) {
    return (
      <a
        className={styles.frame}
        href={`https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(seek.time)}s`}
        target="_blank"
        rel="noreferrer"
      >
        <img src={thumbnail} alt="" />
        <span className={styles.playLabel}>This video only plays on YouTube. Open it there.</span>
      </a>
    );
  }

  return (
    <div className={styles.frame} ref={frameRef}>
      {!started && (
        <button type="button" className={styles.playButton} onClick={() => onSeek(0)} aria-label={`Play ${title}`}>
          <img src={thumbnail} alt="" />
          <span className={styles.playIcon}><Play size={28} fill="currentColor" aria-hidden="true" /></span>
        </button>
      )}
    </div>
  );
}

export default Player;
