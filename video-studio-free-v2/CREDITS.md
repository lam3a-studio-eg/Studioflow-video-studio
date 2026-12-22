# Credits & Third-Party Licenses

This MVP uses only free-tier services and open-source tools:

- **IBM Plex Sans Arabic** (Google Fonts) — SIL Open Font License 1.1
- **FFmpeg / ffprobe** — LGPL v2.1+ / GPL v2+ (used via CLI in GitHub Actions / local runner)
- **Node.js** — MIT License
- **Cloudflare Workers & Pages** — Free Tier hosting
- **GitHub Actions** — Free Tier CI rendering
- **Groq / OpenRouter / Cloudflare Workers AI** — Free Tier LLM inference APIs
- **Arabic Voice Studio** (`https://arabic-voice-studio.pages.dev`) — Yusuf's external voice/transcription API (accessed solely via `STUDIO_API_TOKEN` secret)
- **Skills Registry** — Lightweight routing descriptors derived from Yusuf's personal skills library (`youtube-agent-skill`, `instagram-agent-skill`, `8-bit-orbit-video-template`, `video-shotcraft`, `ffmpeg-skill`, `claude-shorts`, `claude-video`, `neon-skill`, and motion/design skills).
