import { useState } from 'react';
import { Upload } from 'lucide-react';
import { parseTranscript } from '../../utils/subtitles';
import styles from './TranscriptImport.module.css';

/**
 * Shown when the server could not get the captions: the visitor can bring the transcript instead.
 */
function TranscriptImport({ videoId, reason, onImport }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const importText = (value) => {
    const cues = parseTranscript(value);
    if (cues.length === 0) {
      setError('No timestamps found. Copy the transcript with its times, or choose an SRT or VTT file.');
      return;
    }
    onImport(cues);
  };

  const handleFile = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // lets the same file be chosen again
    if (file) importText(await file.text());
  };

  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        importText(text);
      }}
    >
      <h2 className={styles.title}>Add the transcript yourself</h2>
      <p className={styles.reason}>{reason} You can paste the transcript here and everything else will work.</p>
      <ol className={styles.steps}>
        <li>
          <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">Open the video on YouTube</a>
        </li>
        <li>Open its description and choose <strong>Show transcript</strong>.</li>
        <li>Select the whole transcript, copy it and paste it below.</li>
      </ol>
      <p className={styles.tip}>
        On a computer, the <a href="/extension">YT Subs extension</a> does all of this in one click.
      </p>

      <label className={styles.label} htmlFor="transcript-text">Transcript</label>
      <textarea
        id="transcript-text"
        className={styles.textarea}
        placeholder={'0:00\nFirst line\n0:04\nSecond line'}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setError('');
        }}
      />
      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={!text.trim()}>Use this transcript</button>
        <label className={styles.file}>
          <Upload size={16} aria-hidden="true" /> Choose an SRT or VTT file
          <input type="file" accept=".srt,.vtt,.txt" onChange={handleFile} />
        </label>
      </div>
    </form>
  );
}

export default TranscriptImport;
