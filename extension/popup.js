// Runs each time the extension's button is clicked.
import { readTranscript } from './read-transcript.js';

const MESSAGES = {
  'not-a-video': 'Open a video on YouTube, then click this button again.',
  'still-loading': 'The page is still loading. Wait a moment, then click this button again.',
  'no-transcript': 'No transcript found for this video. If the page was still loading, try again.',
  'not-loaded': 'The transcript did not load. Refresh the page and try again.',
};

const getVideoId = (address) => {
  const url = URL.canParse(address ?? '') ? new URL(address) : null;
  const isVideo = url?.hostname === 'www.youtube.com' && url.pathname === '/watch';
  return isVideo ? url.searchParams.get('v') : null;
};

const run = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const videoId = getVideoId(tab?.url);
  // Chrome hides the address while the tab is moving to another page
  if (!tab?.url && tab?.status === 'loading') return 'still-loading';
  if (!videoId) return 'not-a-video';

  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: readTranscript,
  });
  if (!result?.text) return result?.error ?? 'not-loaded';

  // The popup closes when a new tab opens, so background.js finishes the job
  await chrome.runtime.sendMessage({ videoId, text: result.text });
  window.close();
  return null;
};

run()
  .catch((error) => {
    console.error(error);
    return 'not-loaded';
  })
  .then((problem) => {
    if (problem) document.querySelector('#status').textContent = MESSAGES[problem];
  });
