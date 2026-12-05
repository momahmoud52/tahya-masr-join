<<<<<<< HEAD
/* قيد المراجعة لأعضاء HR: بيانات التواصل فقط (الاسم والهاتف والبريد ومحافظة الانضمام واللجنة) للسحب كملف.
   القراءة عبر دالة في قاعدة البيانات تعيد هذه الأعمدة الخمسة وحدها، وتقصرها على محافظات العضو (التي وُزّع عليه فيها متقدمون).
=======
<<<<<<< HEAD
/* قيد المراجعة لأعضاء HR: بيانات التواصل فقط (الاسم والهاتف والبريد ومحافظة الانضمام) للسحب كملف.
   القراءة عبر دالة في قاعدة البيانات تعيد هذه الأعمدة الأربعة وحدها، وتقصرها على محافظات العضو (التي وُزّع عليه فيها متقدمون).
=======
<<<<<<< HEAD
/* قيد المراجعة لأعضاء HR: بيانات التواصل فقط (الاسم والهاتف والبريد ومحافظة الانضمام واللجنة) للسحب كملف.
   القراءة عبر دالة في قاعدة البيانات تعيد هذه الأعمدة الخمسة وحدها، وتقصرها على محافظات العضو (التي وُزّع عليه فيها متقدمون).
=======
/* قيد المراجعة لأعضاء HR: بيانات التواصل فقط (الاسم والهاتف والبريد ومحافظة الانضمام) للسحب كملف.
   القراءة عبر دالة في قاعدة البيانات تعيد هذه الأعمدة الأربعة وحدها، وتقصرها على محافظات العضو (التي وُزّع عليه فيها متقدمون).
>>>>>>> 02c311cd769c6d586fbaef4f9c6e1fab4e798317
>>>>>>> af508333594a2462017bb8ff43a83ed3adbcd560
>>>>>>> 58748d00791d92650e708262379449d301dc7f3e
   التصفية تتم في قاعدة البيانات لا في الواجهة، فلا يمكن تجاوزها من المتصفح. */
let pendingRows = [];
const PD_CAP = 300;

async function loadPending() {
  $("#pdList").innerHTML = '<div class="gr"><span>جاري التحميل...</span></div>';
  const all = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb.rpc("pending_contacts", { p_offset: off, p_limit: 1000 });
    if (error) {
      $("#pdList").innerHTML = "";
      return toast("تعذر تحميل قائمة قيد المراجعة: " + error.message);
    }
    all.push(...data);
    if (data.length < 1000) break;
  }
  pendingRows = all;
  const govs = GOVS.filter((g) => all.some((r) => r.target_gov === g)),
    cur = $("#pdGov").value;
  $("#pdGov").innerHTML = opts(govs, "كل المحافظات");
  $("#pdGov").value = govs.includes(cur) ? cur : "";
  renderPending();
}
const pendingView = () => {
  const q = $("#pdQ").value.trim(),
    g = $("#pdGov").value;
  return pendingRows.filter(
    (r) =>
      (!g || r.target_gov === g) &&
      (!q || r.name_ar.includes(q) || (r.phone || "").includes(q) || (r.email || "").toLowerCase().includes(q.toLowerCase())),
  );
};
function renderPending() {
  const v = pendingView();
  $("#pdCount").textContent = v.length;
  $("#pdList").innerHTML =
    '<div class="gr h"><span>الاسم</span><span>الهاتف</span><span>البريد الإلكتروني</span><span>محافظة الانضمام</span><span>اللجنة</span></div>' +
    (v
      .slice(0, PD_CAP)
      .map((r) => `<div class="gr"><span>${esc(r.name_ar)}</span><span class="ltr">${esc(r.phone)}</span><span class="ltr">${esc(r.email)}</span><span>${esc(r.target_gov)}</span><span>${esc(r.committee)}</span></div>`)
      .join("") || '<div class="gr"><span>لا توجد نتائج</span></div>');
  $("#pdMore").textContent = v.length > PD_CAP ? `يُعرض أول ${PD_CAP} من ${v.length}، والسحب يشمل كل النتائج المطابقة.` : "";
}
const pendingTable = () => pendingView().map((r) => ({ "الاسم": r.name_ar, "رقم الهاتف": r.phone || "", "البريد الإلكتروني": r.email || "", "محافظة الانضمام": r.target_gov || "", "اللجنة": r.committee || "" }));

$("#pdXlsx").onclick = async () => {
  if (!pendingRows.length) return toast("لا توجد بيانات للسحب");
  try {
    await loadLib("xlsx");
  } catch (e) {
    return alert(e.message);
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pendingTable()), "قيد المراجعة");
  XLSX.writeFile(wb, `pending-members-${new Date().toISOString().slice(0, 10)}.xlsx`);
};
$("#pdCopy").onclick = async () => {
  const t = pendingTable();
  if (!t.length) return toast("لا توجد بيانات للنسخ");
  const text = [Object.keys(t[0]).join("\t"), ...t.map((r) => Object.values(r).join("\t"))].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    toast(`تم نسخ ${t.length} متقدم، الصقهم في Excel أو أي ملف`);
  } catch {
    toast("تعذر النسخ، استخدم زر السحب Excel");
  }
};
$("#pdRefresh").onclick = loadPending;
$("#pdQ").addEventListener("input", renderPending);
$("#pdGov").addEventListener("change", renderPending);
document.querySelector(".tabs").addEventListener("click", (e) => {
  const t = e.target.dataset?.t;
  if (!t) return;
  $("#pendingView").hidden = t !== "pendingView";
  if (t === "pendingView") loadPending();
});
