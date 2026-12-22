/* تتبع النشاط (للمستر أدمن): من استخدم أي زر، كم مرة، متى، وإلى أي لجنة ومحافظة،
   مع المقبولين والمرفوضين وسبب كل قرار. الفترة الافتراضية من أول تسجيل (فتح الاستمارة) حتى اليوم. */
const SENDS = ["invite_gmail", "invite_mailto", "invite_copy", "invite_legacy"];
/* مفتاح العضو: معرّفه، وللدعوات القديمة (بلا معرّف) اسم من أرسلها */
const sKey = (e) => e.staff_id || "n:" + (e.staff_name || "");
const ACT = { from: "", to: "", staff: "", com: "", gov: "", dec: "", q: "", feedN: 200, decN: 100 };
let actRows = [],
  actReady = false;

const actDay = (d) => new Date(d).toLocaleDateString("en-CA");
const actDT = (iso) =>
  iso
    ? new Date(iso).toLocaleString("ar-EG-u-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "—";
const actFirstDate = () =>
  rows.length ? actDay(rows.reduce((m, r) => (r.created_at < m ? r.created_at : m), rows[0].created_at)) : actDay(Date.now() - 30 * 864e5);
const actName = (e) => e.staff_name || staffName(e.staff_id);
const actLabel = (a) => ACTIONS[a]?.[0] || a;
const MODE_LABEL = { add: "إضافة", replace: "استبدال", remove: "إزالة أعضاء", clear: "إزالة الكل" };
const chips = (m) =>
  [...m]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `<span class="chip">${esc(k)} <b>${n}</b></span>`)
    .join("") || "—";
const countBy = (list, fn) => {
  const m = new Map();
  list.forEach((x) => {
    const k = fn(x);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  });
  return m;
};

function actDetail(e) {
  const d = e.details || {};
  if (e.action === "decision_undo") return `كان: ${d.was || "—"}`;
  if (e.action.startsWith("decision_")) return `السبب: ${d.reason || "—"}${d.score != null ? ` | الدرجة ${d.score}` : ""}`;
  if (e.action.startsWith("invite_"))
    return (
      [d.sender && `التوقيع: ${d.sender}`, d.date && `الموعد: ${d.date}${d.time ? " " + d.time : ""}`, d.place && `المكان: ${d.place}`]
        .filter(Boolean)
        .join(" | ") || "—"
    );
  if (e.action.startsWith("transfer_")) return `من ${d.from} إلى ${d.to}${d.hr ? ` | المسؤول: ${d.hr}` : ""}`;
  if (e.action === "assign")
    return `${MODE_LABEL[d.mode] || d.mode}: ${d.count} متقدم${d.staff?.length ? ` | ${d.staff.join("، ")}` : ""}`;
  if (d.rows != null) return `${d.rows} صف${d.gov ? ` | ${d.gov}` : ""}`;
  if (d.count != null) return `${d.count} طلب`;
  if (e.action === "self_cfg") return `الوضع: ${d.mode}${d.govs?.length ? ` | ${d.govs.join("، ")}` : ""}`;
  return "—";
}

/* ---------- التحميل ---------- */
async function loadActivity() {
  $("#actStatus").textContent = "جاري التحميل...";
  const fromISO = new Date(ACT.from + "T00:00:00").toISOString(),
    toISO = new Date(ACT.to + "T23:59:59.999").toISOString(),
    all = [];
  for (let off = 0; off < 30000; off += 1000) {
    const { data, error } = await sb
      .from("activity_log")
      .select("*")
      .gte("at", fromISO)
      .lte("at", toISO)
      .order("at", { ascending: false })
      .range(off, off + 999);
    if (error) {
      toast("تعذر تحميل سجل النشاط: " + error.message + " (شغّل schema.sql)");
      break;
    }
    all.push(...data);
    if (data.length < 1000) break;
  }
  actRows = all;
  $("#actStatus").textContent = `${all.length} إجراء من ${ACT.from} إلى ${ACT.to}`;
  renderActivity();
}

/* ---------- البيانات بعد الفلاتر ---------- */
function actFiltered() {
  const q = ACT.q.trim(),
    fromT = new Date(ACT.from + "T00:00:00").getTime(),
    toT = new Date(ACT.to + "T23:59:59.999").getTime();
  const E = actRows.filter(
    (e) =>
      (!ACT.staff || e.staff_id === ACT.staff) &&
      (!ACT.com || e.committee === ACT.com) &&
      (!ACT.gov || e.target_gov === ACT.gov) &&
      (!q || (e.applicant_name || "").includes(q) || JSON.stringify(e.details || {}).includes(q)),
  );
  const D = rows
    .filter((r) => r.decision)
    .filter((r) => {
      const t = new Date(r.evaluated_at || r.created_at).getTime();
      return t >= fromT && t <= toT;
    })
    .filter(
      (r) =>
        (!ACT.staff || r.evaluated_by === ACT.staff) &&
        (!ACT.com || r.committee === ACT.com) &&
        (!ACT.gov || r.target_gov === ACT.gov) &&
        (!ACT.dec || r.decision === ACT.dec) &&
        (!q || r.name_ar.includes(q) || (r.decision_reason || "").includes(q)),
    )
    .sort((a, b) => ((b.evaluated_at || b.created_at) > (a.evaluated_at || a.created_at) ? 1 : -1));
  return { E, D };
}
const topReasons = (list) => {
  const m = new Map();
  list.forEach((r) => {
    const k = (r.decision_reason || "").trim().replace(/\s+/g, " ");
    if (k) m.set(k, (m.get(k) || 0) + 1);
  });
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
};

/* ---------- العرض ---------- */
function renderActivity() {
  const { E, D } = actFiltered(),
    sends = E.filter((e) => SENDS.includes(e.action)),
    acc = D.filter((r) => r.decision === "accepted"),
    rej = D.filter((r) => r.decision === "rejected");

  /* الدعوات حسب العضو */
  const byStaff = new Map();
  E.filter((e) => e.action.startsWith("invite_")).forEach((e) => byStaff.set(sKey(e), [...(byStaff.get(sKey(e)) || []), e]));
  const hrRows = [...byStaff]
    .map(([id, list]) => {
      const s = list.filter((e) => SENDS.includes(e.action)),
        times = list.map((e) => e.at).sort();
      return {
        name: actName(list[0]),
        open: list.filter((e) => e.action === "invite_open").length,
        gm: list.filter((e) => e.action === "invite_gmail").length,
        mt: list.filter((e) => e.action === "invite_mailto").length,
        cp: list.filter((e) => e.action === "invite_copy").length,
        total: s.length,
        people: new Set(s.map((e) => e.application_id).filter(Boolean)).size,
        first: times[0],
        last: times[times.length - 1],
        coms: countBy(s, (e) => e.committee),
        signers: countBy(s, (e) => e.details?.sender),
        legacy: list.filter((e) => e.action === "invite_legacy").length,
      };
    })
    .sort((a, b) => b.total - a.total || b.open - a.open);

  const groupSends = (key) =>
    [...new Set(sends.map((e) => e[key]).filter(Boolean))]
      .map((k) => {
        const l = sends.filter((e) => e[key] === k);
        return [k, l.length, new Set(l.map((e) => e.application_id).filter(Boolean)).size, countBy(l, actName)];
      })
      .sort((a, b) => b[1] - a[1]);

  /* التسجيل اليومي لاستخدام الدعوة (آخر 60 يوماً من الفترة) */
  const dayMap = countBy(sends, (e) => actDay(e.at)),
    endD = new Date(ACT.to + "T00:00:00"),
    nDays = Math.min(60, Math.round((endD - new Date(ACT.from + "T00:00:00")) / 864e5) + 1),
    days = Array.from({ length: Math.max(nDays, 1) }, (_, i) => {
      const d = new Date(endD);
      d.setDate(d.getDate() - (Math.max(nDays, 1) - 1) + i);
      return { k: actDay(d), n: 0 };
    });
  days.forEach((d) => (d.n = dayMap.get(d.k) || 0));
  const peak = Math.max(1, ...days.map((d) => d.n));

  /* استخدام كل الأزرار */
  const usage = Object.keys(ACTIONS)
    .map((a) => {
      const l = E.filter((e) => e.action === a);
      return [a, l.length, new Set(l.map(sKey)).size, l.map((e) => e.at).sort().pop(), countBy(l, actName)];
    })
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1]);

  /* القرارات: لكل مقيّم، وأسباب القبول والرفض */
  const evals = [...new Set(D.map((r) => r.evaluated_by || "?"))]
    .map((id) => {
      const l = D.filter((r) => (r.evaluated_by || "?") === id),
        a = l.filter((r) => r.decision === "accepted").length,
        t = l.map((r) => r.evaluated_at || r.created_at).sort();
      return { name: id === "?" ? "غير معروف" : staffName(id), a, r: l.length - a, rate: anRate(a, l.length), first: t[0], last: t[t.length - 1] };
    })
    .sort((x, y) => y.a + y.r - (x.a + x.r));

  const lastAct = E[0]?.at;
  $("#actOut").innerHTML = `<div class="kpis">${anKpi(E.length, "إجراءات مسجّلة")}${anKpi(sends.length, "استخدامات زر الدعوة")}${anKpi(new Set(sends.map((e) => e.application_id).filter(Boolean)).size, "متقدمون دُعوا")}${anKpi(new Set(E.map(sKey)).size, "أعضاء نشطون")}${anKpi(acc.length, "مقبولون")}${anKpi(rej.length, "مرفوضون")}${anKpi(lastAct ? actDT(lastAct).split("،")[0] : "—", "آخر نشاط")}</div>
${anCard("استخدام زر الدعوة حسب العضو", anGrid("1.5fr .7fr .7fr .7fr .6fr .8fr .8fr 1.2fr 1.2fr 2.2fr", ["العضو", "فتح النافذة", "Gmail", "البريد", "نسخ", "إجمالي الاستخدام", "متقدمون مختلفون", "أول استخدام", "آخر استخدام", "اللجان المُرسَل إليها"], hrRows.map((x) => [`<b>${esc(x.name)}</b>${x.legacy ? `<br><small class="muted">منها ${x.legacy} دعوة قبل بدء التتبع</small>` : ""}${x.signers.size ? `<br><small class="muted">بأسماء: ${esc([...x.signers].map(([k, n]) => `${k} (${n})`).join("، "))}</small>` : ""}`, x.open, x.gm, x.mt, x.cp, `<b>${x.total}</b>`, x.people, actDT(x.first), actDT(x.last), chips(x.coms)])) + '<p class="note">«الاستخدام» = إرسال عبر Gmail أو تطبيق البريد أو نسخ الرسالة. «فتح النافذة» مجرد ضغط على زر الظرف.</p>')}
<div class="two">${anCard("الدعوات حسب اللجنة", anGrid("1.6fr .7fr .7fr 2fr", ["اللجنة", "الاستخدام", "متقدمون", "الأعضاء"], groupSends("committee").map(([k, n, p, m]) => [`<b>${esc(k)}</b>`, n, p, chips(m)])))}${anCard("الدعوات حسب المحافظة", anGrid("1.4fr .7fr .7fr 2fr", ["المحافظة", "الاستخدام", "متقدمون", "الأعضاء"], groupSends("target_gov").map(([k, n, p, m]) => [`<b>${esc(k)}</b>`, n, p, chips(m)])))}</div>
${anCard("استخدام الدعوة يوماً بيوم", `<div class="vbars">${days.map((d) => `<div class="vb${d.n === peak && d.n ? " hi" : ""}" style="height:${d.n ? Math.max((d.n / peak) * 100, 4) : 1}%" title="${d.k}: ${d.n}"></div>`).join("")}</div><div class="vlabels"><span>${days[0].k}</span><span>${days[days.length - 1].k}</span></div><p class="note">أعلى يوم: <b>${peak > 0 && days.some((d) => d.n) ? days.find((d) => d.n === peak).k + " (" + peak + ")" : "—"}</b></p>`)}
${anCard("استخدام كل الأزرار والإجراءات", anGrid("1.8fr 1.1fr .6fr .7fr 1.3fr 2.4fr", ["الإجراء", "المجموعة", "العدد", "الأعضاء", "آخر استخدام", "أكثر الأعضاء استخداماً"], usage.map(([a, n, m, last, who]) => [`<b>${esc(actLabel(a))}</b>`, esc(ACTIONS[a]?.[1] || ""), n, m, actDT(last), chips(who)])))}
${anCard("المقبولون والمرفوضون حسب المقيّم", anGrid("1.5fr .7fr .7fr 1.3fr 1.2fr 1.2fr", ["المقيّم", "مقبول", "مرفوض", "نسبة القبول", "أول قرار", "آخر قرار"], evals.map((x) => [`<b>${esc(x.name)}</b>`, x.a, x.r, anRateCell(x.rate), actDT(x.first), actDT(x.last)])) + '<p class="note">المقيّم هو الحساب الذي حفظ القرار، فإن اشترك عدة أشخاص في حساب واحد يُحسبون معاً.</p>')}
<div class="two">${anCard("أكثر أسباب القبول", miniBars(topReasons(acc)))}${anCard("أكثر أسباب الرفض", miniBars(topReasons(rej)))}</div>
<div class="card no-pdf"><h2>قائمة القرارات (${D.length})</h2>${anGrid("1.2fr 1.1fr 1.4fr .7fr 2.8fr 1.3fr 1fr .6fr", ["التاريخ", "المقيّم", "المتقدم", "القرار", "السبب", "اللجنة", "المحافظة", "الدرجة"], D.slice(0, ACT.decN).map((r) => [actDT(r.evaluated_at || r.created_at), esc(r.evaluated_by ? staffName(r.evaluated_by) : "—"), `<b>${esc(r.name_ar)}</b>`, `<span class="tag t-${r.decision === "accepted" ? "a" : "r"}">${r.decision === "accepted" ? "مقبول" : "مرفوض"}</span>`, esc(r.decision_reason || "—"), esc(r.committee || ""), esc(r.target_gov || ""), scoreOf(r) ?? "—"]))}${D.length > ACT.decN ? `<div class="bar"><button class="btn-ghost sm" id="decMore" type="button">عرض المزيد (${D.length - ACT.decN} متبقٍ)</button></div>` : ""}</div>
<div class="card no-pdf"><h2>سجل النشاط التفصيلي (${E.length})</h2>${anGrid("1.2fr 1.2fr 1.5fr 1.3fr 1.2fr 1fr 2.4fr", ["التاريخ والوقت", "العضو", "الإجراء", "المتقدم", "اللجنة", "المحافظة", "التفاصيل"], E.slice(0, ACT.feedN).map((e) => [actDT(e.at), `<b>${esc(actName(e))}</b>`, esc(actLabel(e.action)), esc(e.applicant_name || "—"), esc(e.committee || "—"), esc(e.target_gov || "—"), esc(actDetail(e))]))}${E.length > ACT.feedN ? `<div class="bar"><button class="btn-ghost sm" id="feedMore" type="button">عرض المزيد (${E.length - ACT.feedN} متبقٍ)</button></div>` : ""}</div>`;
}

/* ---------- التصدير ---------- */
async function exportActivityXlsx() {
  try {
    await loadLib("xlsx");
  } catch (e) {
    return alert(e.message);
  }
  const { E, D } = actFiltered(),
    wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      D.map((r) => ({
        التاريخ: actDT(r.evaluated_at || r.created_at),
        المقيّم: r.evaluated_by ? staffName(r.evaluated_by) : "",
        المتقدم: r.name_ar,
        القرار: r.decision === "accepted" ? "مقبول" : "مرفوض",
        السبب: r.decision_reason || "",
        اللجنة: r.committee || "",
        المحافظة: r.target_gov || "",
        الدرجة: scoreOf(r) ?? "",
      })),
    ),
    "القرارات",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      E.map((e) => ({
        التاريخ: actDT(e.at),
        العضو: actName(e),
        الإجراء: actLabel(e.action),
        المتقدم: e.applicant_name || "",
        اللجنة: e.committee || "",
        المحافظة: e.target_gov || "",
        التفاصيل: actDetail(e),
      })),
    ),
    "سجل النشاط",
  );
  XLSX.writeFile(wb, `tahya-masr-activity-${actDay(Date.now())}.xlsx`);
  track("export_excel", { details: { rows: E.length + D.length, view: "activity" } });
}

/* ---------- التهيئة والأحداث ---------- */
function openActivity() {
  if (!actReady) {
    $("#actStaff").innerHTML = opts([], "كل الأعضاء") + staff.map((s) => `<option value="${s.id}">${esc(s.name)}${roleTag(s)}</option>`).join("");
    $("#actCom").innerHTML = opts(Object.keys(COMM), "كل اللجان");
    $("#actGov").innerHTML = opts(GOVS, "كل المحافظات");
    actReady = true;
  }
  ACT.from ||= localStorage.getItem("tm_act_from") || actFirstDate();
  ACT.to ||= actDay(Date.now());
  $("#actFrom").value = ACT.from;
  $("#actTo").value = ACT.to;
  loadActivity();
}
const rangeChanged = () => {
  ACT.from = $("#actFrom").value || ACT.from;
  ACT.to = $("#actTo").value || ACT.to;
  try {
    localStorage.setItem("tm_act_from", ACT.from);
  } catch {}
  loadActivity();
};
$("#actFrom").addEventListener("change", rangeChanged);
$("#actTo").addEventListener("change", rangeChanged);
$("#actFirst").onclick = () => {
  $("#actFrom").value = actFirstDate();
  $("#actTo").value = actDay(Date.now());
  rangeChanged();
};
[
  ["actStaff", "staff"],
  ["actCom", "com"],
  ["actGov", "gov"],
  ["actDec", "dec"],
].forEach(([id, k]) =>
  $("#" + id).addEventListener("change", (e) => {
    ACT[k] = e.target.value;
    ACT.feedN = 200;
    ACT.decN = 100;
    renderActivity();
  }),
);
$("#actQ").addEventListener(
  "input",
  debounce((e) => {
    ACT.q = e.target.value;
    renderActivity();
  }),
);
$("#actRefresh").onclick = () => {
  ACT.to = actDay(Date.now());
  $("#actTo").value = ACT.to;
  loadActivity();
};
$("#actXlsx").onclick = exportActivityXlsx;
$("#actPdf").onclick = () =>
  exportViewPdf({
    src: $("#actOut"),
    btn: $("#actPdf"),
    title: "تقرير تتبع النشاط",
    sub: `${ACT.from} إلى ${ACT.to}`,
    file: "tahya-masr-activity",
  });
$("#actOut").addEventListener("click", (e) => {
  if (e.target.id === "feedMore") (ACT.feedN += 200), renderActivity();
  if (e.target.id === "decMore") (ACT.decN += 100), renderActivity();
});
document.querySelector(".tabs").addEventListener("click", (e) => {
  const t = e.target.dataset?.t;
  if (!t) return;
  $("#activityView").hidden = t !== "activityView";
  if (t === "activityView") openActivity();
});
