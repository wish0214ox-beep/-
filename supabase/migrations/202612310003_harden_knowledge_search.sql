-- Harden search function and remove SECURITY DEFINER from user-callable RPC.
create or replace function public.search_knowledge_documents(
 p_owner_id uuid, search_query text, match_count integer default 10
)
returns table(document_id uuid,source_id uuid,title text,url text,excerpt text,published_at timestamptz,fetched_at timestamptz,rank real)
language sql stable security invoker set search_path=public,extensions
as $$
 select d.id,d.source_id,d.title,d.url,d.excerpt,d.published_at,d.fetched_at,
        ts_rank_cd(d.search_vector,websearch_to_tsquery('simple',coalesce(search_query,''))) as rank
 from public.knowledge_documents d
 where p_owner_id=(select auth.uid())
   and (d.owner_id=p_owner_id or d.visibility='public')
   and length(trim(coalesce(search_query,'')))>0
   and (d.search_vector @@ websearch_to_tsquery('simple',search_query)
        or d.title ilike '%'||search_query||'%'
        or d.excerpt ilike '%'||search_query||'%'
        or d.content ilike '%'||search_query||'%')
 order by rank desc,d.fetched_at desc
 limit greatest(1,least(coalesce(match_count,10),50));
$$;
revoke all on function public.search_knowledge_documents(uuid,text,integer) from public,anon;
grant execute on function public.search_knowledge_documents(uuid,text,integer) to authenticated;

drop policy if exists "Owners manage their knowledge sources" on public.knowledge_sources;
create policy "Owners manage their knowledge sources" on public.knowledge_sources for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owners and everyone read public knowledge" on public.knowledge_documents;
create policy "Owners and everyone read public knowledge" on public.knowledge_documents for select
 using(owner_id=(select auth.uid()) or visibility='public');
drop policy if exists "Owners insert their knowledge documents" on public.knowledge_documents;
create policy "Owners insert their knowledge documents" on public.knowledge_documents for insert to authenticated
 with check(owner_id=(select auth.uid()));
drop policy if exists "Owners update their knowledge documents" on public.knowledge_documents;
create policy "Owners update their knowledge documents" on public.knowledge_documents for update to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owners delete their knowledge documents" on public.knowledge_documents;
create policy "Owners delete their knowledge documents" on public.knowledge_documents for delete to authenticated
 using(owner_id=(select auth.uid()));
drop policy if exists "Owners read their ingest runs" on public.knowledge_ingest_runs;
create policy "Owners read their ingest runs" on public.knowledge_ingest_runs for select to authenticated
 using(owner_id=(select auth.uid()));
