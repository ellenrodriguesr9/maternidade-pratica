-- Mais Prática · avisos no celular. Rodar uma vez, depois de dados.sql. Pode rodar de novo sem problema.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- preferências de aviso entram nos dados da pessoa
alter table public.meus_dados drop constraint if exists meus_dados_chave_check;
alter table public.meus_dados add constraint meus_dados_chave_check check (chave in ('avisos', 'bebe', 'marcos', 'notificar', 'listas'));

-- aparelhos que aceitaram receber
create table if not exists public.inscricoes_push (
  endpoint  text primary key check (char_length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  usuario   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh    text not null check (char_length(p256dh) < 200),
  auth      text not null check (char_length(auth) < 100),
  criado_em timestamptz not null default now()
);
create index if not exists inscricoes_push_usuario on public.inscricoes_push (usuario);
alter table public.inscricoes_push enable row level security;
drop policy if exists "ler_push" on public.inscricoes_push;
create policy "ler_push" on public.inscricoes_push for select to authenticated using (usuario = (select auth.uid()));
drop policy if exists "criar_push" on public.inscricoes_push;
create policy "criar_push" on public.inscricoes_push for insert to authenticated with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "mudar_push" on public.inscricoes_push;
create policy "mudar_push" on public.inscricoes_push for update to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "apagar_push" on public.inscricoes_push;
create policy "apagar_push" on public.inscricoes_push for delete to authenticated using (usuario = (select auth.uid()));
grant select, insert, update, delete on public.inscricoes_push to authenticated;

-- só o servidor lê: chaves de envio e o que já foi enviado
create table if not exists public.push_chaves (id int primary key check (id = 1), publica text, privada text, segredo text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
insert into public.push_chaves (id) values (1) on conflict do nothing;
alter table public.push_chaves enable row level security;
create table if not exists public.push_enviados (usuario uuid not null references auth.users (id) on delete cascade, chave text not null, enviado_em timestamptz not null default now(), primary key (usuario, chave));
alter table public.push_enviados enable row level security;
revoke all on public.push_chaves, public.push_enviados from anon, authenticated;
grant all on public.inscricoes_push, public.push_chaves, public.push_enviados to service_role;

-- quem tem VIP valendo e pelo menos um aparelho inscrito
create or replace function public.push_destinos()
returns table (usuario uuid, aparelhos jsonb, dados jsonb, enviados jsonb)
language sql stable security definer set search_path = '' as $$
  select u.id,
    (select jsonb_agg(jsonb_build_object('endpoint', i.endpoint, 'p256dh', i.p256dh, 'auth', i.auth)) from (select * from public.inscricoes_push x where x.usuario = u.id order by x.criado_em desc limit 10) i),
    (select jsonb_object_agg(m.chave, m.valor) from public.meus_dados m where m.usuario = u.id and m.chave in ('avisos', 'bebe', 'notificar')),
    (select jsonb_agg(jsonb_build_object('chave', e.chave, 'enviado_em', e.enviado_em)) from public.push_enviados e where e.usuario = u.id)
  from auth.users u
  where exists (select 1 from public.inscricoes_push i where i.usuario = u.id)
    and exists (select 1 from public.vip v where v.email = lower(u.email) and public.vip_valido(v));
$$;
revoke all on function public.push_destinos() from public, anon, authenticated;
grant execute on function public.push_destinos() to service_role;

-- todo dia às 8h30 de Brasília, depois que os preços são atualizados
select cron.schedule('avisos-do-dia', '30 11 * * *', $$
  select net.http_post(
    url := 'https://kwlevtqodtavhdsnvbon.supabase.co/functions/v1/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', (select segredo from public.push_chaves where id = 1)),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
