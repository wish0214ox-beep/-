create policy "service role manages shared AI core"
on public.myai_core_config
for all
to service_role
using (true)
with check (true);
