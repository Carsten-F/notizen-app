-- Notizen: areas and notes; every row belongs to one user (RLS).

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);
create unique index areas_user_name on public.areas (user_id, lower(name));

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id uuid references public.areas on delete set null,
  text text not null check (length(btrim(text)) > 0),
  title text,
  importance smallint not null default 2 check (importance between 1 and 3),
  due_date date,
  lang text not null default 'de' check (lang in ('de', 'en')),
  sorted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_user_created on public.notes (user_id, created_at desc);
create index notes_area on public.notes (area_id);

alter table public.areas enable row level security;
alter table public.notes enable row level security;

do $$
declare t text;
begin
  foreach t in array array['areas', 'notes'] loop
    execute format('create policy "own rows select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

create trigger notes_touch before update on public.notes
for each row execute function public.touch_updated_at();
