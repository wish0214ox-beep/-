-- Public community knowledge search. Existing documents remain private by default.
create or replace function public.search_public_knowledge_documents(
  search_query text,
  match_count integer default 10
)
returns table(
  document_id uuid,
  title text,
  url text,
  excerpt text,
  published_at timestamptz,
  fetched_at timestamptz,
  metadata jsonb,
  rank real
)
language sql
stable
security invoker
set search_path=pg_catalog,public,extensions
as $$
  select d.id, d.title, d.url, d.excerpt, d.published_at, d.fetched_at, d.metadata,
    ts_rank_cd(d.search_vector, websearch_to_tsquery('simple', coalesce(search_query,''))) as rank
  from public.knowledge_documents d
  where d.visibility = 'public'
    and length(trim(coalesce(search_query,''))) > 0
    and (
      d.search_vector @@ websearch_to_tsquery('simple', search_query)
      or d.title ilike '%' || search_query || '%'
      or d.excerpt ilike '%' || search_query || '%'
      or d.content ilike '%' || search_query || '%'
    )
  order by rank desc, d.fetched_at desc
  limit greatest(1, least(coalesce(match_count,10),30));
$$;
revoke all on function public.search_public_knowledge_documents(text,integer) from public;
grant execute on function public.search_public_knowledge_documents(text,integer) to anon, authenticated;
