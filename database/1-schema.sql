-- Bevarah Solutions: database for certificates, offer letters and enquiries.
-- Run this whole file once in Supabase > SQL Editor. It is safe to run again.
--
-- Security model: no table can be read or written directly from the website.
-- The website can only call the functions at the end of this file.

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id bigint generated always as identity primary key,
  code text not null unique,
  doc_type text not null check (doc_type in ('internship_certificate','workshop_certificate','offer_letter')),
  award text not null default 'completion' check (award in ('completion','participation')),
  person_name text not null check (char_length(person_name) between 2 and 100),
  email text check (char_length(email) <= 200),
  college text check (char_length(college) <= 200),
  program text not null check (char_length(program) between 2 and 120),
  mode text check (mode in ('Online','Offline','Hybrid')),
  start_date date,
  end_date date,
  duration text check (char_length(duration) <= 60),
  imported boolean not null default false,  -- copied from the old website
  hours numeric(6,1) check (hours > 0),
  grade text check (char_length(grade) <= 40),
  project text check (char_length(project) <= 160),
  stipend text check (char_length(stipend) <= 120),
  fee text check (char_length(fee) <= 120),
  issue_date date not null,
  revoked_at timestamptz,
  revoke_reason text check (char_length(revoke_reason) <= 300),
  created_by uuid,
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (imported or (mode is not null and start_date is not null and end_date is not null))
);
alter table public.documents add column if not exists project text check (char_length(project) <= 160);
create index if not exists documents_created_idx on public.documents (created_at desc);

create table if not exists public.enquiries (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('internship','workshop','demo')),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 20),
  college text check (char_length(college) <= 200),
  program text check (char_length(program) <= 120),
  message text check (char_length(message) <= 3000),
  resume_path text check (char_length(resume_path) <= 300),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id boolean primary key default true check (id),
  data jsonb not null default '{}'::jsonb
);
insert into public.settings (id) values (true) on conflict do nothing;

alter table public.admins    enable row level security;
alter table public.documents enable row level security;
alter table public.enquiries enable row level security;
alter table public.settings  enable row level security;
revoke all on public.admins, public.documents, public.enquiries, public.settings from anon, authenticated;

-- ---------- Internal helpers ----------

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
end $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- Random ID such as BS-INT-2026-7K4M9QXT. Random, so IDs cannot be guessed in order.
create or replace function public.new_document_code(p_type text, p_year int) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  prefix text := case p_type when 'internship_certificate' then 'INT'
                             when 'workshop_certificate' then 'WRK' else 'OFR' end;
  raw bytea; result text; i int;
begin
  loop
    raw := uuid_send(gen_random_uuid());
    result := 'BS-' || prefix || '-' || p_year || '-';
    foreach i in array array[0,1,2,3,4,5,10,11] loop
      result := result || substr(alphabet, (get_byte(raw, i) & 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.documents d where d.code = result);
  end loop;
  return result;
end $$;

-- ---------- Public functions (used by the website) ----------

create or replace function public.verify_document(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', d.code, 'doc_type', d.doc_type, 'award', d.award, 'person_name', d.person_name,
    'program', d.program, 'mode', d.mode, 'start_date', d.start_date, 'end_date', d.end_date,
    'hours', d.hours, 'duration', d.duration, 'grade', d.grade, 'project', d.project, 'issue_date', d.issue_date, 'revoked', d.revoked_at is not null)
  from public.documents d
  where d.code = upper(btrim(p_code));
$$;

create or replace function public.company_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
  from public.settings s, jsonb_each(s.data) e
  where e.key in ('cin','address','phone','contact_person','founded','logo',
                  'founder_name','founder_role','founder_bio','founder_photo');
$$;

create or replace function public.submit_enquiry(
  p_kind text, p_name text, p_email text, p_phone text default null,
  p_college text default null, p_program text default null, p_message text default null, p_resume text default null
) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Simple flood protection.
  if (select count(*) from public.enquiries e where e.created_at > now() - interval '1 hour') >= 200
     or (select count(*) from public.enquiries e
         where lower(e.email) = lower(btrim(p_email)) and e.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'TOO_MANY';
  end if;
  insert into public.enquiries (kind, name, email, phone, college, program, message, resume_path)
  values (p_kind, btrim(p_name), btrim(p_email), nullif(btrim(p_phone),''), nullif(btrim(p_college),''),
          nullif(btrim(p_program),''), nullif(btrim(p_message),''),
          case when p_resume ~ '^new/[0-9a-f-]{36}\.(pdf|doc|docx)$' then p_resume end);
end $$;

-- ---------- Admin functions ----------

-- p_doc: details shared by everyone. p_people: [{"name":"..","email":"..","college":"..","grade":".."}]
-- Either every person is saved or nobody is.
create or replace function public.issue_documents(p_doc jsonb, p_people jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_type text := p_doc->>'doc_type';
  v_program text := btrim(p_doc->>'program');
  v_start date := (p_doc->>'start_date')::date;
  v_end date := (p_doc->>'end_date')::date;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_dupes text;
  person jsonb;
  row_out public.documents;
  result jsonb := '[]'::jsonb;
begin
  perform public.require_admin();
  if jsonb_typeof(p_people) is distinct from 'array' or jsonb_array_length(p_people) not between 1 and 200 then
    raise exception 'BAD_COUNT';
  end if;
  if v_type <> 'offer_letter' and v_end > v_today then
    raise exception 'NOT_FINISHED';
  end if;
  if not coalesce((p_doc->>'allow_duplicates')::boolean, false) then
    select string_agg(distinct d.person_name, ', ') into v_dupes
    from public.documents d
    join jsonb_array_elements(p_people) p on lower(btrim(p.value->>'name')) = lower(d.person_name)
    where d.doc_type = v_type and lower(d.program) = lower(v_program)
      and d.start_date = v_start and d.revoked_at is null;
    if v_dupes is not null then
      raise exception 'DUPLICATE: %', v_dupes;
    end if;
  end if;
  for person in select value from jsonb_array_elements(p_people) loop
    insert into public.documents (code, doc_type, award, person_name, email, college, program, mode,
      start_date, end_date, hours, grade, project, stipend, fee, issue_date, created_by)
    values (
      public.new_document_code(v_type, extract(year from v_today)::int), v_type,
      coalesce(nullif(p_doc->>'award',''), 'completion'),
      btrim(person->>'name'), nullif(btrim(person->>'email'),''), nullif(btrim(person->>'college'),''),
      v_program, p_doc->>'mode', v_start, v_end, nullif(p_doc->>'hours','')::numeric,
      nullif(btrim(person->>'grade'),''),
      coalesce(nullif(btrim(person->>'project'),''), nullif(btrim(p_doc->>'project'),'')), nullif(btrim(p_doc->>'stipend'),''), nullif(btrim(p_doc->>'fee'),''),
      v_today, auth.uid())
    returning * into row_out;
    result := result || jsonb_build_array(to_jsonb(row_out));
  end loop;
  return result;
end $$;

create or replace function public.list_documents(
  p_search text default '', p_type text default '', p_limit int default 50, p_offset int default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_q text := lower(btrim(coalesce(p_search,''))); result jsonb;
begin
  perform public.require_admin();
  with hits as (
    select d.* from public.documents d
    where (coalesce(p_type,'') = '' or d.doc_type = p_type)
      and (v_q = '' or strpos(lower(d.person_name || ' ' || d.code || ' ' || d.program || ' ' || coalesce(d.email,'')), v_q) > 0)
  ), page as (
    select * from hits order by created_at desc, id desc
    limit least(greatest(p_limit,1),200) offset greatest(p_offset,0)
  )
  select jsonb_build_object('total', (select count(*) from hits),
    'rows', coalesce((select jsonb_agg(to_jsonb(page) order by page.created_at desc, page.id desc) from page), '[]'::jsonb))
  into result;
  return result;
end $$;

create or replace function public.set_revoked(p_code text, p_revoked boolean, p_reason text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.documents d
  set revoked_at = case when p_revoked then now() end,
      revoke_reason = case when p_revoked then nullif(btrim(p_reason),'') end
  where d.code = p_code;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.delete_document(p_code text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  delete from public.documents where code = p_code;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.list_enquiries() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.done, q.created_at desc)
    from (select * from public.enquiries e order by e.done, e.created_at desc limit 300) q), '[]'::jsonb);
end $$;

create or replace function public.set_enquiry_done(p_id bigint, p_done boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.enquiries set done = p_done where id = p_id;
end $$;

create or replace function public.delete_enquiry(p_id bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  delete from public.enquiries where id = p_id;
end $$;

create or replace function public.get_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return (select s.data from public.settings s where s.id);
end $$;

create or replace function public.save_settings(p_data jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 2000000 then
    raise exception 'BAD_SETTINGS';
  end if;
  insert into public.settings (id, data) values (true, p_data)
  on conflict (id) do update set data = excluded.data;
end $$;

-- ---------- Who may call what ----------

revoke execute on function
  public.require_admin(), public.is_admin(), public.new_document_code(text,int),
  public.verify_document(text), public.company_info(),
  public.submit_enquiry(text,text,text,text,text,text,text,text),
  public.issue_documents(jsonb,jsonb), public.list_documents(text,text,int,int),
  public.set_revoked(text,boolean,text), public.delete_document(text), public.list_enquiries(),
  public.set_enquiry_done(bigint,boolean), public.delete_enquiry(bigint),
  public.get_settings(), public.save_settings(jsonb)
from public, anon, authenticated;

grant execute on function public.verify_document(text), public.company_info(),
  public.submit_enquiry(text,text,text,text,text,text,text,text) to anon, authenticated;

grant execute on function
  public.issue_documents(jsonb,jsonb), public.list_documents(text,text,int,int),
  public.set_revoked(text,boolean,text), public.delete_document(text), public.list_enquiries(),
  public.set_enquiry_done(bigint,boolean), public.delete_enquiry(bigint),
  public.get_settings(), public.save_settings(jsonb), public.is_admin()
to authenticated;

-- ---------- AI check allowance: 10 a day per visitor, plus a daily limit for the site ----------

create table if not exists public.ai_checks (
  day date not null, who text not null check (char_length(who) <= 32), used int not null default 0,
  primary key (day, who)
);
alter table public.ai_checks enable row level security;
revoke all on public.ai_checks from anon, authenticated;

create or replace function public.take_ai_check(p_who text, p_day_limit int) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Kolkata')::date; v_used int;
begin
  perform pg_advisory_xact_lock(724501);
  delete from public.ai_checks c where c.day < v_day - 7;
  if (select coalesce(sum(c.used),0) from public.ai_checks c where c.day = v_day) >= least(greatest(p_day_limit,0),1000) then
    return false;
  end if;
  insert into public.ai_checks as c (day, who, used) values (v_day, p_who, 1)
  on conflict (day, who) do update set used = c.used + 1 where c.used < 10
  returning c.used into v_used;
  return v_used is not null;
end $$;
revoke execute on function public.take_ai_check(text,int) from public, anon, authenticated;
grant execute on function public.take_ai_check(text,int) to anon, authenticated;

-- ---------- Resumes: anyone can send one, only admins can open them ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Applicants can send a resume" on storage.objects;
create policy "Applicants can send a resume" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'resumes' and name ~ '^new/[0-9a-f-]{36}\.(pdf|doc|docx)$');
drop policy if exists "Admins can open resumes" on storage.objects;
create policy "Admins can open resumes" on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and public.is_admin());
