(() => {
  const STYLES = [
    { id: "dark-comedy", label: "كوميديا مصرية دارك-كوميك (Default)", bpm: 116 },
    { id: "8bit", label: "8-bit طبي / علمي", bpm: 128 },
    { id: "vox-map", label: "خرائط فوكس وثائقية", bpm: 98 },
    { id: "documentary", label: "ميني-دوكيومنتري 2D", bpm: 88 },
    { id: "data-race", label: "سباق بيانات / Bar Chart Race", bpm: 112 },
    { id: "kinetic-promo", label: "برومو حركي / إطلاق منتج", bpm: 124 },
    { id: "chat-story", label: "قصة شات / Fake Text", bpm: 100 },
    { id: "whiteboard", label: "سبورة بيضاء رسم حي", bpm: 96 },
    { id: "apple-launch", label: "إطلاق ستايل Apple / موكاب 3D", bpm: 108 },
    { id: "manim-math", label: "Manim رياضيات وعلوم", bpm: 90 },
    { id: "audiogram", label: "أوديوغرام بودكاست", bpm: 92 },
    { id: "swiss-editorial", label: "تحريري سويسري / أبحاث", bpm: 94 },
    { id: "stickman", label: "إكسبلينر Stickman", bpm: 110 },
    { id: "shotcraft", label: "فيديو منتجات Shotcraft", bpm: 122 },
    { id: "custom", label: "ستايل مخصص (اكتبه بنفسك)", bpm: 110 },
  ];

  const LS_WORKER = "studioflow_worker_url";
  const LS_JOB_ID = "studioflow_active_job_id";
  const LS_JOB_START = "studioflow_active_job_started_at";
  const POLL_INTERVAL_MS = 5000;

  const state = {
    mode: "idea",
    currentResult: null,
    jobId: null,
    jobStartedAt: null,
    pollTimer: null,
    elapsedTimer: null,
    artifactLoadedForJob: null,
    videoBlobUrl: null,
    downloadBlob: null,
    downloadFilename: "studioflow-video.mp4",
  };

  const $ = (id) => document.getElementById(id);

  // Populate style picker
  const styleSelect = $("styleSelect");
  STYLES.forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = s.label;
    styleSelect.appendChild(opt);
  });
  styleSelect.value = window.STUDIO_CONFIG?.DEFAULT_STYLE || "dark-comedy";

  // Worker URL setup (persisted in localStorage)
  const workerUrlInput = $("workerUrlInput");
  workerUrlInput.value = window.STUDIO_CONFIG?.WORKER_BASE_URL || localStorage.getItem(LS_WORKER) || "";
  function getWorkerUrl() {
    return (workerUrlInput.value || "").trim().replace(/\/$/, "");
  }
  function updateBadge() {
    const badge = $("connBadge");
    if (getWorkerUrl()) {
      badge.className = "badge live";
      badge.textContent = "متصل بـ Cloudflare Worker";
    } else {
      badge.className = "badge demo";
      badge.textContent = "وضع المعاينة المحلي (Demo Preview — بدون Backend)";
    }
  }
  workerUrlInput.addEventListener("input", () => {
    localStorage.setItem(LS_WORKER, getWorkerUrl());
    updateBadge();
  });
  updateBadge();

  // Mode toggle
  $("modeIdeaBtn").addEventListener("click", () => {
    state.mode = "idea";
    $("modeIdeaBtn").classList.add("active");
    $("modeScriptBtn").classList.remove("active");
    $("inputLabel").textContent = "اكتب فكرة الفيديو (أو المشكلة / الموضوع)";
  });
  $("modeScriptBtn").addEventListener("click", () => {
    state.mode = "script";
    $("modeScriptBtn").classList.add("active");
    $("modeIdeaBtn").classList.remove("active");
    $("inputLabel").textContent = "الصق السكريبت الجاهز (هيتم تقسيمه لمشاهد بدون تغيير كلامك)";
  });

  // Custom style & brand preset toggles
  styleSelect.addEventListener("change", () => {
    const picked = STYLES.find((s) => s.id === styleSelect.value);
    if (picked) $("bpmInput").value = picked.bpm;
    $("customStyleWrap").classList.toggle("hidden", styleSelect.value !== "custom");
  });
  $("brandPresetSelect").addEventListener("change", () => {
    $("customBrandWrap").classList.toggle("hidden", $("brandPresetSelect").value !== "custom");
  });

  // Tabs
  document.querySelectorAll(".tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      $("tabScript").classList.toggle("hidden", tab !== "script");
      $("tabJson").classList.toggle("hidden", tab !== "json");
      $("tabPackaging").classList.toggle("hidden", tab !== "packaging");
    });
  });

  function formatElapsed(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function startElapsedTimer() {
    stopElapsedTimer();
    const tick = () => {
      if (!state.jobStartedAt) return;
      $("trackerTimer").textContent = formatElapsed(Date.now() - state.jobStartedAt);
    };
    tick();
    state.elapsedTimer = setInterval(tick, 1000);
  }

  function stopElapsedTimer() {
    if (state.elapsedTimer) {
      clearInterval(state.elapsedTimer);
      state.elapsedTimer = null;
    }
  }

  function stopPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    stopElapsedTimer();
  }

  function clearActiveJobStorage() {
    localStorage.removeItem(LS_JOB_ID);
    localStorage.removeItem(LS_JOB_START);
  }

  function resetVideoPlayer() {
    if (state.videoBlobUrl) {
      URL.revokeObjectURL(state.videoBlobUrl);
      state.videoBlobUrl = null;
    }
    state.downloadBlob = null;
    $("videoPreviewPlayer").removeAttribute("src");
    $("videoPreviewWrap").classList.add("hidden");
  }

  function renderTracker(data) {
    $("renderTracker").classList.remove("hidden");
    const pct = Math.max(0, Math.min(100, Number(data.progress_percent) || 0));
    $("trackerProgressFill").style.width = `${pct}%`;
    $("trackerPercent").textContent = `${pct}%`;
    $("trackerStepTitle").textContent = data.current_step_ar || "في الانتظار";

    const listEl = $("trackerStepsList");
    listEl.innerHTML = "";
    (data.steps || []).forEach((s) => {
      const li = document.createElement("li");
      let cls = "step-item";
      if (s.status === "completed" && s.conclusion === "success") cls += " done";
      else if (s.status === "in_progress") cls += " running";
      else if (s.conclusion && s.conclusion !== "success" && s.conclusion !== "skipped") cls += " failed";
      li.className = cls;
      li.innerHTML = `<span class="step-dot"></span><span>${s.label_ar || s.name}</span>`;
      listEl.appendChild(li);
    });

    if (data.html_url) {
      $("runDetailsLink").href = data.html_url;
      $("detailsFallback").classList.remove("hidden");
    }

    const errCard = $("renderErrorCard");
    if (data.error_summary) {
      errCard.textContent = data.error_summary;
      errCard.classList.remove("hidden");
    } else {
      errCard.classList.add("hidden");
    }
  }

  async function fetchAndExtractVideo(downloadUrl, jobId) {
    if (state.artifactLoadedForJob === jobId) return;
    state.artifactLoadedForJob = jobId;

    $("renderStatus").className = "status-box";
    $("renderStatus").textContent = "اكتمل الريندر! جاري تجهيز الفيديو للمعاينة المباشرة جوه التطبيق...";

    try {
      const res = await fetch(downloadUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();

      let extracted = null;
      if (window.StudioZip && typeof window.StudioZip.extractEntryByExt === "function") {
        try {
          extracted = await window.StudioZip.extractEntryByExt(buf, ".mp4");
        } catch (zipErr) {
          extracted = null;
        }
      }

      if (extracted && extracted.data) {
        const mp4Blob = new Blob([extracted.data], { type: "video/mp4" });
        resetVideoPlayer();
        state.downloadBlob = mp4Blob;
        state.downloadFilename = `studioflow-${jobId || "video"}.mp4`;
        state.videoBlobUrl = URL.createObjectURL(mp4Blob);
        $("videoPreviewPlayer").src = state.videoBlobUrl;
        $("downloadMp4Btn").textContent = "تحميل الفيديو (MP4)";
        $("videoPreviewWrap").classList.remove("hidden");
        $("renderStatus").className = "status-box ok";
        $("renderStatus").textContent = "الفيديو جاهز للمعاينة والتحميل مباشرة جوه التطبيق!";
      } else {
        // Fallback: save the ZIP directly
        const zipBlob = new Blob([buf], { type: "application/zip" });
        resetVideoPlayer();
        state.downloadBlob = zipBlob;
        state.downloadFilename = `studioflow-${jobId || "video"}.zip`;
        $("downloadMp4Btn").textContent = "تحميل ملف الفيديو (ZIP)";
        $("videoPreviewWrap").classList.remove("hidden");
        $("renderStatus").className = "status-box ok";
        $("renderStatus").textContent = "الفيديو جاهز! اضغط الزر بالأسفل لتحميله (ملف ZIP).";
      }
    } catch (err) {
      state.artifactLoadedForJob = null;
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `تم الريندر لكن تعذر سحب الفيديو تلقائياً: ${err.message}. جرب الضغط على تحديث الحالة.`;
    }
  }

  async function pollStatusOnce() {
    const base = getWorkerUrl();
    if (!base || !state.jobId) return;
    try {
      const res = await fetch(`${base}/api/status?job_id=${encodeURIComponent(state.jobId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      renderTracker(data);

      if (data.status === "completed") {
        stopPolling();
        clearActiveJobStorage();
        if (data.conclusion === "success") {
          $("renderStatus").className = "status-box ok";
          $("renderStatus").textContent = "اكتمل الريندر بنجاح!";
          if (data.download_url) {
            await fetchAndExtractVideo(data.download_url, state.jobId);
          } else if (data.r2_output_url) {
            resetVideoPlayer();
            $("videoPreviewPlayer").src = data.r2_output_url;
            $("videoPreviewWrap").classList.remove("hidden");
          }
        } else {
          $("renderStatus").className = "status-box warn";
          $("renderStatus").textContent = data.error_summary || `انتهت المهمة بحالة: ${data.conclusion}`;
        }
      } else {
        $("renderStatus").className = "status-box";
        $("renderStatus").textContent = `جاري التنفيذ: ${data.current_step_ar || "في الانتظار"} (${data.progress_percent || 0}%)`;
      }
    } catch (err) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `تعذر تحديث الحالة حالياً: ${err.message}`;
    }
  }

  function startPolling(jobId, startedAtMs) {
    stopPolling();
    state.jobId = jobId;
    state.jobStartedAt = startedAtMs || Date.now();
    localStorage.setItem(LS_JOB_ID, state.jobId);
    localStorage.setItem(LS_JOB_START, String(state.jobStartedAt));
    $("jobIdPill").textContent = state.jobId;
    startElapsedTimer();
    pollStatusOnce();
    state.pollTimer = setInterval(pollStatusOnce, POLL_INTERVAL_MS);
  }

  function buildDemoResult(payload) {
    const width = payload.aspect_ratio === "16:9" ? 1920 : 1080;
    const height = payload.aspect_ratio === "9:16" ? 1920 : 1080;
    const ctaLine = payload.brand_preset === "madar"
      ? "ابعتلنا لتفاصيل العرض المناسب ليك."
      : "تابعنا ولو عندك فكرة اكتبها في الكومنتات.";
    return {
      skills_used: [
        payload.platform === "youtube" ? "yt-script" : "ig-reel",
        payload.platform === "youtube" ? "yt-package" : "ig-caption",
        payload.style === "8bit" ? "8-bit-orbit-video-template" : "short-form-video",
        "caption-animation",
      ],
      data: {
        title: "معاينة تجريبية: " + (payload.input.slice(0, 38) || "فيديو سريع"),
        hook_options: [
          { formula: "POV / Relatable", text: "لما العميل يقولك تعديلة صغيرة بس.. وبعدها يغير الفكرة كلها!", visual: "[ON SCREEN] Zoom سريع على شاشة تصميم بتنفجر" },
          { formula: "Myth-busting", text: "أكبر غلطة بتضيع الريتش في أول 3 ثواني!", visual: "[ON SCREEN] عداد وقت بيوقف عند 00:03 باللون #B4FF39" },
          { formula: "Direct Question", text: "ليه الفيديو ده بيشد الناس وإنت لسه مش لاقي الفكرة؟", visual: "[ON SCREEN] Split-screen بين لقطة مملة ولقطة حركية" },
        ],
        script_lines: [
          { id: 1, start_sec: 0, end_sec: 3, speaker: "host", text: "لما العميل يقولك تعديلة صغيرة بس.. وتلاقي الدنيا اتقلبت!", on_screen: "شخصية كرتون مصدومة مع فلاش أصفر", sfx: "vine_boom", interrupt: "shake" },
          { id: 2, start_sec: 3, end_sec: 7, speaker: "host", text: payload.input.slice(0, 75) || "غيّر اللون والخط واللوجو قبل الفجر!", on_screen: "Mock UI نوافذ بتتغير بسرعة", sfx: "whoosh", interrupt: "cutaway" },
          { id: 3, start_sec: 7, end_sec: 12, speaker: "host", text: ctaLine, on_screen: "كارت ختامي واضح جوه Safe Zone", sfx: "sparkle", interrupt: "zoom_in" },
        ],
        platform_packaging: {
          title_suggestion: "التعديلة الصغيرة اللي قلبت المشروع",
          thumbnail_concept: "وجه مصمم مصدوم + كلمة واحدة: تاني؟",
          caption: "كل مصمم وصانع محتوى عدّى باللحظة دي! " + ctaLine,
          hashtags: ["#صناعة_محتوى", "#مصر", "#ريلز"],
          chapters: [{ time: "00:00", label: "الـ Hook" }, { time: "00:03", label: "التصعيد" }, { time: "00:07", label: "الخلاصة والـ CTA" }],
        },
        scene_json: {
          meta: {
            title: "Demo Preview",
            platform: payload.platform,
            style: payload.style,
            custom_style: payload.custom_style || "",
            aspect_ratio: payload.aspect_ratio,
            width,
            height,
            fps: payload.fps,
            duration_sec: Math.min(payload.duration_sec, 12),
            dialect: payload.dialect,
            archetype: payload.archetype,
            captions: payload.captions,
            brand_preset: payload.brand_preset,
            no_prices_rule: payload.madar_no_prices,
          },
          audio: { music_mood: payload.music_mood, bpm: payload.bpm, sfx_enabled: true },
          scenes: [
            { id: "s1", start_sec: 0, end_sec: 3, speaker: "host", narration: "لما العميل يقولك تعديلة صغيرة بس.. وتلاقي الدنيا اتقلبت!", on_screen: "Zoom + flash", headline: "تعديلة صغيرة!", visual_type: payload.style, sfx: "vine_boom", interrupt: "shake", expression: "shocked" },
            { id: "s2", start_sec: 3, end_sec: 7, speaker: "host", narration: payload.input.slice(0, 75) || "غيّر اللون والخط واللوجو!", on_screen: "Mock UI evolving", headline: "فكرة جديدة!", visual_type: payload.style, sfx: "whoosh", interrupt: "cutaway", expression: "sweating" },
            { id: "s3", start_sec: 7, end_sec: 12, speaker: "host", narration: ctaLine, on_screen: "CTA card", headline: "ابعتلنا دلوقتي", visual_type: payload.style, sfx: "sparkle", interrupt: "zoom_in", expression: "confident" },
          ],
        },
      },
    };
  }

  function renderInspector(res) {
    state.currentResult = res;
    $("skillCountPill").textContent = `Active Skills: ${(res.skills_used || []).join(", ") || "—"}`;

    const hooksEl = $("hooksContainer");
    hooksEl.innerHTML = "";
    (res.data?.hook_options || []).forEach((h, idx) => {
      const div = document.createElement("div");
      div.className = "hook-card";
      div.innerHTML = `<strong>Hook ${idx + 1} · ${h.formula}</strong><div>${h.text}</div><div class="beat-meta"><span class="pill">${h.visual}</span></div>`;
      hooksEl.appendChild(div);
    });

    const beatsEl = $("beatsContainer");
    beatsEl.innerHTML = "";
    let cursorSec = 0;
    (res.data?.script_lines || []).forEach((l) => {
      const sRaw = Number(l.start_sec ?? l.start);
      const start = Number.isFinite(sRaw) && sRaw >= 0 ? sRaw : cursorSec;
      const eRaw = Number(l.end_sec ?? l.end);
      const end = Number.isFinite(eRaw) && eRaw > start ? eRaw : start + 4;
      cursorSec = end;
      const div = document.createElement("div");
      div.className = "beat-card";
      div.innerHTML = `<strong>[${start}s → ${end}s] ${l.speaker || "host"}</strong><div>${l.text || l.narration || ""}</div><div class="beat-meta"><span class="pill">ON SCREEN: ${l.on_screen || "—"}</span><span class="pill">SFX: ${l.sfx || "none"}</span><span class="pill">${l.interrupt || "none"}</span></div>`;
      beatsEl.appendChild(div);
    });

    $("sceneJsonEditor").value = JSON.stringify(res.data?.scene_json || {}, null, 2);

    const pkg = res.data?.platform_packaging || {};
    $("packagingContainer").innerHTML = `
      <div><strong>العنوان:</strong> ${pkg.title_suggestion || "—"}</div>
      <div><strong>الثامبنيل:</strong> ${pkg.thumbnail_concept || "—"}</div>
      <div><strong>الكابشن:</strong> ${pkg.caption || "—"}</div>
      <div><strong>هاشتاجات:</strong> ${(pkg.hashtags || []).join(" ")}</div>
    `;
  }

  function collectPayload() {
    return {
      mode: state.mode,
      input: $("ideaInput").value.trim(),
      platform: $("platformSelect").value,
      style: styleSelect.value,
      custom_style: $("customStyleInput").value.trim(),
      aspect_ratio: $("aspectSelect").value,
      duration_sec: Number($("durationInput").value) || 45,
      fps: Number($("fpsSelect").value) || 30,
      dialect: $("dialectSelect").value,
      archetype: $("archetypeSelect").value,
      music_mood: $("moodInput").value.trim() || "upbeat_funky",
      bpm: Number($("bpmInput").value) || 116,
      captions: $("captionsSelect").value,
      brand_preset: $("brandPresetSelect").value,
      custom_brand: $("customBrandInput").value.trim(),
      // Optional Brand Preset rule — strictly OFF by default
      madar_no_prices: $("brandPresetSelect").value === "madar",
    };
  }

  $("generateBtn").addEventListener("click", async () => {
    const payload = collectPayload();
    if (!payload.input) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "اكتب فكرة الفيديو أو الصق السكريبت الأول.";
      return;
    }
    const base = getWorkerUrl();
    if (!base) {
      const demo = buildDemoResult(payload);
      renderInspector(demo);
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "تم توليد معاينة Demo محلية لأن رابط Cloudflare Worker غير مضبوط بعد.";
      return;
    }
    try {
      $("generateBtn").disabled = true;
      $("renderStatus").className = "status-box";
      $("renderStatus").textContent = "جاري الاتصال بـ Smart LLM Router...";
      const res = await fetch(`${base}/api/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      renderInspector(data);
      $("renderStatus").className = "status-box ok";
      $("renderStatus").textContent = `تم التوليد بنجاح عبر ${data.provider} (${data.model}).`;
    } catch (err) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `خطأ في الاتصال: ${err.message}`;
    } finally {
      $("generateBtn").disabled = false;
    }
  });

  $("applyJsonBtn").addEventListener("click", () => {
    try {
      const parsed = JSON.parse($("sceneJsonEditor").value);
      if (!state.currentResult) state.currentResult = { data: {}, skills_used: [] };
      state.currentResult.data.scene_json = parsed;
      $("renderStatus").className = "status-box ok";
      $("renderStatus").textContent = "تم تحديث Scene JSON بنجاح وجاهز للريندر.";
    } catch (err) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `صيغة JSON غير صحيحة: ${err.message}`;
    }
  });

  $("downloadJsonBtn").addEventListener("click", () => {
    const blob = new Blob([$("sceneJsonEditor").value || "{}"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "scene.json";
    a.click();
  });

  $("downloadMp4Btn").addEventListener("click", () => {
    if (!state.downloadBlob) return;
    const url = state.videoBlobUrl || URL.createObjectURL(state.downloadBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = state.downloadFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  $("voiceBtn").addEventListener("click", async () => {
    const base = getWorkerUrl();
    if (!base) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "لتوليد الصوت الحقيقي من Arabic Voice Studio، اربط رابط Worker بعد إضافة STUDIO_API_TOKEN كـ secret.";
      return;
    }
    const text = (state.currentResult?.data?.script_lines || []).map((l) => l.text).join(" ") || $("ideaInput").value.trim();
    if (!text) return;
    const res = await fetch(`${base}/api/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "tts",
        payload: {
          text: text.slice(0, 4500),
          dialect: $("dialectSelect").value,
          character: `${$("dialectSelect").value}_${$("archetypeSelect").value}`,
          format: "wav",
          sfx: false,
        },
      }),
    });
    if (!res.ok) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `تعذر توليد الصوت (HTTP ${res.status}).`;
      return;
    }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "voice-dry.wav";
    a.click();
    $("renderStatus").className = "status-box ok";
    $("renderStatus").textContent = "تم تحميل voice-dry.wav بنجاح (صوت جاف جاهز للميكس).";
  });

  $("renderBtn").addEventListener("click", async () => {
    let sceneJson;
    try {
      sceneJson = JSON.parse($("sceneJsonEditor").value);
    } catch {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "ولّد أو الصق Scene JSON صالح الأول قبل الريندر.";
      return;
    }
    const base = getWorkerUrl();
    if (!base) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "وضع Demo: اضبط رابط Cloudflare Worker لإرسال المهمة ومتابعة الريندر.";
      return;
    }

    resetVideoPlayer();
    state.artifactLoadedForJob = null;
    $("renderErrorCard").classList.add("hidden");
    $("renderBtn").disabled = true;
    $("renderStatus").className = "status-box";
    $("renderStatus").textContent = "جاري إرسال مهمة الريندر...";

    try {
      const res = await fetch(`${base}/api/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene_json: sceneJson, style: styleSelect.value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      renderTracker({
        status: "queued",
        progress_percent: data.progress_percent || 5,
        current_step_ar: data.current_step_ar || "في الانتظار",
        steps: [],
        html_url: data.actions_url,
      });
      $("renderStatus").className = "status-box ok";
      $("renderStatus").textContent = "تم إرسال الريندر! جاري متابعة الخطوات تلقائياً كل 5 ثواني...";
      startPolling(data.job_id, Date.now());
    } catch (err) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `فشل إرسال الريندر: ${err.message}`;
    } finally {
      $("renderBtn").disabled = false;
    }
  });

  $("statusBtn").addEventListener("click", () => {
    const savedId = state.jobId || localStorage.getItem(LS_JOB_ID);
    if (!savedId) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = "لا توجد مهمة ريندر نشطة حالياً.";
      return;
    }
    state.jobId = savedId;
    pollStatusOnce();
  });

  // Auto-resume active job on reopen
  const savedJobId = localStorage.getItem(LS_JOB_ID);
  const savedJobStart = Number(localStorage.getItem(LS_JOB_START)) || Date.now();
  if (savedJobId && getWorkerUrl()) {
    startPolling(savedJobId, savedJobStart);
  }
})();
