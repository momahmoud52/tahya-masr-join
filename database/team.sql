-- =====================================================
-- إدارة فريق العمل: لماذا يظهر بعض الأعضاء في قوائم التوزيع ولا يظهر غيرهم؟
-- لأن الموقع يعرض فقط من له صف في جدول staff. إنشاء الحساب في Authentication وحده لا يكفي.
-- شغّل كل قسم على حدة: ظلّل القسم ثم اضغط Run.
-- =====================================================

-- (1) فحص: كل حسابات Authentication، وهل هي مرتبطة بالفريق؟
-- in_staff = false تعني أن صاحبها لن يظهر في الموقع ولن يرى أي متقدم.
-- confirmed = false تعني أنه لن يستطيع تسجيل الدخول أصلاً (فعّل Auto Confirm أو أكّد بريده).
select u.email, u.email_confirmed_at is not null as confirmed,
       (s.id is not null) as in_staff, s.name, s.role
from auth.users u left join staff s on s.id = u.id
order by in_staff, u.email;

-- (2) ربط كل الحسابات الناقصة بالفريق دفعة واحدة (دور hr، والاسم من بداية البريد)
insert into staff (id, name, role)
select u.id, split_part(u.email, '@', 1), 'hr'
from auth.users u
where not exists (select 1 from staff s where s.id = u.id);

-- (3) تعديل اسم أو دور عضو (غيّر البريد والاسم والدور)
update staff set name = 'الاسم الجديد', role = 'hr'   -- role: 'hr' عضو مقابلات | 'admin' أدمن عادي | 'owner' مستر أدمن
where id = (select id from auth.users where lower(email) = lower('hr1@gmail.com'));

-- (4) أو أضف أعضاء بقائمة (المطابقة هنا لا تفرّق بين الحروف الكبيرة والصغيرة ولا المسافات)
insert into staff (id, name, role)
select u.id, v.name, v.role
from (values
  ('hr1@gmail.com', 'اسم عضو HR', 'hr'),
  ('hr2@gmail.com', 'اسم عضو آخر', 'hr')
) as v(email, name, role)
join auth.users u on lower(trim(u.email)) = lower(trim(v.email))
on conflict (id) do update set name = excluded.name, role = excluded.role;
