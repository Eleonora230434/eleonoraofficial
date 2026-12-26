-- ÉLEÓNÓRA website: schema and security policies
-- Project URL: https://gfibzjurpeiibruxpxtc.supabase.co
-- Admin user UID is restricted to the account created for the artist.

create extension if not exists pgcrypto;

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  cover_url text,
  published boolean not null default false,
  sort_order integer not null default 1,
  links jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  title text not null,
  audio_url text not null,
  published boolean not null default false,
  sort_order integer not null default 1,
  links jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.albums add column if not exists description text default '';
alter table public.albums add column if not exists cover_url text;
alter table public.albums add column if not exists published boolean not null default false;
alter table public.albums add column if not exists sort_order integer not null default 1;
alter table public.albums add column if not exists links jsonb not null default '{}'::jsonb;
alter table public.albums add column if not exists created_at timestamptz not null default now();
alter table public.tracks add column if not exists published boolean not null default false;
alter table public.tracks add column if not exists sort_order integer not null default 1;
alter table public.tracks add column if not exists links jsonb not null default '{}'::jsonb;
alter table public.tracks add column if not exists created_at timestamptz not null default now();
alter table public.news add column if not exists published boolean not null default false;
alter table public.news add column if not exists created_at timestamptz not null default now();

alter table public.albums enable row level security;
alter table public.tracks enable row level security;
alter table public.news enable row level security;

drop policy if exists "public_read_published_albums" on public.albums;
create policy "public_read_published_albums" on public.albums for select to anon, authenticated using (published = true or auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
drop policy if exists "admin_manage_albums" on public.albums;
create policy "admin_manage_albums" on public.albums for all to authenticated using (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid) with check (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);

drop policy if exists "public_read_published_tracks" on public.tracks;
create policy "public_read_published_tracks" on public.tracks for select to anon, authenticated using (published = true or auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
drop policy if exists "admin_manage_tracks" on public.tracks;
create policy "admin_manage_tracks" on public.tracks for all to authenticated using (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid) with check (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);

drop policy if exists "public_read_published_news" on public.news;
create policy "public_read_published_news" on public.news for select to anon, authenticated using (published = true or auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
drop policy if exists "admin_manage_news" on public.news;
create policy "admin_manage_news" on public.news for all to authenticated using (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid) with check (auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);

-- Storage: public URLs can play audio; only the designated admin can upload, replace or delete.
drop policy if exists "admin_music_upload" on storage.objects;
create policy "admin_music_upload" on storage.objects for insert to authenticated with check (bucket_id = 'music' and auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
drop policy if exists "admin_music_update" on storage.objects;
create policy "admin_music_update" on storage.objects for update to authenticated using (bucket_id = 'music' and auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid) with check (bucket_id = 'music' and auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
drop policy if exists "admin_music_delete" on storage.objects;
create policy "admin_music_delete" on storage.objects for delete to authenticated using (bucket_id = 'music' and auth.uid() = '15c97f03-86a7-4cbd-bf05-c2999e872336'::uuid);
