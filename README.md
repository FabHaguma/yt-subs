# yt-subs

A simple web app that downloads YouTube video subtitles, lets you explore what is said and when, and answers questions about the video.

## Features

*   **Download Subtitles**: Fetch subtitles in TXT, JSON, or VTT formats.
*   **Explore**: Find every moment a word or phrase is said, see the talking pace over time, and click to play the video from there. Runs in the browser, without AI.
*   **Bring your own transcript**: Paste a transcript or open an SRT/VTT file when YouTube blocks the server.
*   **AI Search**: Ask questions about the video content and get answers based on the transcript.
*   **Metadata**: View video thumbnail, view count, and duration.

## Tech Stack

*   **Frontend**: React, Vite, CSS Modules
*   **Backend**: Node.js, Express
*   **AI**: Google Gemini (via `@google/generative-ai`)
*   **Captions**: Requested directly from YouTube (`server/src/services/youtube.js`)
*   **Containerization**: Docker

## Prerequisites

*   **Docker** and **Docker Compose** installed on your machine.
*   A **Google Gemini API Key**.

## Installation & Running (Docker)

1.  **Clone the repository**:
    ```bash
    git clone <your-repo-url>
    cd yt-subs
    ```

2.  **Set up Environment Variables**:
    Create a `.env` file in the root directory (or use the one in `server/.env` if running locally without docker, but for docker-compose, you can pass it inline or create a root `.env`).
    
    For Docker Compose, you can create a `.env` file in the root:
    ```
    GEMINI_API_KEY=your_actual_api_key_here
    ```

3.  **Build and Run**:
    ```bash
    docker-compose up --build
    ```

4.  **Access the App**:
    Open your browser and go to `http://localhost:3000`.

## Manual Installation (Ubuntu VPS)

If you prefer to run it without Docker:

```bash
# Install dependencies
cd server && npm install
cd ../client && npm install

# Build client
cd ../client && npm run build

# Start server
cd ../server
# Make sure .env has your GEMINI_API_KEY
npm start
```

