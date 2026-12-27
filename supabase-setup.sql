create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  created_at timestamptz not null default now(),
  constraint folders_user_id_id_unique unique (user_id, id)
);

create unique index if not exists folders_user_name_unique
  on public.folders (user_id, lower(name));

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  folder_id uuid,
  storage_path text not null unique,
  cover_path text,
  file_size bigint not null check (file_size >= 0),
  content_type text not null,
  created_at timestamptz not null default now(),
  constraint songs_folder_owner_foreign_key
    foreign key (user_id, folder_id)
    references public.folders (user_id, id)
    on delete set null (folder_id)
);

create index if not exists songs_user_created_at_idx
  on public.songs (user_id, created_at desc);

alter table public.songs add column if not exists cover_path text;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_cover_path text
);

alter table public.folders enable row level security;
alter table public.songs enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "Users can read their folders" on public.folders;
create policy "Users can read their folders"
  on public.folders for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their folders" on public.folders;
create policy "Users can create their folders"
  on public.folders for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can rename their folders" on public.folders;
create policy "Users can rename their folders"
  on public.folders for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their folders" on public.folders;
create policy "Users can delete their folders"
  on public.folders for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can read their songs" on public.songs;
create policy "Users can read their songs"
  on public.songs for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their songs" on public.songs;
create policy "Users can create their songs"
  on public.songs for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their songs" on public.songs;
create policy "Users can update their songs"
  on public.songs for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their songs" on public.songs;
create policy "Users can delete their songs"
  on public.songs for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can read their settings" on public.user_settings;
create policy "Users can read their settings"
  on public.user_settings for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their settings" on public.user_settings;
create policy "Users can create their settings"
  on public.user_settings for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their settings" on public.user_settings;
create policy "Users can update their settings"
  on public.user_settings for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('lucky-notes', 'lucky-notes', false, 52428800)
on conflict (id) do update
set public = false, file_size_limit = 52428800;

drop policy if exists "Users can read their song files" on storage.objects;
create policy "Users can read their song files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'lucky-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload their song files" on storage.objects;
create policy "Users can upload their song files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lucky-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their song files" on storage.objects;
create policy "Users can delete their song files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'lucky-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function public.enforce_lucky_notes_folder_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  if (
    select count(*)
    from public.folders
    where user_id = new.user_id and id <> new.id
  ) >= 6 then
    raise exception 'A maximum of six folders is allowed per account.';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_lucky_notes_folder_limit on public.folders;
create trigger enforce_lucky_notes_folder_limit
  before insert or update of user_id on public.folders
  for each row execute function public.enforce_lucky_notes_folder_limit();
