-- RECOURSE · Supabase schema (optional — app runs fully without it)
-- Run in the Supabase SQL editor, then fill the three SUPABASE_ vars
-- in .env.local. Storage bucket name comes from config/app.config.ts.

create table if not exists cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  insurer text,
  language text default 'en',
  letter_text text,
  analysis jsonb,
  transcript jsonb default '[]'::jsonb,
  outcome jsonb,
  created_at timestamptz default now()
);

alter table cases enable row level security;

create policy "own cases" on cases
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket for uploaded letters/policies
insert into storage.buckets (id, name, public)
values ('case-documents', 'case-documents', false)
on conflict (id) do nothing;

create policy "own documents" on storage.objects
  for all using (bucket_id = 'case-documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'case-documents' and (storage.foldername(name))[1] = auth.uid()::text);
