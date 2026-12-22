/**
 * Maps GitHub Actions workflow steps to clear Arabic labels and progress %.
 * Pure module — testable directly in Node.js.
 */

export const STEP_LABELS_AR = [
  { match: /checkout/i, label: "تجهيز المشروع" },
  { match: /setup node/i, label: "تجهيز البيئة" },
  { match: /ffmpeg|fonts|arabic/i, label: "تثبيت FFmpeg والخطوط العربية" },
  { match: /materialize|inputs/i, label: "تجهيز ملفات المشاهد والصوت" },
  { match: /validate|contract/i, label: "فحص ملف المشاهد" },
  { match: /render mp4|render|audio mix/i, label: "ريندر الفيديو والمكساج" },
  { match: /ffprobe|qa/i, label: "فحص الجودة" },
  { match: /r2/i, label: "رفع إلى التخزين السحابي" },
  { match: /upload.*artifact/i, label: "رفع الفيديو" },
  { match: /set up job/i, label: "تجهيز البيئة" },
  { match: /complete job|post /i, label: "إنهاء المهمة" },
];

export function translateStepNameAr(name = "") {
  for (const rule of STEP_LABELS_AR) {
    if (rule.match.test(name)) return rule.label;
  }
  return name || "جاري التنفيذ";
}

/**
 * Filter out internal GitHub Post/Complete boilerplate steps for cleaner UX.
 */
function isUserVisibleStep(step) {
  const n = String(step?.name || "");
  if (/^post /i.test(n) || /^complete job$/i.test(n) || /^set up job$/i.test(n)) {
    return false;
  }
  return true;
}

export function mapRunProgress(run, jobs = []) {
  const runStatus = run?.status || "queued";
  const conclusion = run?.conclusion || null;
  const rawSteps = jobs.flatMap((j) => Array.isArray(j.steps) ? j.steps : []);
  const visibleRaw = rawSteps.filter(isUserVisibleStep);
  const effectiveSteps = visibleRaw.length > 0 ? visibleRaw : rawSteps;

  const steps = effectiveSteps.map((s) => ({
    name: s.name || "step",
    label_ar: translateStepNameAr(s.name),
    status: s.status || "queued",
    conclusion: s.conclusion || null,
  }));

  const totalSteps = steps.length;
  const completedSteps = steps.filter((s) => s.status === "completed" && s.conclusion === "success").length;
  const runningStep = steps.find((s) => s.status === "in_progress");
  const failedStep = steps.find((s) => s.conclusion === "failure" || s.conclusion === "timed_out" || s.conclusion === "cancelled");

  let progressPercent = 0;
  if (runStatus === "completed" && conclusion === "success") {
    progressPercent = 100;
  } else if (totalSteps > 0) {
    // Give a small slice for an active in-progress step so the bar feels alive
    const partial = runningStep ? 0.5 : 0;
    progressPercent = Math.min(95, Math.round(((completedSteps + partial) / totalSteps) * 100));
  } else if (runStatus === "in_progress") {
    progressPercent = 10;
  } else {
    progressPercent = 5;
  }

  let currentStepAr = "في الانتظار";
  if (runStatus === "completed") {
    if (conclusion === "success") currentStepAr = "اكتمل الريندر بنجاح";
    else if (conclusion === "cancelled") currentStepAr = "تم إلغاء المهمة";
    else currentStepAr = failedStep ? `توقف عند: ${failedStep.label_ar}` : "فشل الريندر";
  } else if (runningStep) {
    currentStepAr = runningStep.label_ar;
  } else if (runStatus === "in_progress") {
    currentStepAr = "جاري تشغيل الريندر...";
  }

  const failedStepAr = failedStep ? failedStep.label_ar : null;
  let errorSummary = null;
  if (runStatus === "completed" && conclusion && conclusion !== "success") {
    if (conclusion === "cancelled") {
      errorSummary = "تم إلغاء مهمة الريندر قبل الاكتمال.";
    } else if (failedStep) {
      errorSummary = `حدث خطأ أثناء خطوة "${failedStep.label_ar}" (${failedStep.name}).`;
    } else {
      errorSummary = `انتهت المهمة بحالة: ${conclusion}.`;
    }
  }

  return {
    status: runStatus,
    conclusion,
    progress_percent: progressPercent,
    current_step_ar: currentStepAr,
    failed_step_ar: failedStepAr,
    error_summary: errorSummary,
    steps,
  };
}
