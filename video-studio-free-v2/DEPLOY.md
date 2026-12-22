# Deploy Free in 10 Minutes (دليل النشر المجاني)

## 1. Create GitHub Repo & Push
```bash
git init
git add .
git commit -m "feat: StudioFlow AI video studio free v2"
git branch -M main
git remote add origin https://github.com/<YOUR_USER>/video-studio-free.git
git push -u origin main
```

## 2. Deploy Cloudflare Worker (`apps/worker/`)
```bash
cd apps/worker
npm install
npx wrangler login
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put STUDIO_API_TOKEN
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put GITHUB_REPO   # e.g. your-user/video-studio-free
npx wrangler deploy
```
Optional R2 secrets (for direct MP4 URLs instead of GitHub Artifact fallback):
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` (also add `R2_*` in GitHub Repo → Settings → Secrets → Actions).

## 3. Deploy Frontend (`apps/web/`) on Cloudflare Pages
1. Copy your deployed Worker URL into `apps/web/config.js` (`WORKER_BASE_URL`) **or** paste it in the UI input box.
2. In Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect Git repo (or Upload `apps/web/` directly).
3. Build output directory: `apps/web` (no build command needed).

## 4. Test Render
1. Open your Pages URL, pick `dark-comedy` or `8bit`, enter an idea, click **توليد السكريبت**.
2. Review/edit `scene.json`, then click **ابدأ الريندر**.
3. Check **GitHub → Actions → Render Video (StudioFlow AI)** for the generated MP4 artifact (or R2 URL).

## Security Checklist
- Never commit `.env`, `.dev.vars`, or raw tokens.
- Keep `STUDIO_API_TOKEN`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, and `GITHUB_TOKEN` strictly in `wrangler secret`.
