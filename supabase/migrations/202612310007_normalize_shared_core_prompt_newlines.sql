update public.myai_core_config
set system_prompt = replace(system_prompt, chr(92) || 'n', chr(10))
where id = 1;
