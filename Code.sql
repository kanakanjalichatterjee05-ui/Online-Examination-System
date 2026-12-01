create table public.exam_records (
  attempt_id text primary key,
  candidate_name text not null,
  candidate_email text not null,
  institution text not null,
  course text not null,
  exam_name text not null,
  started_at timestamptz not null,
  submitted_at timestamptz not null,
  time_taken_seconds integer not null,
  total_questions integer not null,
  correct_answers integer not null,
  incorrect_answers integer not null,
  unanswered_questions integer not null,
  percentage numeric(5,2) not null,
  passed boolean not null,
  certificate_id text unique,
  checksum text,
  created_at timestamptz not null default now()
);

-- Turn on Row Level Security (RLS)
alter table public.exam_records enable row level security;

-- The public website may ADD records, but there is NO select policy,
-- so nobody can read or list candidate records through the public key.
create policy "Website can add records"
  on public.exam_records for insert to anon
  with check (true);

-- Public verification: returns only a few safe fields for ONE certificate ID.
create or replace function public.verify_certificate(p_certificate_id text)
returns table (candidate_name text, institution text, exam_name text,
               percentage numeric, submitted_at timestamptz)
language sql security definer set search_path = public
as $$
  select r.candidate_name, r.institution, r.exam_name, r.percentage, r.submitted_at
  from public.exam_records r
  where r.certificate_id = upper(p_certificate_id) and r.passed = true;
$$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon;
