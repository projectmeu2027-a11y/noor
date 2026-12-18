# تدقيق قاعدة البيانات والأمان ومقترح الترحيل (Supabase)

> **تنبيه إلزامي:** هذا الملف **مقترح فني للمراجعة فقط — لم يُنفَّذ أي تعديل أو Migration أو تغيير RLS أو صلاحيات**.
> **مصدر التدقيق:** قراءة ملفات الهجرة المحلية (`drizzle/migrations/0000..0002`) وكود الخادم في المستودع. **لم يتم الاتصال المباشر بقاعدة بيانات Supabase الحية** من هذه البيئة، لذا يجب التحقق من الجداول الفعلية عبر Lovable أو لوحة Supabase قبل التنفيذ.

---

## ١. الجداول الـ ١٢ التي تم فحصها من ملفات الهجرة

| # | الجدول | RLS | صلاحيات `authenticated` الحالية | الملاحظات |
|---|---|---|---|---|
| 1 | `profiles` | مفعّل | `select`, `update(display_name, updated_at)` | سليم؛ المستخدم يعدّل اسمه فقط |
| 2 | `user_roles` | مفعّل | `select` | سليم؛ لا صلاحية كتابة للمستخدم |
| 3 | `units` | مفعّل | `select, insert, update, delete` | RLS يقصر الكتابة على `admin`، لكن الأفضل سحب `insert/update/delete` (Defense-in-Depth) |
| 4 | `lessons` | مفعّل | `select, insert, update, delete` | نفس الملاحظة؛ المنشور فقط لغير `admin` |
| 5 | `quizzes` | مفعّل | `select, insert, update, delete` | **عائق محتوى:** توجد اختبارات للدروس 1–3 فقط |
| 6 | `questions` | مفعّل | `select, insert, update, delete` | سليم أمنيًا: RLS يمنع غير `admin` من قراءة الإجابات الصحيحة |
| 7 | `children` | مفعّل | `select, insert, update, delete` | سليم عبر `can_read_child`؛ الأفضل سحب منح الكتابة المباشرة |
| 8 | `parent_child_links` | مفعّل | `select, insert, update, delete` | سليم لعزل الأسر؛ الأفضل سحب منح الكتابة المباشرة |
| 9 | `quiz_attempts` | مفعّل | `select, insert, update, delete` | التحديث يتم خادميًا عبر `finish_quiz_attempt_once`؛ الأفضل سحب منح الكتابة |
| 10 | `user_progress` | مفعّل | `select, insert, update, delete` | يُحدَّث عبر `finish_quiz_attempt_once`؛ الأفضل سحب منح الكتابة |
| 11 | `achievements` | مفعّل | `select, insert, update, delete` | الأفضل سحب منح الكتابة المباشرة |
| 12 | `child_achievements` | مفعّل | `select, insert, update, delete` | الأفضل سحب منح الكتابة المباشرة |

---

## ٢. الدوال والمحفزات (Functions & Triggers)
- `public.has_role(_user_id, _role)` — `security definer`, `search_path = public`؛ متاحة لـ `authenticated` و`service_role` فقط. جيدة.
- `public.can_read_child(_child_id)` — `security definer`, `search_path = public`؛ تعزل بيانات الطفل بين الطفل نفسه وولي أمره المرتبط و`admin`. جيدة.
- `public.handle_new_user()` — تُستدعى عبر `on_auth_user_created`:
  - **ملاحظة أمنية متوسطة:** تعتمد على `raw_user_meta_data ->> 'role' = 'child'` لتحديد الدور (`child` أو `parent`، ولا تعيّن `admin` أبدًا). يوصى مستقبلًا بقصر إنشاء حسابات الأطفال على الخادم (`service_role`) فقط وتثبيت الافتراضي `parent`.
- `public.finish_quiz_attempt_once(_attempt_id, _child_id, _score, _max_score)` (في `0002`):
  - محمية للخادم (`service_role` فقط).
  - تستخدم `FOR UPDATE` لمنع السباق عند الإرسال المتزامن.
  - تطبق قاعدة النجوم المعتمدة: `<80% = 0`، `80–89% = 1`، `90–99% = 2`، `100% = 3`.
  - تستخدم `greatest(...)` حتى لا تنخفض النجوم أو النسبة أبدًا، وتبقي `completed` نهائيًا.

---

## ٣. النتائج والمخاطر المرتّبة حسب الأولوية

1. **[عائق حرج — منطق التدرّج]:** في `0000`، الدروس **1–6** منشورة، لكن الاختبارات **1–3** فقط موجودة للدروس 1–3. لأن `canOpenPersistedLesson` يشترط أن تكون الدروس السابقة `completed` ولا تضبط `completed` إلا دالة `finish_quiz_attempt_once`، **يتوقف الطالب بعد الدرس الرابع ولا يستطيع الوصول للدروس 5–6**.
2. **[فجوة ميزة — جدول الألعاب]:** لا يوجد جدول `game_attempts` في قاعدة البيانات؛ لذا تحفظ الألعاب الثماني النتائج مؤقتًا في `localStorage` فقط.
3. **[تحسين أمني — Defense-in-Depth]:** منح `insert, update, delete` لدور `authenticated` على 10 جداول رغم أن التطبيق يدير الكتابة عبر الخادم (`service_role`) أو يحتاج فقط لوحة إدارة مخصّصة.
4. **[فجوة تشغيلية — تعيين `admin`]:** لا يوجد مسار أو سكربت موثّق في المستودع لترقية مستخدم إلى دور `admin`.
5. **[ملاحظة خصوصية — `.env`]:** يجب التأكد من عدم وجود `SUPABASE_SERVICE_ROLE_KEY` داخل المستودع أو أي ملف واجهة.

---

## ٤. مقترح SQL للتنفيذ عبر Lovable (بعد الموافقة الصريحة فقط)

> **تحذير:** لا تنفّذ هذا الكود إلا بعد مراجعة الجداول الفعلية في Supabase الحية والتأكد من تطابق المعرّفات (`UUIDs`).

### أ) إضافة اختبارات تجريبية للدروس 4–6 (لفك عائق التقدم — لحين إدخال الكتاب الرسمي)
```sql
-- مقترح فقط: يُنفَّذ عبر Lovable بعد التحقق من وجود الدروس 4–6 فعليًا
insert into public.quizzes (id, lesson_id, title, description, is_published) values
  ('40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', 'الاختبار التجريبي ٤', 'محتوى تجريبي لفحص التدرج — ليس من الكتاب الرسمي.', true),
  ('40000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000005', 'الاختبار التجريبي ٥', 'محتوى تجريبي لفحص التدرج — ليس من الكتاب الرسمي.', true),
  ('40000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000006', 'الاختبار التجريبي ٦', 'محتوى تجريبي لفحص التدرج — ليس من الكتاب الرسمي.', true)
on conflict (id) do nothing;

insert into public.questions (quiz_id, prompt, options, correct_option_index, sort_order) values
  ('40000000-0000-4000-8000-000000000004', 'سؤال تجريبي للدرس ٤', '["الخيار الصحيح (تجريبي)", "خيار ٢", "خيار ٣", "خيار ٤"]'::jsonb, 0, 1),
  ('40000000-0000-4000-8000-000000000005', 'سؤال تجريبي للدرس ٥', '["الخيار الصحيح (تجريبي)", "خيار ٢", "خيار ٣", "خيار ٤"]'::jsonb, 0, 1),
  ('40000000-0000-4000-8000-000000000006', 'سؤال تجريبي للدرس ٦', '["الخيار الصحيح (تجريبي)", "خيار ٢", "خيار ٣", "خيار ٤"]'::jsonb, 0, 1);
```

### ب) إنشاء جدول `game_attempts` (لا يمنح نجومًا رسمية — منفصل تمامًا عن `user_progress`)
```sql
-- مقترح فقط
create table if not exists public.game_attempts (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  game_type text not null check (game_type in (
    'letter_picture', 'listen_pick', 'drag_order_word', 'missing_letter',
    'similar_letters', 'word_picture', 'build_syllables', 'read_comprehension'
  )),
  letter_focus text,
  score integer not null check (score >= 0),
  max_score integer not null check (max_score > 0),
  duration_seconds integer check (duration_seconds >= 0),
  created_at timestamptz not null default now(),
  check (score <= max_score)
);

create index if not exists game_attempts_child_id_idx
  on public.game_attempts (child_id, created_at desc);

alter table public.game_attempts enable row level security;

revoke all on public.game_attempts from public, anon, authenticated;
grant select on public.game_attempts to authenticated;
grant all on public.game_attempts to service_role;

create policy "Children parents and admins read allowed game attempts"
on public.game_attempts for select to authenticated
using ((select public.can_read_child(child_id)));
```

### ج) تقليل صلاحيات الكتابة المباشرة لـ `authenticated` (اختياري بعد التحقق من عدم اعتماد لوحة الإدارة على العميل المباشر)
```sql
-- مقترح Defense-in-Depth فقط
revoke insert, update, delete on
  public.units,
  public.lessons,
  public.quizzes,
  public.questions,
  public.children,
  public.parent_child_links,
  public.quiz_attempts,
  public.user_progress,
  public.achievements,
  public.child_achievements
from authenticated;
```

---

## ٥. خطة التراجع (Rollback SQL)
```sql
-- التراجع عن (أ):
delete from public.quizzes
where id in (
  '40000000-0000-4000-8000-000000000004',
  '40000000-0000-4000-8000-000000000005',
  '40000000-0000-4000-8000-000000000006'
);

-- التراجع عن (ب):
drop table if exists public.game_attempts;

-- التراجع عن (ج) إذا لزم:
grant insert, update, delete on
  public.units, public.lessons, public.quizzes, public.questions,
  public.children, public.parent_child_links, public.quiz_attempts,
  public.user_progress, public.achievements, public.child_achievements
to authenticated;
```

---

## ٦. خطة التحقق بعد التنفيذ
1. التأكد بحساب طفل أنه يستطيع إكمال الدروس 1 ← 6 تباعًا بعد اجتياز 80%.
2. التأكد بحساب طفل أنه لا يستطيع قراءة `questions.correct_option_index` أو نتائج طفل آخر.
3. التأكد من أن إدخال محاولة في `game_attempts` لا يغيّر `user_progress.stars` أبدًا.
4. التأكد من إرسال طلبَي إنهاء اختبار متزامنين وعدم تكرار المكافأة أو خفض النجوم.
5. التأكد بحساب ولي أمر غير مرتبط أنه يُمنع من قراءة بيانات طفل آخر.
