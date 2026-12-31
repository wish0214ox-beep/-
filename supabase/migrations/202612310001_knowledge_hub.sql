-- MyAI Cloud Knowledge Hub
create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.knowledge_sources (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 url text not null, normalized_url text not null, title text not null default '',
 source_type text not null default 'auto' check(source_type in ('auto','rss','sitemap','page')),
 active boolean not null default true,
 poll_interval_minutes integer not null default 5 check(poll_interval_minutes between 5 and 1440),
 last_fetched_at timestamptz, next_fetch_at timestamptz not null default now(),
 last_status text not null default 'pending', last_error text, etag text, last_modified text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_id,normalized_url)
);
create table if not exists public.knowledge_documents (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 source_id uuid references public.knowledge_sources(id) on delete cascade,
 canonical_url text not null, url text not null, title text not null default '',
 excerpt text not null default '', content text not null default '', content_hash text not null,
 language text, visibility text not null default 'private' check(visibility in ('private','public')),
 published_at timestamptz, fetched_at timestamptz not null default now(),
 metadata jsonb not null default '{}'::jsonb,
 search_vector tsvector generated always as (
  setweight(to_tsvector('simple',coalesce(title,'')),'A') ||
  setweight(to_tsvector('simple',coalesce(excerpt,'')),'B') ||
  setweight(to_tsvector('simple',coalesce(content,'')),'C')
 ) stored,
 embedding extensions.vector(1536),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_id,canonical_url)
);
create table if not exists public.knowledge_ingest_runs (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 source_id uuid references public.knowledge_sources(id) on delete set null,
 status text not null default 'running' check(status in ('running','success','partial','failed')),
 pages_seen integer not null default 0, documents_added integer not null default 0,
 documents_updated integer not null default 0, error_message text,
 started_at timestamptz not null default now(), finished_at timestamptz
);
create index if not exists knowledge_sources_due_idx on public.knowledge_sources(active,next_fetch_at) where active=true;
create index if not exists knowledge_sources_owner_idx on public.knowledge_sources(owner_id,created_at desc);
create index if not exists knowledge_documents_owner_idx on public.knowledge_documents(owner_id,fetched_at desc);
create index if not exists knowledge_documents_search_idx on public.knowledge_documents using gin(search_vector);
create index if not exists knowledge_documents_title_trgm_idx on public.knowledge_documents using gin(title extensions.gin_trgm_ops);
create index if not exists knowledge_documents_excerpt_trgm_idx on public.knowledge_documents using gin(excerpt extensions.gin_trgm_ops);
create index if not exists knowledge_documents_embedding_idx on public.knowledge_documents using hnsw (embedding extensions.vector_cosine_ops) where embedding is not null;
create index if not exists knowledge_ingest_runs_owner_idx on public.knowledge_ingest_runs(owner_id,started_at desc);

alter table public.knowledge_sources enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_ingest_runs enable row level security;
drop policy if exists "Owners manage their knowledge sources" on public.knowledge_sources;
create policy "Owners manage their knowledge sources" on public.knowledge_sources for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "Owners and everyone read public knowledge" on public.knowledge_documents;
create policy "Owners and everyone read public knowledge" on public.knowledge_documents for select using(owner_id=auth.uid() or visibility='public');
drop policy if exists "Owners insert their knowledge documents" on public.knowledge_documents;
create policy "Owners insert their knowledge documents" on public.knowledge_documents for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists "Owners update their knowledge documents" on public.knowledge_documents;
create policy "Owners update their knowledge documents" on public.knowledge_documents for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "Owners delete their knowledge documents" on public.knowledge_documents;
create policy "Owners delete their knowledge documents" on public.knowledge_documents for delete to authenticated using(owner_id=auth.uid());
drop policy if exists "Owners read their ingest runs" on public.knowledge_ingest_runs;
create policy "Owners read their ingest runs" on public.knowledge_ingest_runs for select to authenticated using(owner_id=auth.uid());

grant select on public.knowledge_documents to anon,authenticated;
grant select,insert,update,delete on public.knowledge_sources to authenticated;
grant select on public.knowledge_ingest_runs to authenticated;

create or replace function public.search_knowledge_documents(p_owner_id uuid, search_query text, match_count integer default 10)
returns table(document_id uuid,source_id uuid,title text,url text,excerpt text,published_at timestamptz,fetched_at timestamptz,rank real)
language sql stable security definer set search_path=public,extensions
as $$
 select d.id,d.source_id,d.title,d.url,d.excerpt,d.published_at,d.fetched_at,
        ts_rank_cd(d.search_vector,websearch_to_tsquery('simple',coalesce(search_query,''))) as rank
 from public.knowledge_documents d
 where (auth.role()='service_role' or p_owner_id=auth.uid())
   and (d.owner_id=p_owner_id or d.visibility='public')
   and length(trim(coalesce(search_query,'')))>0
   and (d.search_vector @@ websearch_to_tsquery('simple',search_query)
        or d.title ilike '%' || search_query || '%'
        or d.excerpt ilike '%' || search_query || '%'
        or d.content ilike '%' || search_query || '%')
 order by rank desc,d.fetched_at desc
 limit greatest(1,least(coalesce(match_count,10),50));
$$;
revoke all on function public.search_knowledge_documents(uuid,text,integer) from public;
grant execute on function public.search_knowledge_documents(uuid,text,integer) to authenticated,service_role;

create or replace function public.verify_knowledge_cron_secret(provided_secret text)
returns boolean language sql stable security definer set search_path=public,vault
as $$ select coalesce((select decrypted_secret=provided_secret from vault.decrypted_secrets where name='knowledge_cron_token' limit 1),false); $$;
revoke all on function public.verify_knowledge_cron_secret(text) from public,anon,authenticated;
grant execute on function public.verify_knowledge_cron_secret(text) to service_role;

comment on table public.knowledge_sources is 'User-owned public-web feeds, sitemaps and pages tracked by MyAI Knowledge Hub.';
comment on table public.knowledge_documents is 'Extracted public-web knowledge, private by default; public visibility enables later sharing.';
comment on column public.knowledge_documents.embedding is 'Reserved for semantic embeddings; full-text search works without an embedding provider.';
