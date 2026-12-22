# StudioFlow AI — Video Studio Free v2 ($0 Tier)

أداة إنتاج فيديو مستقلة ومجانية بالكامل (Free Tier) عامة ومستقلة لجميع صناع المحتوى بالعربي (مصري / فصحى / خليجي / شامي) والإنجليزي.

## المكونات الرئيسية
- **`apps/web/`**: واجهة استوديو عربية RTL داكنة (`#0B0F14` / `#141A23` / `#B4FF39` + `IBM Plex Sans Arabic`) جاهزة للرفع على **Cloudflare Pages** مع وضع Demo صادق لو لم يتم ربط الـ Worker بعد.
- **`apps/worker/`**: منسق **Cloudflare Worker** يربط:
  - Smart LLM Router (`Groq` → `OpenRouter :free` → `Cloudflare Workers AI`)
  - Proxy لصوت **Arabic Voice Studio** (`https://arabic-voice-studio.pages.dev`) عبر `env.STUDIO_API_TOKEN`
  - Skill Loader ذكي يختار القواعد المطلوبة فقط لكل منصة وستايل (بدون سقف 100 مهارة!)
  - Render Dispatch عبر **GitHub Actions** `workflow_dispatch`
- **`skills-registry/`**: سجل كامل يفكك **145 مهارة فردية** (بما فيها `11 yt-*` و `13 ig-*` ومهارات Round-1 / Round-2 المفككة ومرجع `scripting-8-bit-explainer-videos.md`).
- **`renderer/`**: محرك ريندر محدد (Deterministic) بـ Node.js + FFmpeg + `ffprobe` QA gate مع صوتيات SFX/BPM مولدة بالكود وكابشن RTL عربي.
- **`.github/workflows/render-video.yml`**: Workflow جاهز للتشغيل المجاني على GitHub Actions (مع رفع إلى Cloudflare R2 أو GitHub Artifact كـ fallback).

## التشغيل السريع (Local Smoke Test)
```bash
cd renderer
npm run validate
npm run smoke
```
راجع ملف `DEPLOY.md` لخطوات النشر المجاني الكامل في 10 دقائق.
