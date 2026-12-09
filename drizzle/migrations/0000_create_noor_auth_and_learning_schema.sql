create type public.app_role as enum ('parent', 'child', 'admin');
create type public.learning_progress_status as enum ('not_started', 'in_progress', 'completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  username text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_unique_idx on public.profiles (lower(username)) where username is not null;
grant select on public.profiles to authenticated;
grant update (display_name, updated_at) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create table public.units (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.units to authenticated;
grant all on public.units to service_role;
alter table public.units enable row level security;

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  slug text not null unique,
  title text not null,
  summary text not null default '',
  content text not null default '',
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create index lessons_unit_id_idx on public.lessons (unit_id, sort_order);
grant select, insert, update, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;
alter table public.lessons enable row level security;

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  title text not null,
  description text not null default '',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create index quizzes_lesson_id_idx on public.quizzes (lesson_id);
grant select, insert, update, delete on public.quizzes to authenticated;
grant all on public.quizzes to service_role;
alter table public.quizzes enable row level security;

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_option_index integer not null check (correct_option_index >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index questions_quiz_id_idx on public.questions (quiz_id, sort_order);
grant select, insert, update, delete on public.questions to authenticated;
grant all on public.questions to service_role;
alter table public.questions enable row level security;

create table public.children (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now()
);
create index children_profile_id_idx on public.children (profile_id);
grant select, insert, update, delete on public.children to authenticated;
grant all on public.children to service_role;
alter table public.children enable row level security;

create table public.parent_child_links (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (parent_id, child_id)
);
create index parent_child_links_parent_id_idx on public.parent_child_links (parent_id, child_id);
create index parent_child_links_child_id_idx on public.parent_child_links (child_id, parent_id);
grant select, insert, update, delete on public.parent_child_links to authenticated;
grant all on public.parent_child_links to service_role;
alter table public.parent_child_links enable row level security;

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  score integer not null default 0 check (score >= 0),
  max_score integer not null check (max_score > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  check (score <= max_score)
);
create index quiz_attempts_child_id_idx on public.quiz_attempts (child_id, started_at desc);
create index quiz_attempts_quiz_id_idx on public.quiz_attempts (quiz_id);
grant select, insert, update, delete on public.quiz_attempts to authenticated;
grant all on public.quiz_attempts to service_role;
alter table public.quiz_attempts enable row level security;

create table public.user_progress (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  status public.learning_progress_status not null default 'not_started',
  progress integer not null default 0 check (progress between 0 and 100),
  stars integer not null default 0 check (stars between 0 and 3),
  updated_at timestamptz not null default now(),
  unique (child_id, lesson_id)
);
create index user_progress_child_id_idx on public.user_progress (child_id, updated_at desc);
create index user_progress_lesson_id_idx on public.user_progress (lesson_id);
grant select, insert, update, delete on public.user_progress to authenticated;
grant all on public.user_progress to service_role;
alter table public.user_progress enable row level security;

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  icon text not null default 'trophy',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.achievements to authenticated;
grant all on public.achievements to service_role;
alter table public.achievements enable row level security;

create table public.child_achievements (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique (child_id, achievement_id)
);
create index child_achievements_child_id_idx on public.child_achievements (child_id, awarded_at desc);
create index child_achievements_achievement_id_idx on public.child_achievements (achievement_id);
grant select, insert, update, delete on public.child_achievements to authenticated;
grant all on public.child_achievements to service_role;
alter table public.child_achievements enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.can_read_child(_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (select public.has_role((select auth.uid()), 'admin'))
    or exists (select 1 from public.children c where c.id = _child_id and c.profile_id = (select auth.uid()))
    or exists (select 1 from public.parent_child_links pcl where pcl.child_id = _child_id and pcl.parent_id = (select auth.uid()))
$$;
revoke execute on function public.can_read_child(uuid) from public, anon;
grant execute on function public.can_read_child(uuid) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role public.app_role;
begin
  assigned_role := case when new.raw_user_meta_data ->> 'role' = 'child' then 'child'::public.app_role else 'parent'::public.app_role end;
  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'مستخدم نور'),
    nullif(btrim(new.raw_user_meta_data ->> 'username'), '')
  );
  insert into public.user_roles (user_id, role) values (new.id, assigned_role);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create policy "Users read own profile and admins read profiles"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Users update only their own display name"
on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Users read own roles and admins read roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "Signed-in users read units and admins read all"
on public.units for select to authenticated
using (true);
create policy "Admins insert units" on public.units for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update units" on public.units for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete units" on public.units for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Signed-in users read published lessons and admins read all"
on public.lessons for select to authenticated
using (is_published or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert lessons" on public.lessons for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update lessons" on public.lessons for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete lessons" on public.lessons for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Signed-in users read published quizzes and admins read all"
on public.quizzes for select to authenticated
using (is_published or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert quizzes" on public.quizzes for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update quizzes" on public.quizzes for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete quizzes" on public.quizzes for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Only admins read questions and answers"
on public.questions for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert questions" on public.questions for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update questions" on public.questions for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete questions" on public.questions for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Children parents and admins read allowed child records"
on public.children for select to authenticated
using ((select public.can_read_child(id)));
create policy "Admins insert children" on public.children for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update children" on public.children for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete children" on public.children for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Parents children and admins read allowed links"
on public.parent_child_links for select to authenticated
using (parent_id = (select auth.uid()) or (select public.can_read_child(child_id)));
create policy "Admins insert links" on public.parent_child_links for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update links" on public.parent_child_links for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete links" on public.parent_child_links for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Children parents and admins read allowed attempts"
on public.quiz_attempts for select to authenticated
using ((select public.can_read_child(child_id)));
create policy "Admins insert attempts" on public.quiz_attempts for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update attempts" on public.quiz_attempts for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete attempts" on public.quiz_attempts for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Children parents and admins read allowed progress"
on public.user_progress for select to authenticated
using ((select public.can_read_child(child_id)));
create policy "Admins insert progress" on public.user_progress for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update progress" on public.user_progress for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete progress" on public.user_progress for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Signed-in users read achievements"
on public.achievements for select to authenticated
using (true);
create policy "Admins insert achievements" on public.achievements for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update achievements" on public.achievements for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete achievements" on public.achievements for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Children parents and admins read allowed earned achievements"
on public.child_achievements for select to authenticated
using ((select public.can_read_child(child_id)));
create policy "Admins insert earned achievements" on public.child_achievements for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update earned achievements" on public.child_achievements for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete earned achievements" on public.child_achievements for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

insert into public.units (id, title, sort_order) values
  ('10000000-0000-4000-8000-000000000001', 'الوحدة التجريبية ١', 1),
  ('10000000-0000-4000-8000-000000000002', 'الوحدة التجريبية ٢', 2);

insert into public.lessons (id, unit_id, slug, title, summary, content, sort_order, is_published) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '1', 'الدرس التجريبي ١', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 1, true),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '2', 'الدرس التجريبي ٢', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 2, true),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '3', 'الدرس التجريبي ٣', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 3, true),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', '4', 'الدرس التجريبي ٤', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 4, true),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', '5', 'الدرس التجريبي ٥', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 5, true),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', '6', 'الدرس التجريبي ٦', 'محتوى تجريبي وليس من الكتاب الرسمي.', '', 6, true);

insert into public.quizzes (id, lesson_id, title, description, is_published) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'الاختبار التجريبي ١', 'محتوى تجريبي وليس من الكتاب الرسمي.', true),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'الاختبار التجريبي ٢', 'محتوى تجريبي وليس من الكتاب الرسمي.', true),
  ('40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'الاختبار التجريبي ٣', 'محتوى تجريبي وليس من الكتاب الرسمي.', true);

insert into public.questions (quiz_id, prompt, options, correct_option_index, sort_order) values
  ('40000000-0000-4000-8000-000000000001', 'نص السؤال التجريبي يظهر هنا', '["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"]'::jsonb, 0, 1),
  ('40000000-0000-4000-8000-000000000002', 'نص السؤال التجريبي يظهر هنا', '["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"]'::jsonb, 0, 1),
  ('40000000-0000-4000-8000-000000000003', 'نص السؤال التجريبي يظهر هنا', '["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"]'::jsonb, 0, 1);

insert into public.achievements (id, title, description, sort_order) values
  ('50000000-0000-4000-8000-000000000001', 'إنجاز تجريبي ١', 'إنجاز تجريبي لعرض شكل لوحة الطفل.', 1),
  ('50000000-0000-4000-8000-000000000002', 'إنجاز تجريبي ٢', 'إنجاز تجريبي لعرض شكل لوحة الطفل.', 2),
  ('50000000-0000-4000-8000-000000000003', 'إنجاز تجريبي ٣', 'إنجاز تجريبي لعرض شكل لوحة الطفل.', 3),
  ('50000000-0000-4000-8000-000000000004', 'إنجاز تجريبي ٤', 'إنجاز تجريبي لعرض شكل لوحة الطفل.', 4);
