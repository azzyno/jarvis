-- Weckruf alle fünf Minuten aus der Datenbank selbst. Ersetzt die 48 Weckrufe von Vercel.
create extension if not exists pg_cron; create extension if not exists pg_net; create extension if not exists supabase_vault cascade;
select cron.schedule('jarvis-wecken', '*/5 * * * *', $$ select net.http_get(url := 'https://PROJEKT.supabase.co/functions/v1/jarvis/os?a=wecken&n=db', timeout_milliseconds := 5000) $$);
select cron.schedule('jarvis-aufraeumen', '17 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '3 days' $$);
