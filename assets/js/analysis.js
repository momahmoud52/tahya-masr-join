/* تحليل ما بعد المقابلات (للمستر أدمن): قراءة تحليلية للقبول والرفض وقيد المراجعة.
   كل المقارنات تحمل عدد الحالات خلفها، وتُستبعد من الترتيب المجموعات الأصغر من MIN_N قراراً. */
const MIN_N = 5;
const AN = { com: "", gov: "" };

/* ---------- أدوات إحصائية ---------- */
const anNum = (x) => (x == null || Number.isNaN(x) ? "—" : String(Math.round(x * 10) / 10));
const anP = (x) => (x == null ? "—" : anNum(x) + "%");
const anRate = (a, b) => (b ? (a / b) * 100 : null);
const anMean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
/* فاصل ثقة ويلسون 95% لنسبة القبول: يبيّن أن نسبة 100% من 3 حالات ليست كنسبة 100% من 300 */
const anCI = (k, n) => {
  if (!n) return "—";
  const z = 1.96,
    p = k / n,
    d = 1 + (z * z) / n,
    c = p + (z * z) / (2 * n),
    m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return `${Math.round(((c - m) / d) * 100)}–${Math.round(((c + m) / d) * 100)}%`;
};
const anErf = (x) => {
  const s = Math.sign(x),
    t = 1 / (1 + 0.3275911 * Math.abs(x)),
    y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
};
/* اختبار الفرق بين نسبتين (z) */
const anZTest = (k1, n1, k2, n2) => {
  if (!n1 || !n2) return null;
  const p = (k1 + k2) / (n1 + n2),
    se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (!se) return { z: 0, p: 1 };
  const z = (k1 / n1 - k2 / n2) / se;
  return { z, p: 2 * (1 - 0.5 * (1 + anErf(Math.abs(z) / Math.SQRT2))) };
};
const anAgg = (list) => {
  const acc = list.filter((r) => r.decision === "accepted").length,
    rej = list.filter((r) => r.decision === "rejected").length;
  return { n: list.length, acc, rej, dec: acc + rej, pen: list.length - acc - rej, rate: anRate(acc, acc + rej) };
};

/* ---------- قوالب العرض ---------- */
const anCard = (title, body) => `<div class="card"><h2>${title}</h2>${body}</div>`;
const anKpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
const anRateCell = (rate) =>
  `<div class="rcell"><div class="bt"><div class="fl" style="width:${rate ?? 0}%"></div></div><b>${anP(rate)}</b></div>`;
const anGrid = (cols, heads, rowsHtml) =>
  `<div class="gt-wrap"><div class="gt" style="--c:${cols}"><div class="gr h">${heads.map((h) => `<span>${h}</span>`).join("")}</div>${rowsHtml
    .map((r) => `<div class="gr">${r.map((c) => `<span>${c}</span>`).join("")}</div>`)
    .join("")}</div></div>`;
const anStack = (a) =>
  `<div class="bt"><div class="sg" style="width:100%"><i class="m" style="flex:${a.acc}"></i><i class="f" style="flex:${a.rej}"></i><i class="p" style="flex:${a.pen}"></i></div></div>`;
const anRank = (list, mode, max) =>
  list.length
    ? list
        .map(
          (x) =>
            `<div class="rkr"><b>${esc(x.g)}</b><div class="bt"><div class="fl" style="width:${mode === "rate" ? x.rate : (x.acc / max) * 100}%"></div></div><span>${
              mode === "rate" ? anP(x.rate) : x.acc
            }</span><small>${mode === "rate" ? `${x.acc} من ${x.dec} قراراً` : `${x.n} متقدم`}</small></div>`,
        )
        .join("")
    : '<p class="muted">لا توجد بيانات كافية للمقارنة.</p>';
const anSplit = (list, size = 5) => {
  // أعلى وأدنى المجموعة دون تكرار نفس العنصر في القائمتين
  if (list.length < 2) return [list, []];
  const half = Math.min(size, Math.floor(list.length / 2));
  return [list.slice(0, half), list.slice(-half).reverse()];
};

/* ---------- بناء التحليل ---------- */
function renderAnalysis() {
  const R = rows.filter((r) => (!AN.com || r.committee === AN.com) && (!AN.gov || r.target_gov === AN.gov)),
    T = anAgg(R),
    n = T.n;
  const evaluated = R.filter((r) => r.scores),
    totals = evaluated.map(scoreOf),
    maxScore = CRIT.length * 5;

  /* المحافظات */
  const govStats = GOVS.map((g) => ({ g, ...anAgg(R.filter((r) => r.target_gov === g)) })).filter((x) => x.n),
    ranked = govStats.filter((x) => x.dec >= MIN_N).sort((a, b) => b.rate - a.rate || b.dec - a.dec),
    [topRate, lowRate] = anSplit(ranked),
    byAcc = [...govStats].sort((a, b) => b.acc - a.acc || b.n - a.n),
    [topAcc, lowAcc] = anSplit(byAcc),
    maxAcc = Math.max(1, byAcc[0]?.acc || 1);

  /* الجنس */
  const M = anAgg(R.filter((r) => r.gender === "ذكر")),
    F = anAgg(R.filter((r) => r.gender === "أنثى")),
    zt = anZTest(F.acc, F.dec, M.acc, M.dec);
  const genderNote =
    M.dec < MIN_N || F.dec < MIN_N
      ? "عدد القرارات لدى أحد الجنسين قليل (أقل من " + MIN_N + ") فلا يصح الحكم على الفرق."
      : zt.p < 0.05
        ? `الفرق بين الجنسين دال إحصائياً (p = ${zt.p.toFixed(3)})، أي أنه غير مرجّح أن يكون صدفة، فيُنصح بمراجعة معايير التقييم.`
        : `الفرق بين الجنسين غير دال إحصائياً (p = ${zt.p.toFixed(2)})، أي أنه قد يعود للصدفة.`;

  /* اللجان */
  const comms = Object.keys(COMM)
    .map((c) => {
      const x = R.filter((r) => r.committee === c);
      return { c, ...anAgg(x), avg: anMean(x.map(scoreOf).filter((v) => v != null)) };
    })
    .filter((x) => x.n)
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.n - a.n);

  /* المستوى التعليمي والعمر */
  const edu = ["ثانوي", "جامعي", "فوق جامعي"].map((e) => ({ l: e, ...anAgg(R.filter((r) => r.education === e)) })).filter((x) => x.n);
  const ages = [
    ["أقل من 18", 0, 17],
    ["18 – 20", 18, 20],
    ["21 – 23", 21, 23],
    ["24 – 26", 24, 26],
    ["27 فأكثر", 27, 200],
  ]
    .map(([l, lo, hi]) => ({ l, ...anAgg(R.filter((r) => +r.age >= lo && +r.age <= hi)) }))
    .filter((x) => x.n);
  const miniRate = (list) =>
    list
      .map(
        (x) =>
          `<div class="rkr"><b>${esc(x.l)}</b><div class="bt"><div class="fl" style="width:${x.rate ?? 0}%"></div></div><span>${anP(x.rate)}</span><small>${x.acc} من ${x.dec} قراراً</small></div>`,
      )
      .join("") || '<p class="muted">لا توجد بيانات</p>';

  /* الدرجات: المتوسطات والمعايير الأكثر تمييزاً بين المقبول والمرفوض */
  const accEval = evaluated.filter((r) => r.decision === "accepted"),
    rejEval = evaluated.filter((r) => r.decision === "rejected"),
    avgAcc = anMean(accEval.map(scoreOf)),
    avgRej = anMean(rejEval.map(scoreOf)),
    crit = CRIT.map((c) => {
      const a = anMean(accEval.map((r) => +r.scores[c]).filter((v) => !Number.isNaN(v))),
        j = anMean(rejEval.map((r) => +r.scores[c]).filter((v) => !Number.isNaN(v)));
      return { c, a, j, d: a != null && j != null ? a - j : null };
    }).sort((x, y) => (y.d ?? -99) - (x.d ?? -99));
  const lo = CRIT.length,
    W = 3,
    bins = Array.from({ length: Math.ceil((maxScore - lo + 1) / W) }, (_, i) => ({
      l: `${lo + i * W}–${Math.min(lo + i * W + W - 1, maxScore)}`,
      acc: 0,
      rej: 0,
      pen: 0,
    }));
  evaluated.forEach((r) => {
    const b = bins[Math.min(Math.floor((scoreOf(r) - lo) / W), bins.length - 1)];
    b && (r.decision === "accepted" ? b.acc++ : r.decision === "rejected" ? b.rej++ : b.pen++);
  });
  const maxBin = Math.max(1, ...bins.map((b) => b.acc + b.rej + b.pen));

  /* المقيّمون (حسب الحساب الذي حفظ القرار) */
  const evs = new Map();
  R.filter((r) => r.evaluated_by && (r.decision || r.scores)).forEach((r) => {
    evs.set(r.evaluated_by, [...(evs.get(r.evaluated_by) || []), r]);
  });
  const evRows = [...evs]
    .map(([id, list]) => ({ id, name: staffName(id), ...anAgg(list), avg: anMean(list.map(scoreOf).filter((v) => v != null)), cnt: list.length }))
    .sort((a, b) => b.cnt - a.cnt);
  const outliers = evRows.filter((x) => x.dec >= MIN_N && T.rate != null && Math.abs(x.rate - T.rate) >= 15);

  /* قيد المراجعة */
  const pend = R.filter((r) => !r.decision),
    now = Date.now(),
    ageDays = pend.map((r) => (now - new Date(r.created_at).getTime()) / 864e5).filter((v) => v >= 0),
    pendEval = pend.filter((r) => r.scores).length,
    pendGov = GOVS.map((g) => [g, pend.filter((r) => r.target_gov === g).length])
      .filter((x) => x[1])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

  /* جودة البيانات */
  const dq = [
    ["قرارات صدرت دون درجات تقييم مسجلة", R.filter((r) => r.decision && !r.scores).length],
    ["تقييمات سُجلت دون قرار", R.filter((r) => r.scores && !r.decision).length],
    ["متقدمون بلا بريد إلكتروني", R.filter((r) => !r.email).length],
    ["متقدمون بلا رقم هاتف", R.filter((r) => !r.phone).length],
    ["متقدمون بلا صورة", R.filter((r) => !r.photo_url).length],
  ];

  /* أبرز النتائج: جمل تلقائية يقرؤها صاحب القرار أولاً */
  const ins = [];
  if (n) {
    ins.push(
      `حُسم قرار <b>${anP(anRate(T.dec, n))}</b> من الطلبات (${T.dec} من ${n})، وتبقّى <b>${T.pen}</b> قيد المراجعة، منها ${pendEval} جرى تقييمهم ولم يُحسم قرارهم.`,
    );
    if (T.dec) ins.push(`نسبة القبول العامة <b>${anP(T.rate)}</b> (${T.acc} مقبول مقابل ${T.rej} مرفوض)، بفاصل ثقة 95% بين ${anCI(T.acc, T.dec)}.`);
  }
  if (ranked.length >= 2)
    ins.push(
      `أعلى المحافظات قبولاً <b>${esc(ranked[0].g)}</b> (${anP(ranked[0].rate)} من ${ranked[0].dec} قراراً)، وأدناها <b>${esc(ranked[ranked.length - 1].g)}</b> (${anP(ranked[ranked.length - 1].rate)} من ${ranked[ranked.length - 1].dec} قراراً).`,
    );
  else if (govStats.length) ins.push(`لا توجد محافظتان بعدد قرارات كافٍ (${MIN_N} فأكثر) للمقارنة بينهما بعد.`);
  if (M.dec && F.dec) ins.push(`نسبة القبول عند الإناث <b>${anP(F.rate)}</b> مقابل <b>${anP(M.rate)}</b> عند الذكور. ${genderNote}`);
  const bestC = comms.filter((x) => x.dec >= MIN_N);
  if (bestC.length >= 2)
    ins.push(`أعلى اللجان قبولاً <b>${esc(bestC[0].c)}</b> (${anP(bestC[0].rate)})، وأدناها <b>${esc(bestC[bestC.length - 1].c)}</b> (${anP(bestC[bestC.length - 1].rate)}).`);
  if (avgAcc != null && avgRej != null)
    ins.push(`متوسط الدرجة الكلية للمقبولين <b>${anNum(avgAcc)}</b> مقابل <b>${anNum(avgRej)}</b> للمرفوضين (من ${maxScore}).`);
  if (crit[0]?.d != null) ins.push(`أكثر معايير التقييم تمييزاً بين المقبول والمرفوض: <b>${esc(crit[0].c)}</b> (فرق متوسط ${anNum(crit[0].d)}).`);
  outliers.forEach((x) =>
    ins.push(
      `المقيّم <b>${esc(x.name)}</b> يقبل بنسبة ${anP(x.rate)} مقابل ${anP(T.rate)} للجميع، وهو أبعد من 15 نقطة، فيُنصح بمراجعة اتساق التقييم.`,
    ),
  );
  if (ageDays.length) ins.push(`أقدم طلب قيد المراجعة مضى عليه <b>${Math.floor(Math.max(...ageDays))}</b> يوماً، ومتوسط الانتظار ${anNum(anMean(ageDays))} يوماً.`);
  const dqBad = dq.filter((x) => x[1]);
  if (dqBad.length) ins.push(`ملاحظات على جودة البيانات: ${dqBad.map((x) => `${x[1]} ${x[0]}`).join("، ")}.`);

  /* قمع المقابلات */
  const funnel = [
    ["مسجّلون", n],
    ["دُعوا للمقابلة", R.filter((r) => r.invited_at).length],
    ["جرى تقييمهم", evaluated.length],
    ["حُسم قرارهم", T.dec],
    ["مقبولون", T.acc],
  ];

  /* الدائرة: مقبول / مرفوض / قيد المراجعة */
  const C = 238.76,
    donut = n
      ? `<svg class="donut-svg" width="170" height="170" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="توزيع القرارات"><circle cx="50" cy="50" r="38" fill="none" stroke="#d9d2c3" stroke-width="18"/><circle cx="50" cy="50" r="38" fill="none" stroke="#b3202a" stroke-width="18" stroke-dasharray="${((T.acc + T.rej) / n) * C} ${C}" transform="rotate(-90 50 50)"/><circle cx="50" cy="50" r="38" fill="none" stroke="#c9962e" stroke-width="18" stroke-dasharray="${(T.acc / n) * C} ${C}" transform="rotate(-90 50 50)"/><text x="50" y="49" text-anchor="middle" font-size="15" font-weight="800" fill="#2b1d1d" font-family="Cairo,sans-serif">${n}</text><text x="50" y="63" text-anchor="middle" font-size="8" fill="#6b5c5c" font-family="Cairo,sans-serif">متقدم</text></svg>`
      : "";

  $("#analysisView").innerHTML = `<div class="bar"><select id="anCom">${opts(Object.keys(COMM), "كل اللجان")}</select><select id="anGov">${opts(GOVS, "كل المحافظات")}</select><button class="btn sm" id="anPdf" type="button">تصدير التحليل PDF</button></div>
<div class="kpis">${anKpi(n, "إجمالي المتقدمين")}${anKpi(T.acc, "مقبول")}${anKpi(T.rej, "مرفوض")}${anKpi(T.pen, "قيد المراجعة")}${anKpi(anP(T.rate), "نسبة القبول من المحسومين")}${anKpi(anP(anRate(T.dec, n)), "نسبة الحسم")}${anKpi(anNum(anMean(totals.filter((v) => v != null))), "متوسط الدرجة من " + maxScore)}</div>
${anCard("أبرز النتائج", `<ul class="insights">${ins.map((t) => `<li>${t}</li>`).join("") || "<li>لا توجد بيانات كافية بعد.</li>"}</ul><p class="note">الجمل تُولَّد تلقائياً من البيانات الحالية، والمقارنات تستبعد المجموعات التي قراراتها أقل من ${MIN_N}.</p>`)}
<div class="two">${anCard("مسار المقابلات", funnel.map(([l, v], i) => `<div class="fn"><span>${l}</span><div class="bt"><div class="fl" style="width:${anRate(v, n) ?? 0}%"></div></div><b>${v}</b><small>${anP(anRate(v, n))} من المسجّلين${i ? ` | ${anP(anRate(v, funnel[i - 1][1]))} من السابق` : ""}</small></div>`).join("") + '<p class="note">«دُعوا» تعني فُتحت لهم رسالة الدعوة، ولا يُشترط أن تكون مراحل المسار متتالية لكل شخص.</p>')}
${anCard("توزيع القرارات", `${donut}<div class="lg"><span><i style="background:var(--gold)"></i>مقبول ${T.acc}</span><span><i style="background:var(--red)"></i>مرفوض ${T.rej}</span><span><i style="background:#d9d2c3"></i>قيد المراجعة ${T.pen}</span></div>`)}</div>
${anCard("الذكور والإناث", `${anGrid("1fr 1fr 1fr 1fr 1.1fr 1.2fr 1.3fr", ["الفئة", "المتقدمون", "مقبول", "مرفوض", "قيد المراجعة", "نسبة القبول", "فاصل الثقة 95%"], [["ذكور", M.n, M.acc, M.rej, M.pen, anP(M.rate), anCI(M.acc, M.dec)], ["إناث", F.n, F.acc, F.rej, F.pen, anP(F.rate), anCI(F.acc, F.dec)]])}<div class="lg"><span><i style="background:var(--gold)"></i>مقبول</span><span><i style="background:var(--red)"></i>مرفوض</span><span><i style="background:#d9d2c3"></i>قيد المراجعة</span></div><div class="gbar"><span>ذكور</span>${anStack(M)}</div><div class="gbar"><span>إناث</span>${anStack(F)}</div><p class="note">${genderNote}</p>`)}
<div class="two">${anCard("أعلى المحافظات قبولاً (بالنسبة)", anRank(topRate, "rate"))}${anCard("أدنى المحافظات قبولاً (بالنسبة)", anRank(lowRate, "rate"))}</div>
<div class="two">${anCard("أكثر المحافظات عدداً في المقبولين", anRank(topAcc, "count", maxAcc))}${anCard("أقل المحافظات عدداً في المقبولين", anRank(lowAcc, "count", maxAcc))}</div>
${anCard("تفصيل المحافظات", anGrid("1.2fr .9fr .8fr .8fr 1fr 1.6fr 1.1fr", ["المحافظة", "المتقدمون", "مقبول", "مرفوض", "قيد المراجعة", "نسبة القبول", "فاصل الثقة"], [...govStats].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.n - a.n).map((x) => [`<b>${esc(x.g)}</b>`, x.n, x.acc, x.rej, x.pen, anRateCell(x.rate), anCI(x.acc, x.dec)])) + `<p class="note">فاصل الثقة يتّسع كلما قلّ عدد القرارات. المحافظات التي قراراتها أقل من ${MIN_N} لا تدخل في ترتيب «الأعلى والأدنى».</p>`)}
${anCard("اللجان", anGrid("1.6fr .8fr .8fr .8fr 1fr 1.6fr 1fr", ["اللجنة", "المتقدمون", "مقبول", "مرفوض", "قيد المراجعة", "نسبة القبول", "متوسط الدرجة"], comms.map((x) => [`<b>${esc(x.c)}</b>`, x.n, x.acc, x.rej, x.pen, anRateCell(x.rate), anNum(x.avg)])))}
<div class="two">${anCard("القبول حسب المستوى التعليمي", miniRate(edu))}${anCard("القبول حسب العمر", miniRate(ages))}</div>
${anCard("الدرجات الكلية", `<div class="vbars">${bins.map((b) => `<div class="vcol" style="height:${((b.acc + b.rej + b.pen) / maxBin) * 100}%" title="${b.l}: ${b.acc + b.rej + b.pen}"><i class="p" style="flex:${b.pen}"></i><i class="f" style="flex:${b.rej}"></i><i class="m" style="flex:${b.acc}"></i></div>`).join("")}</div><div class="vlabels">${bins.map((b) => `<span>${b.l}</span>`).join("")}</div><div class="lg"><span><i style="background:var(--gold)"></i>مقبول</span><span><i style="background:var(--red)"></i>مرفوض</span><span><i style="background:#d9d2c3"></i>قيد المراجعة</span></div><p class="note">من قُيّموا: ${evaluated.length}، متوسط المقبولين ${anNum(avgAcc)}، متوسط المرفوضين ${anNum(avgRej)}.</p>`)}
${anCard("أي معايير التقييم تفرّق بين المقبول والمرفوض؟", anGrid("1.6fr 1.5fr 1.5fr .8fr", ["المعيار", "متوسط المقبولين", "متوسط المرفوضين", "الفرق"], crit.map((x) => [`<b>${esc(x.c)}</b>`, `<div class="rcell"><div class="bt"><div class="fl" style="width:${((x.a ?? 0) / 5) * 100}%"></div></div><b>${anNum(x.a)}</b></div>`, `<div class="rcell"><div class="bt"><div class="fl rd" style="width:${((x.j ?? 0) / 5) * 100}%"></div></div><b>${anNum(x.j)}</b></div>`, anNum(x.d)])) + '<p class="note">كلما كبر الفرق كان المعيار أقدر على التمييز، وفرق قريب من الصفر يعني أن المعيار لا يؤثر عملياً في القرار.</p>')}
${anCard("اتساق المقيّمين", (evRows.length ? anGrid("1.4fr .8fr .8fr .8fr 1.5fr 1fr 1.2fr", ["المقيّم", "تقييمات", "قبول", "رفض", "نسبة القبول", "متوسط الدرجة", "الحالة"], evRows.map((x) => [`<b>${esc(x.name)}</b>`, x.cnt, x.acc, x.rej, anRateCell(x.rate), anNum(x.avg), x.dec >= MIN_N && T.rate != null && Math.abs(x.rate - T.rate) >= 15 ? '<span class="tag t-r">يحتاج مراجعة</span>' : x.dec < MIN_N ? '<span class="tag t-p">عينة صغيرة</span>' : '<span class="tag t-a">متسق</span>'])) : '<p class="muted">لا توجد قرارات مسجّل لها مقيّم بعد.</p>') + '<p class="note">يُحسب المقيّم حسب الحساب الذي حفظ القرار، فإن اشترك عدة أشخاص في حساب واحد يُحسبون معاً. «يحتاج مراجعة» تعني أن نسبة قبوله تبعد 15 نقطة فأكثر عن المتوسط العام.</p>')}
<div class="two">${anCard("قيد المراجعة: أين الاختناق؟", `<div class="kpis kpis2">${anKpi(pend.length, "قيد المراجعة")}${anKpi(pend.length - pendEval, "لم يُقيَّموا بعد")}${anKpi(pendEval, "قُيّموا ولم يُحسموا")}${anKpi(ageDays.filter((d) => d > 7).length, "مضى عليهم أكثر من 7 أيام")}</div>${pendGov.length ? `<p class="note">أكثر المحافظات تراكماً:</p>${pendGov.map(([g, c]) => `<div class="rkr"><b>${esc(g)}</b><div class="bt"><div class="fl" style="width:${(c / pendGov[0][1]) * 100}%"></div></div><span>${c}</span><small></small></div>`).join("")}` : ""}`)}
${anCard("جودة البيانات", dq.map(([l, v]) => `<div class="dq${v ? " warn" : ""}"><span>${l}</span><b>${v}</b></div>`).join(""))}</div>`;

  $("#anCom").value = AN.com;
  $("#anGov").value = AN.gov;
  $("#anCom").onchange = (e) => ((AN.com = e.target.value), renderAnalysis());
  $("#anGov").onchange = (e) => ((AN.gov = e.target.value), renderAnalysis());
  $("#anPdf").onclick = () =>
    exportViewPdf({
      src: $("#analysisView"),
      btn: $("#anPdf"),
      title: "تقرير تحليل ما بعد المقابلات",
      sub: [AN.com, AN.gov].filter(Boolean).join(" - "),
      file: "tahya-masr-analysis",
    });
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const t = e.target.dataset?.t;
  if (!t) return;
  $("#analysisView").hidden = t !== "analysisView";
  if (t === "analysisView") renderAnalysis();
});
