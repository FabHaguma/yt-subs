import { ArrowLeft, Download } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import Header from '../Header';
import Footer from '../Footer';
import appStyles from '../../App.module.css';
import styles from './ExtensionPage.module.css';

function ExtensionPage() {
  const [theme, toggleTheme] = useTheme();

  return (
    <div className={appStyles.container}>
      <Header theme={theme} onToggleTheme={toggleTheme} />

      <main className={styles.card}>
        <a className={styles.back} href="/"><ArrowLeft size={16} aria-hidden="true" /> Back to YT Subs</a>
        <h2>Get transcripts in one click</h2>
        <p>
          With the YT Subs extension, click its button on any YouTube video that has a transcript.
          The transcript opens here, ready to search, explore and download.
        </p>
        <a className={styles.download} href="/ytsubs-extension.zip" download>
          <Download size={18} aria-hidden="true" /> Download the extension
        </a>
        <p className={styles.note}>Free. For Chrome, Edge and Brave on a computer.</p>

        <h3>Install it</h3>
        <ol>
          <li>Unzip the file you downloaded. On Windows, right-click it and choose <strong>Extract All</strong>.</li>
          <li>Type <code>chrome://extensions</code> in the address bar and press Enter.</li>
          <li>Turn on <strong>Developer mode</strong>.</li>
          <li>Click <strong>Load unpacked</strong> and choose the unzipped <strong>ytsubs-extension</strong> folder.</li>
          <li>Click the puzzle icon next to the address bar and pin <strong>YT Subs</strong>.</li>
        </ol>
        <p className={styles.note}>
          Keep the folder on your computer. If you delete or move it, the extension stops working.
        </p>

        <h3>Use it</h3>
        <ol>
          <li>Open a video on YouTube.</li>
          <li>Click the YT Subs button. A new tab opens with the transcript.</li>
        </ol>

        <h3>Privacy</h3>
        <p>
          The extension reads a YouTube page only when you click its button, and takes only the video&rsquo;s ID and
          transcript. It passes them to this site in your browser. The site sends the video ID to our server to look up
          the title. The transcript stays in your browser unless you ask AI Chat a question, which sends it to our server
          and to Google Gemini to get an answer.
        </p>
      </main>

      <Footer />
    </div>
  );
}

export default ExtensionPage;
