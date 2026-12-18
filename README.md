# Advent Meet — Google Meet-Style Video Conferencing

Full-stack real-time video conferencing web application built with React, TypeScript, Tailwind CSS, Lucide icons, WebRTC, and Socket.IO.

## Architecture

- **Frontend (`client/`)**: React + Vite + TypeScript + Tailwind CSS (`#131314` / `#202124` dark stage).
  - **WebRTC Mesh (`useWebRTC`)**: Peer-to-peer `RTCPeerConnection` management with polite/impolite negotiation (glare prevention), ICE candidate queuing, live media track replacement for camera/mic/screen-share, and WebRTC `getStats()` connection quality monitoring.
  - **Media & Audio (`useMediaDevices`, `useAudioAnalyser`)**: Pre-join device enumeration (camera, mic, speaker), Web Audio API real-time mic level meter & active speaker detection, and graceful permission/hardware error handling.
  - **Modular UI**: `Home`, `Lobby`, `VideoGrid` (Tiled, Spotlight, Sidebar, PiP self-view), `ControlBar` (with `Ctrl/Cmd+D` & `Ctrl/Cmd+E` shortcuts), `ChatPanel`, `ParticipantsPanel` (host controls + waiting room), and `PostCall`.
- **Signaling Server (`server/`)**: Node.js + Express + Socket.IO.
  - REST endpoints for generating/validating meeting codes (`abc-defg-hij`).
  - WebSocket signaling for room presence, SDP offer/answer & ICE candidate exchange, mute/camera/screen-share state sync, waiting room (knock / admit / deny), host moderation (mute participant / remove participant), live chat, hand raise, and floating reactions.

## Folder Structure

```text
advent/
├── package.json              # Root scripts to run server & client concurrently
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # Express + Socket.IO signaling server
│       └── types.ts          # Shared signaling & room types
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css
        ├── types/
        │   └── meet.ts       # Client types (Participant, ChatMessage, Layout, etc.)
        ├── hooks/
        │   ├── useMediaDevices.ts
        │   ├── useAudioLevel.ts
        │   └── useWebRTC.ts
        ├── utils/
        │   └── meetingCode.ts
        └── components/
            ├── Home.tsx
            ├── Lobby.tsx
            ├── MeetingRoom.tsx
            ├── VideoGrid.tsx
            ├── VideoTile.tsx
            ├── ControlBar.tsx
            ├── ChatPanel.tsx
            ├── ParticipantsPanel.tsx
            └── PostCall.tsx
```

## Setup & Local Development

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Configure environment variables** (optional for local dev — defaults work out of the box):
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`

3. **Start both signaling server and frontend**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Signaling server: `http://localhost:3001`

4. **Production build check**:
   ```bash
   npm run build
   ```

## Deploying with GitHub + Vercel

Vercel hosts the React frontend (`vercel.json` is preconfigured at the repository root), while the stateful Socket.IO signaling server (`server/`) runs on a persistent Node.js host (such as Render, Railway, or Fly.io):

1. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial Advent Meet release"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. **Deploy the Signaling Server (`server/`)**:
   - Connect the GitHub repo on [Render](https://render.com) (using the included `render.yaml` Blueprint) or Railway.
   - Set `CLIENT_ORIGIN` to your Vercel URL (comma-separated if multiple, e.g. `https://your-app.vercel.app,http://localhost:5173`).
   - Note the deployed server URL (e.g. `https://advent-meet-signaling.onrender.com`).

3. **Deploy the Frontend (`client/`) on Vercel**:
   - Import the GitHub repository in [Vercel](https://vercel.com) (`vercel.json` automatically sets install, build, `client/dist` output, and SPA rewrites).
   - Add the environment variable `VITE_SIGNALING_URL` set to your signaling server URL (e.g. `https://advent-meet-signaling.onrender.com`).
   - Optionally add `VITE_TURN_URL`, `VITE_TURN_USERNAME`, and `VITE_TURN_CREDENTIAL` for strict corporate NAT/firewall traversal.
   - Deploy!
