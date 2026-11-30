/* "سجل بنفسك": يسجّل عضو الفريق متقدماً بنفسه بعد إغلاق الاستمارة العامة.
   نعيد استخدام نفس الاستمارة (ننقلها إلى هذا التبويب) فيبقى التحقق والصورة والتكرار كما هي. */
let formWasHidden = false;
const inStaffMode = () => !!$("#selfSlot")?.contains($("#formView"));

/* يظهر التبويب لعضو HR عندما تكون الاستمارة مغلقة، وللأدمن دائماً */
function updateSelfTab() {
  if (!me) return;
  const show = me.role === "admin" || !formOpen;
  $("#selfTabBtn").hidden = !show;
  if (!show && !$("#selfView").hidden) {
    // أُعيد فتح الاستمارة أثناء وجود العضو في هذا التبويب: نعيده إلى الطلبات
    document.querySelector('.tabs button[data-t="listView"]').click();
    toast("أُعيد فتح الاستمارة العامة، عاد تبويب التسجيل اليدوي للإخفاء");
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
  const admin = me.role === "admin";
  $("#selfHelp").textContent = admin
    ? "يُسجَّل المتقدم بلا مسؤول، ويظهر اسمك في عمود «أضافه». الصورة اختيارية."
    : "سيظهر المتقدم تلقائياً ضمن قائمتك وبصفتك المسؤول عنه، ويرى الأدمن أنك من سجّله. الصورة اختيارية.";
  $("#selfBy").value = loadInvite().sender || me.name;
}
function leaveSelf() {
  if (inStaffMode()) {
    document.querySelector("main").prepend($("#formView"));
    $("#formView").hidden = formWasHidden;
    $("#sub").textContent = "إرسال طلب الانضمام";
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
