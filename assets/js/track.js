/* تتبع الأزرار والإجراءات: كل ضغطة مهمة تُسجَّل في جدول activity_log (يقرؤه المستر أدمن فقط من «تتبع النشاط»).
   الهوية والوقت يُختمان من الخادم، وفشل التسجيل لا يعطّل عمل العضو أبداً. */
const ACTIONS = {
  login: ["دخول إلى الموقع", "عام"],
  invite_open: ["فتح نافذة الدعوة", "الدعوات"],
  invite_gmail: ["إرسال دعوة عبر Gmail", "الدعوات"],
  invite_mailto: ["إرسال دعوة عبر تطبيق البريد", "الدعوات"],
  invite_copy: ["نسخ رسالة الدعوة", "الدعوات"],
  invite_legacy: ["دعوة سابقة (قبل بدء التتبع)", "الدعوات"],
  decision_accepted: ["قرار قبول", "القرارات"],
  decision_rejected: ["قرار رفض", "القرارات"],
  decision_undo: ["إلغاء قرار", "القرارات"],
  pull_xlsx: ["سحب قيد المراجعة Excel", "السحب والتصدير"],
  pull_copy: ["نسخ قيد المراجعة", "السحب والتصدير"],
  export_excel: ["تصدير الطلبات Excel", "السحب والتصدير"],
  export_stats: ["تصدير الإحصائيات Excel", "السحب والتصدير"],
  export_pdf: ["تصدير PDF", "السحب والتصدير"],
  import_excel: ["استيراد Excel", "السحب والتصدير"],
  assign: ["توزيع / إزالة مسؤولين", "الإدارة"],
  transfer_committee: ["تحويل لجنة", "الإدارة"],
  transfer_gov: ["تحويل محافظة", "الإدارة"],
  self_register: ["تسجيل متقدم بنفسه", "الإدارة"],
  delete: ["حذف طلبات", "الإدارة"],
  form_open: ["فتح الاستمارة", "الإدارة"],
  form_close: ["إغلاق الاستمارة", "الإدارة"],
  self_cfg: ["تعديل إعدادات «سجل بنفسك»", "الإدارة"],
};

const trackQueue = [];
let trackTimer = null;

async function flushTrack() {
  clearTimeout(trackTimer);
  const batch = trackQueue.splice(0);
  if (!batch.length || typeof sb === "undefined" || !sb) return;
  try {
    const { error } = await sb.from("activity_log").insert(batch);
    if (error) console.warn("تعذر تسجيل النشاط:", error.message);
  } catch (e) {
    console.warn("تعذر تسجيل النشاط:", e);
  }
}
/* app = صف المتقدم (نسجّل اسمه ولجنته ومحافظته وقت الإجراء)، details = معلومات إضافية */
function track(action, { app = null, details = {}, committee = null, gov = null } = {}) {
  trackQueue.push({
    action,
    application_id: app?.id ?? null,
    applicant_name: app?.name_ar ?? null,
    committee: app?.committee ?? committee,
    target_gov: app?.target_gov ?? gov,
    details,
  });
  clearTimeout(trackTimer);
  trackTimer = setTimeout(flushTrack, 800);
}
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flushTrack());
addEventListener("pagehide", flushTrack);
