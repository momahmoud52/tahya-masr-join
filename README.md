# اتحاد طلاب تحيا مصر: نظام الانضمام

## هيكل المشروع
```
index.html            صفحة الاستمارة + لوحة الأدمن/HR
result.html           صفحة نتيجة المقابلة (منفصلة)
assets/css/main.css   كل التنسيقات
assets/js/
  config.js           إعدادات Supabase واللوجو (الملف الوحيد الذي تعدله)
  client.js           إنشاء اتصال Supabase
  utils.js            دوال مساعدة
  data.js             المحافظات واللجان ومعايير التقييم
  loader.js           اللودر واللوجو وأيقونة التبويب
  form.js             استمارة الانضمام
  messages.js         رسائل الترحيب والتشجيع (تُعدَّل نصوصها هنا)
  result.js           الاستعلام عن النتيجة (يُحمّل في result.html فقط)
  filters.js          الفلاتر المتقدمة
  table.js            أعمدة الجدول القابلة للاختيار
  admin.js            لوحة الأدمن/HR
  stats.js            لوحة الإحصائيات
  pdf.js              تصدير الإحصائيات إلى PDF
  realtime.js         التحديث اللحظي بين أعضاء الفريق
  invite.js           دعوة المقابلة: رسالة جاهزة تُفتح في Gmail
  nav.js              زر الرجوع يغلق النوافذ بدل الخروج من الموقع
  assign.js           توزيع أكثر من عضو وإزالة المسؤولين
  stats-extra.js      بطاقات الداشبورد الإضافية
  analysis.js         تحليل ما بعد المقابلات (للمستر أدمن)
  pending.js          سحب قيد المراجعة لأعضاء HR
  track.js            تسجيل استخدام الأزرار والإجراءات
  activity.js         داشبورد تتبع النشاط والقرارات (للمستر أدمن)
  profile.js          البروفايل وتقييم HR
database/schema.sql   قاعدة البيانات والصلاحيات (الملف الوحيد الذي تشغّله، آمن للتكرار ويصلح أي نسخة قديمة)
database/archive/     ملفات تحديث قديمة، لا تشغّلها
```
ترتيب تحميل ملفات JS داخل index.html مهم، لا تغيّره.

## التشغيل
1. شغّل `database/schema.sql` في Supabase > SQL Editor.
2. أنشئ مستخدمي الأدمن وHR من Authentication، وأضفهم في جدول `staff` (التعليمات آخر ملف schema.sql).
3. عدّل `assets/js/config.js` (SUPA_URL و SUPA_KEY) وضع `logo.png` بجانب index.html.
4. ارفع المجلد كاملاً على أي استضافة ثابتة (Netlify / Vercel / GitHub Pages).
