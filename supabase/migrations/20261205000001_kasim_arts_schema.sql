-- Kasim Arts Database Schema, Grants, RLS Policies, Storage, and Starter Content
-- Idempotent migration: safe to re-run without duplicating data or failing on existing constraints.

-- ============================================================================
-- 1. Helper Trigger Function (SECURITY INVOKER, pinned search_path)
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. Contact Form Submissions (Home Page & Contact Page)
-- ============================================================================
create table if not exists public.contact_submissions (
  id bigint generated always as identity primary key,
  name text not null,
  company text,
  country text,
  email text not null,
  phone text,
  inquiry_type text,
  message text not null,
  source_page text not null default 'contact',
  language text not null default 'en',
  status text not null default 'new',
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'contact_submissions_name_nonempty'
      and conrelid = 'public.contact_submissions'::regclass
  ) then
    alter table public.contact_submissions
      add constraint contact_submissions_name_nonempty check (char_length(trim(name)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'contact_submissions_email_nonempty'
      and conrelid = 'public.contact_submissions'::regclass
  ) then
    alter table public.contact_submissions
      add constraint contact_submissions_email_nonempty check (char_length(trim(email)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'contact_submissions_message_nonempty'
      and conrelid = 'public.contact_submissions'::regclass
  ) then
    alter table public.contact_submissions
      add constraint contact_submissions_message_nonempty check (char_length(trim(message)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'contact_submissions_source_page_check'
      and conrelid = 'public.contact_submissions'::regclass
  ) then
    alter table public.contact_submissions
      add constraint contact_submissions_source_page_check
      check (source_page in ('home', 'contact', 'connect', 'other'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'contact_submissions_status_check'
      and conrelid = 'public.contact_submissions'::regclass
  ) then
    alter table public.contact_submissions
      add constraint contact_submissions_status_check
      check (status in ('new', 'read', 'replied', 'archived'));
  end if;
end $$;

create index if not exists idx_contact_submissions_created_at
  on public.contact_submissions (created_at desc);

create index if not exists idx_contact_submissions_status
  on public.contact_submissions (status);

drop trigger if exists trg_contact_submissions_updated_at on public.contact_submissions;
create trigger trg_contact_submissions_updated_at
  before update on public.contact_submissions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. Blogs / Heritage Journal
-- ============================================================================
create table if not exists public.blogs (
  id bigint generated always as identity primary key,
  title text not null,
  slug text not null unique,
  excerpt text,
  content text not null,
  cover_image text,
  category text not null default 'Heritage',
  author text not null default 'Kasim Arts Editorial',
  read_time_minutes integer not null default 4,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'blogs_title_nonempty'
      and conrelid = 'public.blogs'::regclass
  ) then
    alter table public.blogs
      add constraint blogs_title_nonempty check (char_length(trim(title)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'blogs_slug_nonempty'
      and conrelid = 'public.blogs'::regclass
  ) then
    alter table public.blogs
      add constraint blogs_slug_nonempty check (char_length(trim(slug)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'blogs_content_nonempty'
      and conrelid = 'public.blogs'::regclass
  ) then
    alter table public.blogs
      add constraint blogs_content_nonempty check (char_length(trim(content)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'blogs_read_time_positive'
      and conrelid = 'public.blogs'::regclass
  ) then
    alter table public.blogs
      add constraint blogs_read_time_positive check (read_time_minutes > 0);
  end if;
end $$;

create index if not exists idx_blogs_published_at
  on public.blogs (published_at desc)
  where is_published = true;

create index if not exists idx_blogs_category
  on public.blogs (category);

drop trigger if exists trg_blogs_updated_at on public.blogs;
create trigger trg_blogs_updated_at
  before update on public.blogs
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. FAQs (Dynamic Website Accordion Managed from /admin)
-- ============================================================================
create table if not exists public.faqs (
  id bigint generated always as identity primary key,
  question text not null,
  answer text not null,
  category text not null default 'General',
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'faqs_question_nonempty'
      and conrelid = 'public.faqs'::regclass
  ) then
    alter table public.faqs
      add constraint faqs_question_nonempty check (char_length(trim(question)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'faqs_answer_nonempty'
      and conrelid = 'public.faqs'::regclass
  ) then
    alter table public.faqs
      add constraint faqs_answer_nonempty check (char_length(trim(answer)) > 0);
  end if;
end $$;

create index if not exists idx_faqs_active_order
  on public.faqs (display_order asc, id asc)
  where is_active = true;

drop trigger if exists trg_faqs_updated_at on public.faqs;
create trigger trg_faqs_updated_at
  before update on public.faqs
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. Visitor Logs (Compact Location & Page Analytics)
-- ============================================================================
create table if not exists public.visitor_logs (
  id bigint generated always as identity primary key,
  session_id text not null,
  page_path text not null,
  referrer text,
  country text,
  country_code text,
  region text,
  city text,
  timezone text,
  device_type text,
  browser text,
  language text,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'visitor_logs_session_nonempty'
      and conrelid = 'public.visitor_logs'::regclass
  ) then
    alter table public.visitor_logs
      add constraint visitor_logs_session_nonempty check (char_length(trim(session_id)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'visitor_logs_path_nonempty'
      and conrelid = 'public.visitor_logs'::regclass
  ) then
    alter table public.visitor_logs
      add constraint visitor_logs_path_nonempty check (char_length(trim(page_path)) > 0);
  end if;
end $$;

create index if not exists idx_visitor_logs_created_at
  on public.visitor_logs (created_at desc);

create index if not exists idx_visitor_logs_country
  on public.visitor_logs (country);

-- ============================================================================
-- 6. Explicit Data API Role Grants (Principle of Least Privilege)
-- ============================================================================
grant usage on schema public to anon, authenticated;

-- contact_submissions: public can submit (INSERT only); authenticated admin manages
revoke all on table public.contact_submissions from public, anon, authenticated;
grant insert on table public.contact_submissions to anon, authenticated;
grant select, update, delete on table public.contact_submissions to authenticated;
grant usage, select on sequence public.contact_submissions_id_seq to anon, authenticated;

-- blogs: public can read published; authenticated admin manages
revoke all on table public.blogs from public, anon, authenticated;
grant select on table public.blogs to anon, authenticated;
grant insert, update, delete on table public.blogs to authenticated;
grant usage, select on sequence public.blogs_id_seq to authenticated;

-- faqs: public can read active; authenticated admin manages
revoke all on table public.faqs from public, anon, authenticated;
grant select on table public.faqs to anon, authenticated;
grant insert, update, delete on table public.faqs to authenticated;
grant usage, select on sequence public.faqs_id_seq to authenticated;

-- visitor_logs: public can log visits (INSERT only); authenticated admin reads/clears
revoke all on table public.visitor_logs from public, anon, authenticated;
grant insert on table public.visitor_logs to anon, authenticated;
grant select, delete on table public.visitor_logs to authenticated;
grant usage, select on sequence public.visitor_logs_id_seq to anon, authenticated;

-- ============================================================================
-- 7. Row Level Security (RLS) Policies
-- ============================================================================
alter table public.contact_submissions enable row level security;
alter table public.blogs enable row level security;
alter table public.faqs enable row level security;
alter table public.visitor_logs enable row level security;

-- ---- contact_submissions policies ----
drop policy if exists "Anyone can submit contact inquiry" on public.contact_submissions;
create policy "Anyone can submit contact inquiry"
  on public.contact_submissions
  for insert
  to anon, authenticated
  with check (
    char_length(trim(name)) > 0
    and char_length(trim(email)) > 0
    and char_length(trim(message)) > 0
  );

drop policy if exists "Admin can view all contact inquiries" on public.contact_submissions;
create policy "Admin can view all contact inquiries"
  on public.contact_submissions
  for select
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can update contact inquiries" on public.contact_submissions;
create policy "Admin can update contact inquiries"
  on public.contact_submissions
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete contact inquiries" on public.contact_submissions;
create policy "Admin can delete contact inquiries"
  on public.contact_submissions
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- ---- blogs policies ----
drop policy if exists "Public can read published blogs" on public.blogs;
create policy "Public can read published blogs"
  on public.blogs
  for select
  to anon
  using (is_published = true);

drop policy if exists "Authenticated can read published blogs or admin all" on public.blogs;
create policy "Authenticated can read published blogs or admin all"
  on public.blogs
  for select
  to authenticated
  using (
    is_published = true
    or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

drop policy if exists "Admin can create blogs" on public.blogs;
create policy "Admin can create blogs"
  on public.blogs
  for insert
  to authenticated
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can update blogs" on public.blogs;
create policy "Admin can update blogs"
  on public.blogs
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete blogs" on public.blogs;
create policy "Admin can delete blogs"
  on public.blogs
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- ---- faqs policies ----
drop policy if exists "Public can read active faqs" on public.faqs;
create policy "Public can read active faqs"
  on public.faqs
  for select
  to anon
  using (is_active = true);

drop policy if exists "Authenticated can read active faqs or admin all" on public.faqs;
create policy "Authenticated can read active faqs or admin all"
  on public.faqs
  for select
  to authenticated
  using (
    is_active = true
    or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

drop policy if exists "Admin can create faqs" on public.faqs;
create policy "Admin can create faqs"
  on public.faqs
  for insert
  to authenticated
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can update faqs" on public.faqs;
create policy "Admin can update faqs"
  on public.faqs
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete faqs" on public.faqs;
create policy "Admin can delete faqs"
  on public.faqs
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- ---- visitor_logs policies ----
drop policy if exists "Anyone can record website visit" on public.visitor_logs;
create policy "Anyone can record website visit"
  on public.visitor_logs
  for insert
  to anon, authenticated
  with check (
    char_length(trim(session_id)) > 0
    and char_length(trim(page_path)) > 0
  );

drop policy if exists "Admin can view visitor logs" on public.visitor_logs;
create policy "Admin can view visitor logs"
  on public.visitor_logs
  for select
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

drop policy if exists "Admin can delete visitor logs" on public.visitor_logs;
create policy "Admin can delete visitor logs"
  on public.visitor_logs
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- ============================================================================
-- 8. Storage Bucket for Blog Cover Images
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-images',
  'blog-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "Public can view blog images" on storage.objects;
create policy "Public can view blog images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'blog-images');

drop policy if exists "Admin can upload blog images" on storage.objects;
create policy "Admin can upload blog images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'blog-images'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

drop policy if exists "Admin can update blog images" on storage.objects;
create policy "Admin can update blog images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'blog-images'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  )
  with check (
    bucket_id = 'blog-images'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

drop policy if exists "Admin can delete blog images" on storage.objects;
create policy "Admin can delete blog images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'blog-images'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

-- ============================================================================
-- 9. Starter Content (Only seeded when tables are empty)
-- ============================================================================
insert into public.faqs (question, answer, category, display_order, is_active)
select v.question, v.answer, v.category, v.display_order, true
from (
  values
    (
      'What is the Minimum Order Quantity (MOQ) for wholesale B2B orders?',
      'For our standard in-stock Banarasi silk, organza, chiffon, and brocade collections, our wholesale MOQ starts at 10 pieces or 30 meters per colorway. For bespoke custom-woven private label designs, the MOQ depends on motif complexity and yarn composition — contact our Varanasi team for a tailored quotation.',
      'Wholesale & MOQ',
      1
    ),
    (
      'Do you manufacture custom designs and private label collections?',
      'Yes. We work closely with international fashion houses, luxury bridal labels, and retail chains to develop exclusive weaves with strict IP protection. Using computerized graphing and electronic jacquards alongside master Karigars, we translate your moodboards into woven samples before bulk production.',
      'Custom Manufacturing',
      2
    ),
    (
      'Do you ship Banarasi textiles internationally?',
      'Yes, Kasim Arts exports globally across Europe, North America, the Middle East, and Asia. We partner with reliable international air and freight couriers, providing complete export documentation, quality inspection certificates, and tracked door-to-door B2B delivery.',
      'Global Shipping',
      3
    ),
    (
      'How do you verify the authenticity and quality of your silk and zari?',
      'Every batch undergoes multi-stage inspection at our Pilikothi, Varanasi headquarters — from raw mulberry, tussar, and linen yarn testing to zari purity verification and final finishing checks. Authentic pure silk lines are crafted to meet traditional Indian handloom standards.',
      'Quality & Craft',
      4
    ),
    (
      'Can we request fabric swatches or sample sarees before placing a bulk order?',
      'Absolutely. Verified retail buyers and designers can order curated swatch books or sample pieces to evaluate drape, weave density, dye fastness, and finish before confirming bulk wholesale orders.',
      'Samples & Orders',
      5
    ),
    (
      'What is the typical production lead time for bulk and custom orders?',
      'Ready-to-ship catalog fabrics dispatch within 5–7 business days. Custom dyed or woven production runs typically require 3–6 weeks depending on handloom intricacy and volume, with milestone updates provided throughout weaving.',
      'Production Timeline',
      6
    )
) as v(question, answer, category, display_order)
where not exists (select 1 from public.faqs);

insert into public.blogs (title, slug, excerpt, content, category, author, read_time_minutes, is_published, published_at)
select v.title, v.slug, v.excerpt, v.content, v.category, v.author, v.read_time_minutes, true, v.published_at
from (
  values
    (
      'Inside the Pit Looms of Varanasi: Over 140 Years of Banarasi Mastery',
      'inside-the-pit-looms-of-varanasi',
      'Discover how four generations of master Karigars at Kasim Arts preserve intricate Kadwa and Katan silk traditions while serving modern global fashion houses.',
      E'Since 1885, the rhythmic clatter of wooden shuttles in Pilikothi, Varanasi has been the heartbeat of Kasim Arts. Founded by Sheikh Kasim, our textile house was built on a simple yet enduring principle: authentic handloom artistry deserves a stage across the world.\n\nUnlike power-loomed imitations, a true Banarasi handloom weave is a slow collaboration between designer, grapher, dyer, and weaver. Each motif — whether Mughal floral jaals, delicate butis, or Tibetan Gyashar brocades — begins as a painstakingly plotted design graph before thousands of silk warp threads are meticulously aligned on the loom.\n\nToday, Kasim Arts bridges heritage and scale. By combining computerized design simulation and electronic jacquards with generational hand-weaving expertise, we empower global retail chains and bespoke bridal labels to bring museum-grade Indian textiles into contemporary collections without compromising artisan welfare or provenance.',
      'Heritage',
      'Kasim Arts Editorial',
      4,
      now() - interval '6 days'
    ),
    (
      'A B2B Buyer''s Guide to Banarasi Fabrics: Katan Silk, Organza, Tussar & Brocade',
      'b2b-buyers-guide-banarasi-fabrics',
      'Choosing the right Banarasi weave for bridal, couture, or resort collections? Here is a practical breakdown of yarn weights, drape, and wholesale applications.',
      E'For international buyers and private-label designers sourcing from Varanasi, understanding the distinct character of each Banarasi fabric unlocks both aesthetic excellence and commercial versatility.\n\n1. Pure Katan Silk: Woven from twisted mulberry silk filaments, Katan offers a crisp, luminous sheen and structured drape ideal for heritage bridal sarees, lehengas, and statement eveningwear.\n\n2. Silk Organza (Kora): Feather-light yet architectural, Banarasi organza pairs sheer translucency with delicate silver or antique gold zari motifs — a perennial favorite for contemporary resort and summer couture lines.\n\n3. Tussar & Spun Silk: Celebrated for its rich organic texture and natural golden undertone, Tussar brings artisanal depth to tailored jackets, drapery, and high-end occasionwear.\n\n4. Tibetan Brocade (Gyashar & Gyanta): One of Kasim Arts'' signature specialties, woven with rich symbolic motifs and dense metallic lustre for ceremonial garments, luxury interiors, and global collectors.\n\nLooking for curated swatches for your upcoming season? Reach out through our Contact page to request a tailored wholesale sample kit.',
      'B2B Guide',
      'Kasim Arts Editorial',
      5,
      now() - interval '2 days'
    )
) as v(title, slug, excerpt, content, category, author, read_time_minutes, published_at)
where not exists (select 1 from public.blogs);
