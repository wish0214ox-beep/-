-- Server-side per-user rate limiting for knowledge-hub.
create table if not exists public.knowledge_rate_limits (
  subject text not null,
  bucket text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(subject,bucket)
);
alter table public.knowledge_rate_limits enable row level security;
revoke all on public.knowledge_rate_limits from public, anon, authenticated;
grant all on public.knowledge_rate_limits to service_role;

create or replace function public.consume_knowledge_rate_limit(
  p_subject text,
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_count integer;
begin
  if p_subject is null or length(p_subject) = 0
     or p_bucket not in ('api','sync')
     or p_limit < 1 or p_limit > 1000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    return false;
  end if;

  insert into public.knowledge_rate_limits
    (subject,bucket,window_started_at,request_count,updated_at)
  values
    (p_subject,p_bucket,now(),1,now())
  on conflict (subject,bucket) do update
    set request_count = case
          when public.knowledge_rate_limits.window_started_at
               <= now() - make_interval(secs => p_window_seconds)
            then 1
          else public.knowledge_rate_limits.request_count + 1
        end,
        window_started_at = case
          when public.knowledge_rate_limits.window_started_at
               <= now() - make_interval(secs => p_window_seconds)
            then now()
          else public.knowledge_rate_limits.window_started_at
        end,
        updated_at = now()
  returning request_count into current_count;

  return current_count <= p_limit;
end;
$$;
revoke all on function public.consume_knowledge_rate_limit(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.consume_knowledge_rate_limit(text,text,integer,integer) to service_role;
