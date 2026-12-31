import { Eye, Clock, Calendar } from 'lucide-react';
import Player from './Player';
import styles from './VideoCard.module.css';

// Format duration from seconds to MM:SS or HH:MM:SS
const formatDuration = (seconds) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

// Format YYYYMMDD to readable date
const formatDate = (dateStr) => {
  if (!dateStr || dateStr.length !== 8) return dateStr;
  const year = dateStr.substring(0, 4);
  const month = dateStr.substring(4, 6);
  const day = dateStr.substring(6, 8);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
};

function VideoCard({ metadata, seek, onSeek, onTime }) {
  return (
    <div className={styles.card}>
      <Player
        key={metadata.id}
        videoId={metadata.id}
        title={metadata.title}
        thumbnail={metadata.thumbnail}
        seek={seek}
        onSeek={onSeek}
        onTime={onTime}
      />
      <h2 className={styles.videoTitle}>{metadata.title}</h2>
      <div className={styles.metaInfo}>
        {metadata.viewCount && (
          <div className={styles.metaItem}>
            <Eye size={16} /> {Number(metadata.viewCount).toLocaleString()} views
          </div>
        )}
        {metadata.duration && (
          <div className={styles.metaItem}>
            <Clock size={16} /> {formatDuration(metadata.duration)}
          </div>
        )}
        {metadata.uploadDate && (
          <div className={styles.metaItem}>
            <Calendar size={16} /> {formatDate(metadata.uploadDate)}
          </div>
        )}
      </div>
      <div className={styles.metaItem}>Channel: {metadata.channel}</div>
    </div>
  );
}

export default VideoCard;
