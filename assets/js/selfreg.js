/* "سجل بنفسك": يسجّل عضو الفريق متقدماً بنفسه بعد إغلاق الاستمارة العامة.
   نعيد استخدام نفس الاستمارة (ننقلها إلى هذا التبويب) فيبقى التحقق والصورة والتكرار كما هي. */
let formWasHidden = false;
const inStaffMode = () => !!$("#selfSlot")?.contains($("#formView"));

/* المحافظات المسموحة لعضو HR (الأدمن يسجّل في أي محافظة، والقائمة الفارغة تعني كل المحافظات) */
const selfAllowedGovs = () =>
  isOwner() || !selfState.govs?.length ? GOVS : GOVS.filter((g) => selfState.govs.includes(g));
function applyGovLimit() {
  const sel = $("#target_gov"),
    cur = sel.value,
    list = inStaffMode() ? selfAllowedGovs() : GOVS;
  sel.innerHTML = opts(list, "اختر المحافظة");
  sel.value = list.includes(cur) ? cur : list.length === 1 ? list[0] : "";
}
function renderSelfHelp() {
  const admin = isOwner(),
    limited = !admin && selfState.govs?.length;
  $("#selfHelp").textContent =
    (admin
      ? "يُسجَّل المتقدم بلا مسؤول، ويظهر اسمك في عمود «أضافه». الصورة اختيارية."
      : "سيظهر المتقدم تلقائياً ضمن قائمتك وبصفتك المسؤول عنه، ويرى الأدمن أنك من سجّله. الصورة اختيارية.") +
    (limited ? ` المحافظات المتاحة لك: ${selfAllowedGovs().join("، ")}.` : "");
}

/* يظهر التبويب لعضو HR عندما تكون الاستمارة مغلقة، وللأدمن دائماً */
function updateSelfTab() {
  if (!me) return;
  const show = isOwner() || (me.role === "hr" && selfState.show); // الأدمن العادي لا يرى هذا التبويب
  $("#selfTabBtn").hidden = !show;
  if (!show && !$("#selfView").hidden) {
    // أوقف الأدمن التبويب أثناء وجود العضو فيه: نعيده إلى الطلبات
    document.querySelector('.tabs button[data-t="listView"]').click();
    toast("أوقف الأدمن تبويب التسجيل اليدوي، عدتَ إلى قائمة الطلبات");
  } else if (!$("#selfView").hidden) {
    applyGovLimit(); // تغيّرت المحافظات المسموحة أثناء وجوده في التبويب
    renderSelfHelp();
  }
}

function enterSelf() {
  const fv = $("#formView");
  if (!inStaffMode()) {
    formWasHidden = fv.hidden;
    $("#selfSlot").append(fv);
  }
  fv.hidden = false;
  $("#selfView").hidden = false;
  $("#sub").textContent = "تسجيل المتقدم";
  applyGovLimit();
  renderSelfHelp();
  $("#selfBy").value = loadInvite().sender || me.name;
}
function leaveSelf() {
  if (inStaffMode()) {
    document.querySelector("main").prepend($("#formView"));
    $("#formView").hidden = formWasHidden;
    $("#sub").textContent = "إرسال طلب الانضمام";
    applyGovLimit(); // نعيد كل المحافظات للاستمارة العامة
  }
  $("#selfView").hidden = true;
}
document.querySelector(".tabs").addEventListener("click", (e) => {
  const t = e.target.dataset?.t;
  if (!t) return;
  t === "selfView" ? enterSelf() : leaveSelf();
});

/* تفريغ الاستمارة بعد كل تسجيل ناجح ليكتب العضو المتقدم التالي مباشرة */
function resetSelfForm() {
  $("#f").reset();
  document.querySelectorAll(".bad").forEach((x) => x.classList.remove("bad"));
  document.querySelectorAll("#f .err").forEach((x) => (x.textContent = ""));
  $("#age").value = "";
  $("#cinfo").innerHTML = "";
  $("#education").dispatchEvent(new Event("change"));
  renderCommittees();
  $("#selfView").scrollIntoView({ block: "start" });
}

/* ---------- إعدادات «سجل بنفسك» (للأدمن): متى يظهر، وفي أي محافظات ---------- */
const SC_HELP = {
  auto: "يظهر لأعضاء HR تلقائياً عندما تغلق الاستمارة العامة، ويختفي عند فتحها.",
  on: "يظهر دائماً لأعضاء HR، سواء كانت الاستمارة العامة مفتوحة أو مغلقة.",
  off: "لا يظهر لأي عضو HR، ويبقى متاحاً لك أنت.",
};
const scMode = () => document.querySelector("input[name=scMode]:checked").value;
const updateScHelp = () => {
  $("#scHelp").textContent = SC_HELP[scMode()];
  $("#scGovWrap").hidden = scMode() === "off";
};
function openSelfCfg() {
  document.querySelector(`input[name=scMode][value=${selfState.mode || "auto"}]`).checked = true;
  $("#scGovs").innerHTML = GOVS.map(
    (g) =>
      `<label class="mi"><input type="checkbox" value="${esc(g)}" ${selfState.govs?.includes(g) ? "checked" : ""} /><span>${esc(g)}</span></label>`,
  ).join("");
  updateScHelp();
  openLayer("selfcfg");
}
$("#selfCfgBtn").onclick = openSelfCfg;
$("#scClose").onclick = () => closeLayer("selfcfg");
document.querySelectorAll("input[name=scMode]").forEach((r) => r.addEventListener("change", updateScHelp));
$("#scAll").onclick = () => document.querySelectorAll("#scGovs input").forEach((i) => (i.checked = true));
$("#scNone").onclick = () => document.querySelectorAll("#scGovs input").forEach((i) => (i.checked = false));
$("#scSave").onclick = async () => {
  const govs = [...document.querySelectorAll("#scGovs input:checked")].map((i) => i.value),
    btn = $("#scSave");
  btn.disabled = true;
  const { error } = await sb.from("settings").upsert({ key: "self_register", value: { mode: scMode(), govs } });
  btn.disabled = false;
  if (error) return alert("تعذر الحفظ: " + error.message);
  await loadFormStatus();
  closeLayer("selfcfg");
  track("self_cfg", { details: { mode: scMode(), govs } });
  toast("تم حفظ إعدادات «سجل بنفسك»");
};
document.addEventListener("keydown", (e) => e.key === "Escape" && $("#selfCfgModal").style.display === "flex" && closeLayer("selfcfg"));
