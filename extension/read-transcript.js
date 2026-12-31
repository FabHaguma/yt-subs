/**
 * Opens YouTube's own transcript panel and reads it.
 * Chrome runs this inside the YouTube page, so it cannot use anything defined outside the function.
 *
 * If YouTube changes its page and the extension stops working, the names to update are the ones below.
 */
export async function readTranscript() {
  const BUTTON = 'ytd-video-description-transcript-section-renderer button';
  const LINE = 'transcript-segment-view-model, ytd-transcript-segment-renderer';
  const TIME = '.ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp';
  const TEXT = 'span[role="text"], .segment-text';

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (find, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await pause(200)) {
      const found = find();
      if (found) return found;
    }
    return null;
  };

  // Lines left over from a previous video stay in the page but are hidden
  const getLines = () => [...document.querySelectorAll(LINE)].filter((line) => line.getClientRects().length > 0);

  // Done when there are lines and their number has stopped growing
  const waitForLines = (ms) => {
    let previous = 0;
    return waitFor(() => {
      const current = getLines();
      const isComplete = current.length > 0 && current.length === previous;
      previous = current.length;
      return isComplete && current;
    }, ms);
  };

  // YouTube ignores the button until the page is ready, so press it again if nothing opens
  let lines = null;
  for (let attempt = 0; attempt < 3 && !lines; attempt += 1) {
    if (getLines().length === 0) {
      const button = await waitFor(() => document.querySelector(BUTTON), 15000);
      if (!button) return { error: 'no-transcript' };
      button.click();
    }
    lines = await waitForLines(5000);
  }
  if (!lines) return { error: 'not-loaded' };

  const read = (line, selector) => line.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
  const text = lines
    .map((line) => [read(line, TIME), read(line, TEXT)])
    .filter(([time, words]) => time && words)
    .map((parts) => parts.join(' '))
    .join('\n');
  return text ? { text } : { error: 'not-loaded' };
}
