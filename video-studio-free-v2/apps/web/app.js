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

  const state = {
    mode: "idea",
    currentResult: null,
    jobId: null,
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

  // Worker URL setup
  const workerUrlInput = $("workerUrlInput");
  workerUrlInput.value = window.STUDIO_CONFIG?.WORKER_BASE_URL || localStorage.getItem("studioflow_worker_url") || "";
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
    localStorage.setItem("studioflow_worker_url", getWorkerUrl());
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

  function buildDemoResult(payload) {
    const width = payload.aspect_ratio === "16:9" ? 1920 : 1080;
    const height = payload.aspect_ratio === "9:16" ? 1920 : 1080;
    const ctaLine = payload.brand_preset === "madar"
      ? "ابعتلنا لتفاصيل العرض المناسب ليك."
      : "تابعنا ولو عندك فكرة اكتبها في الكومنتات.";
    const demo = {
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
            madar_no_prices: payload.madar_no_prices,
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
    return demo;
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
    (res.data?.script_lines || []).forEach((l) => {
      const div = document.createElement("div");
      div.className = "beat-card";
      div.innerHTML = `<strong>[${l.start_sec}s → ${l.end_sec}s] ${l.speaker}</strong><div>${l.text}</div><div class="beat-meta"><span class="pill">ON SCREEN: ${l.on_screen}</span><span class="pill">SFX: ${l.sfx}</span><span class="pill">${l.interrupt}</span></div>`;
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
      $("renderStatus").textContent = "وضع Demo: اضبط رابط Cloudflare Worker لإرسال المهمة إلى GitHub Actions.";
      return;
    }
    const res = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scene_json: sceneJson, style: styleSelect.value }),
    });
    const data = await res.json();
    if (!res.ok) {
      $("renderStatus").className = "status-box warn";
      $("renderStatus").textContent = `فشل إرسال الريندر: ${data.error || res.status}`;
      return;
    }
    state.jobId = data.job_id;
    $("jobIdPill").textContent = data.job_id;
    $("renderStatus").className = "status-box ok";
    $("renderStatus").textContent = `تم إرسال الريندر إلى GitHub Actions (${data.job_id}).`;
  });

  $("statusBtn").addEventListener("click", async () => {
    const base = getWorkerUrl();
    if (!base) return;
    const res = await fetch(`${base}/api/status?job_id=${encodeURIComponent(state.jobId || "")}`);
    const data = await res.json();
    const latest = data.recent_runs?.[0];
    $("renderStatus").className = "status-box";
    $("renderStatus").textContent = latest
      ? `آخر Run: ${latest.status} / ${latest.conclusion || "running"} — ${latest.html_url}`
      : JSON.stringify(data);
  });
})();
