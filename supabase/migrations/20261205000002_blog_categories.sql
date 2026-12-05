-- Kasim Arts Blog Categories Table, Grants, RLS Policies, and Starter Categories
-- Idempotent migration: safe to re-run.

create table if not exists public.blog_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'blog_categories_name_nonempty'
      and conrelid = 'public.blog_categories'::regclass
  ) then
    alter table public.blog_categories
      add constraint blog_categories_name_nonempty check (char_length(trim(name)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'blog_categories_slug_nonempty'
      and conrelid = 'public.blog_categories'::regclass
  ) then
    alter table public.blog_categories
      add constraint blog_categories_slug_nonempty check (char_length(trim(slug)) > 0);
  end if;
end $$;

create index if not exists idx_blog_categories_order
  on public.blog_categories (display_order asc, name asc);

-- Explicit Data API Role Grants (Principle of Least Privilege)
revoke all on table public.blog_categories from public, anon, authenticated;
grant select on table public.blog_categories to anon, authenticated;
grant insert, update, delete on table public.blog_categories to authenticated;
grant usage, select on sequence public.blog_categories_id_seq to authenticated;

-- Enable Row Level Security
alter table public.blog_categories enable row level security;

drop policy if exists "Public can read blog categories" on public.blog_categories;
create policy "Public can read blog categories"
  on public.blog_categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin can create blog categories" on public.blog_categories;
create policy "Admin can create blog categories"
  on public.blog_categories
  for insert
  to authenticated
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can update blog categories" on public.blog_categories;
create policy "Admin can update blog categories"
  on public.blog_categories
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete blog categories" on public.blog_categories;
create policy "Admin can delete blog categories"
  on public.blog_categories
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- Starter categories + sync any existing categories already present in public.blogs
insert into public.blog_categories (name, slug, display_order)
values
  ('Heritage', 'heritage', 1),
  ('B2B Guide', 'b2b-guide', 2),
  ('Craftsmanship', 'craftsmanship', 3),
  ('Collections', 'collections', 4),
  ('Exports', 'exports', 5),
  ('News', 'news', 6)
on conflict (slug) do nothing;

insert into public.blog_categories (name, slug, display_order)
select distinct
  trim(category) as name,
  trim(both '-' from regexp_replace(lower(trim(category)), '[^a-z0-9]+', '-', 'g')) as slug,
  50 as display_order
from public.blogs
where category is not null and char_length(trim(category)) > 0
on conflict (slug) do nothing;
