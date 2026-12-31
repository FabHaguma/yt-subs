import { useCallback, useEffect, useState } from 'react';
import { Header, Footer, SearchBar, VideoCard, ContentPanel, ErrorModal, TranscriptImport } from './components';
import { fetchMetadata, fetchSubtitles, searchContent, getPresets } from './services/api';
import { formatSubtitlesForCopy, downloadSubtitles, copyToClipboard, getFullText, parseTranscript, toCues } from './utils/subtitles';
import { useTheme } from './hooks/useTheme';
import styles from './App.module.css';

const getErrorMessage = (error) => (
  error.response?.data?.message || error.response?.data?.error || error.message
);

function App() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const [subtitles, setSubtitles] = useState([]);
  const [subtitleError, setSubtitleError] = useState('');
  const [seek, setSeek] = useState(null); // { time }, a new object for every jump
  const [currentTime, setCurrentTime] = useState(null);
  const [activeTab, setActiveTab] = useState('subtitles');
  const [chatQuery, setChatQuery] = useState('');
  const [chatResponse, setChatResponse] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMode, setChatMode] = useState('direct');
  const [presets, setPresets] = useState({ search: [], extract: [], chat: [] });
  const [dialog, setDialog] = useState({ message: '', tone: 'error' });
  const [theme, toggleTheme] = useTheme();

  useEffect(() => {
    // Fetch available AI presets
    const loadPresets = async () => {
      try {
        const data = await getPresets();
        setPresets(data);
      } catch (error) {
        console.error('Failed to load AI presets:', error);
      }
    };
    loadPresets();
  }, []);

  /**
   * Show a video. Pass cues when the transcript is already known, to skip asking the server for it.
   */
  const loadVideo = useCallback(async (video, cues = null) => {
    setLoading(true);
    setMetadata(null);
    setSubtitles([]);
    setSubtitleError('');
    setSeek(null);
    setCurrentTime(null);
    setChatResponse('');

    try {
      setMetadata(await fetchMetadata(video));
    } catch (error) {
      console.error('Error details:', error);
      setDialog({ message: getErrorMessage(error) || 'Could not load video data.', tone: 'error' });
      setLoading(false);
      return;
    }

    try {
      setSubtitles(cues ?? toCues((await fetchSubtitles(video, 'json')).content));
    } catch (error) {
      console.error('Error details:', error);
      setSubtitleError(getErrorMessage(error) || 'The captions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleFetchVideo = (e) => {
    e.preventDefault();
    if (url) loadVideo(url);
  };

  useEffect(() => {
    // The browser extension leaves a transcript here (see extension/background.js)
    const receiveTranscript = () => {
      const transcript = window.ytsubsTranscript;
      if (!transcript) return;
      delete window.ytsubsTranscript;

      const cues = parseTranscript(transcript.text);
      setUrl(`https://www.youtube.com/watch?v=${transcript.videoId}`);
      setActiveTab('explore');
      loadVideo(transcript.videoId, cues.length > 0 ? cues : null);
    };
    window.addEventListener('ytsubs-transcript', receiveTranscript);
    receiveTranscript();
    return () => window.removeEventListener('ytsubs-transcript', receiveTranscript);
  }, [loadVideo]);

  const handleSeek = useCallback((time) => setSeek({ time }), []);

  const handleCopy = async (withTimestamps) => {
    const text = formatSubtitlesForCopy(subtitles, withTimestamps);
    await copyToClipboard(text);
    setDialog({ message: 'Copied to clipboard!', tone: 'info' });
  };

  const handleDownload = (format) => {
    downloadSubtitles({
      subtitles,
      title: metadata?.title,
      channel: metadata?.channel,
      format,
    });
  };


  const handleChat = async (e) => {
    e.preventDefault();
    if (!chatQuery) return;
    setChatLoading(true);
    try {
      const text = getFullText(subtitles);
      const result = await searchContent(text, chatQuery, chatMode);
      setChatResponse(result.answer);
    } catch (error) {
      console.error(error);
      setDialog({ message: 'Failed to get answer', tone: 'error' });
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <Header theme={theme} onToggleTheme={toggleTheme} />

      <SearchBar
        url={url}
        setUrl={setUrl}
        onSubmit={handleFetchVideo}
        loading={loading}
      />

      {loading && <div className={styles.loading}>Fetching video data and subtitles...</div>}

      {metadata && (
        <div className={styles.grid}>
          <VideoCard metadata={metadata} seek={seek} onSeek={handleSeek} onTime={setCurrentTime} />

          {subtitleError && subtitles.length === 0 && (
            <TranscriptImport videoId={metadata.id} reason={subtitleError} onImport={setSubtitles} />
          )}

          {subtitles.length > 0 && <ContentPanel
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            subtitles={subtitles}
            videoDuration={metadata.duration}
            currentTime={currentTime}
            onSeek={handleSeek}
            chatQuery={chatQuery}
            setChatQuery={setChatQuery}
            chatResponse={chatResponse}
            chatLoading={chatLoading}
            chatMode={chatMode}
            onChatModeChange={setChatMode}
            presets={presets}
            onChat={handleChat}
            onCopy={handleCopy}
            onDownload={handleDownload}
          />}
        </div>
      )}

      <Footer />

      <ErrorModal
        isOpen={!!dialog.message}
        title={dialog.tone === 'info' ? 'Notice' : 'Error'}
        tone={dialog.tone}
        message={dialog.message}
        onClose={() => setDialog({ message: '', tone: 'error' })}
      />
    </div>
  );
}

export default App;
