-- Optional 5-minute polling scheduler for MyAI Knowledge Hub.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name='knowledge_cron_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'knowledge_cron_token','Private token used only by the MyAI knowledge polling job');
  end if;
end $$;

create or replace function public.schedule_knowledge_polling(project_url text)
returns bigint
language plpgsql
security definer
set search_path=public,cron,net,vault
as $$
declare old_job record; new_job_id bigint; endpoint text;
begin
  endpoint := rtrim(project_url,'/') || '/functions/v1/knowledge-hub';
  if endpoint !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/knowledge-hub$' then
    raise exception 'Expected a standard Supabase project URL';
  end if;
  for old_job in select jobid from cron.job where jobname='myai-knowledge-polling' loop
    perform cron.unschedule(old_job.jobid);
  end loop;
  select cron.schedule(
    'myai-knowledge-polling',
    '*/5 * * * *',
    format(
      $cmd$
        select net.http_post(
          url := %L,
          headers := jsonb_build_object(
            'Content-Type','application/json',
            'x-knowledge-cron',(select decrypted_secret from vault.decrypted_secrets where name='knowledge_cron_token' limit 1)
          ),
          body := '{"action":"sync_due"}'::jsonb,
          timeout_milliseconds := 30000
        );
      $cmd$,
      endpoint
    )
  ) into new_job_id;
  return new_job_id;
end;
$$;
revoke all on function public.schedule_knowledge_polling(text) from public,anon,authenticated;
grant execute on function public.schedule_knowledge_polling(text) to service_role;
