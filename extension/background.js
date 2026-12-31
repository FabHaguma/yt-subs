// Opens YT Subs in a new tab and hands it the transcript.
const SITE = 'https://www.ytsubs.haguma.com/';
const GIVE_UP_MS = 30 * 1000;

const deliver = (tabId, transcript) => chrome.scripting.executeScript({
  target: { tabId },
  world: 'MAIN',
  args: [transcript],
  // App.jsx listens for this event, and also checks the variable when it starts
  func: (data) => {
    window.ytsubsTranscript = data;
    window.dispatchEvent(new Event('ytsubs-transcript'));
  },
});

const openInYtSubs = async (transcript) => {
  const tab = await chrome.tabs.create({ url: SITE });

  // Chrome refuses until the new tab has reached YT Subs, so keep trying for a while
  for (const end = Date.now() + GIVE_UP_MS; Date.now() < end;) {
    try {
      await deliver(tab.id, transcript);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
};

chrome.runtime.onMessage.addListener((transcript) => {
  openInYtSubs(transcript);
});
