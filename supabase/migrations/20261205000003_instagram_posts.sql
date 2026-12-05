-- Kasim Arts Instagram Reels & Posts Showcase Table, Grants & RLS
-- Idempotent migration: safe to re-run.

create table if not exists public.instagram_posts (
  id bigint generated always as identity primary key,
  title text,
  instagram_url text not null,
  embed_url text not null,
  media_type text not null default 'reel',
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'instagram_posts_url_nonempty'
      and conrelid = 'public.instagram_posts'::regclass
  ) then
    alter table public.instagram_posts
      add constraint instagram_posts_url_nonempty check (char_length(trim(instagram_url)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'instagram_posts_embed_nonempty'
      and conrelid = 'public.instagram_posts'::regclass
  ) then
    alter table public.instagram_posts
      add constraint instagram_posts_embed_nonempty check (char_length(trim(embed_url)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'instagram_posts_media_type_check'
      and conrelid = 'public.instagram_posts'::regclass
  ) then
    alter table public.instagram_posts
      add constraint instagram_posts_media_type_check check (media_type in ('reel', 'post'));
  end if;
end $$;

create index if not exists idx_instagram_posts_active_order
  on public.instagram_posts (display_order asc, id desc)
  where is_active = true;

drop trigger if exists trg_instagram_posts_updated_at on public.instagram_posts;
create trigger trg_instagram_posts_updated_at
  before update on public.instagram_posts
  for each row execute function public.set_updated_at();

-- Explicit Least-Privilege Grants
revoke all on table public.instagram_posts from public, anon, authenticated;
grant select on table public.instagram_posts to anon, authenticated;
grant insert, update, delete on table public.instagram_posts to authenticated;
grant usage, select on sequence public.instagram_posts_id_seq to authenticated;

-- Enable Row Level Security
alter table public.instagram_posts enable row level security;

drop policy if exists "Public can read active instagram posts" on public.instagram_posts;
create policy "Public can read active instagram posts"
  on public.instagram_posts
  for select
  to anon
  using (is_active = true);

drop policy if exists "Authenticated can read active instagram posts or admin all" on public.instagram_posts;
create policy "Authenticated can read active instagram posts or admin all"
  on public.instagram_posts
  for select
  to authenticated
  using (
    is_active = true
    or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

drop policy if exists "Admin can create instagram posts" on public.instagram_posts;
create policy "Admin can create instagram posts"
  on public.instagram_posts
  for insert
  to authenticated
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can update instagram posts" on public.instagram_posts;
create policy "Admin can update instagram posts"
  on public.instagram_posts
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete instagram posts" on public.instagram_posts;
create policy "Admin can delete instagram posts"
  on public.instagram_posts
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- Starter Kasim Arts Reels (seeded only when table is empty)
insert into public.instagram_posts (title, instagram_url, embed_url, media_type, display_order, is_active)
select v.title, v.instagram_url, v.embed_url, 'reel', v.display_order, true
from (
  values
    (
      'Rhythm of Heritage',
      'https://www.instagram.com/reel/Dd81Yo9JDpw/',
      'https://www.instagram.com/reel/Dd81Yo9JDpw/embed/',
      1
    ),
    (
      'A Legacy Since 1885',
      'https://www.instagram.com/reel/DXyhXpzSJMI/',
      'https://www.instagram.com/reel/DXyhXpzSJMI/embed/',
      2
    ),
    (
      'The Weaver''s Story',
      'https://www.instagram.com/reel/Dfj5pQdplBB/',
      'https://www.instagram.com/reel/Dfj5pQdplBB/embed/',
      3
    )
) as v(title, instagram_url, embed_url, display_order)
where not exists (select 1 from public.instagram_posts);
