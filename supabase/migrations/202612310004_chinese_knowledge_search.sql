-- Allow multi-term OR search so Traditional Chinese bigram retrieval works.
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
        or exists (
          select 1
          from regexp_split_to_table(search_query, '\s+OR\s+') as term
          where length(trim(term))>0
            and (d.title ilike '%'||trim(term)||'%'
              or d.excerpt ilike '%'||trim(term)||'%'
              or d.content ilike '%'||trim(term)||'%')
        ))
 order by rank desc,d.fetched_at desc
 limit greatest(1,least(coalesce(match_count,10),50));
$$;
revoke all on function public.search_knowledge_documents(uuid,text,integer) from public,anon;
grant execute on function public.search_knowledge_documents(uuid,text,integer) to authenticated;
