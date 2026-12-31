# YT Subs extension

Adds a button to Chrome, Edge and Brave that opens the transcript of a YouTube video in YT Subs.

| File | What it does |
| --- | --- |
| `manifest.json` | Name, version, icons and permissions |
| `popup.html`, `popup.js` | The small window shown when the button is clicked |
| `read-transcript.js` | Opens YouTube's transcript panel and reads it |
| `background.js` | Opens YT Subs and hands over the transcript |

## Try a change on your computer

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.
3. After editing a file, click the reload arrow on the extension's card.

If YouTube changes its page and the button stops working, update the names at the top of `read-transcript.js`.

## Release a new version

1. Raise `version` in `manifest.json`.
2. In the `client` folder, run `npm run extension` (Windows). It rebuilds `client/public/ytsubs-extension.zip`.
3. Deploy the site. If the extension is in the Chrome Web Store, upload the same ZIP there.

## Publish in the Chrome Web Store

1. Register at https://chrome.google.com/webstore/devconsole and pay the one-time fee.
2. Click **New item** and upload `client/public/ytsubs-extension.zip`.
3. Fill in the listing. Use https://www.ytsubs.haguma.com/extension as the privacy policy address.
4. Explain the permissions:
   - `activeTab` and `scripting`: read the transcript of the YouTube video when the button is clicked.
   - `www.ytsubs.haguma.com`: hand the transcript to the site.
5. Submit for review. Once approved, replace the download steps in `client/src/components/ExtensionPage/ExtensionPage.jsx` with a link to the store page.
