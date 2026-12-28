-- Mais Prática · dados de cada assinante (avisos, dados do bebê, marcos e diário)
-- Rodar uma vez no Supabase: SQL Editor → New query → colar → Run. Pode rodar de novo sem problema.

-- a pessoa logada tem VIP valendo?
create or replace function public.sou_vip() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.vip v
    where v.email = lower(auth.jwt() ->> 'email') and public.vip_valido(v));
$$;
revoke all on function public.sou_vip() from public, anon;
grant execute on function public.sou_vip() to authenticated;

create table if not exists public.meus_dados (
  usuario       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chave         text not null check (chave in ('avisos', 'bebe', 'marcos')),
  valor         jsonb not null check (octet_length(valor::text) < 40000),
  atualizado_em timestamptz not null default now(),
  primary key (usuario, chave)
);
alter table public.meus_dados enable row level security;

create table if not exists public.diario (
  id        uuid primary key default gen_random_uuid(),
  usuario   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia       date not null,
  titulo    text not null check (char_length(titulo) between 1 and 80),
  texto     text check (char_length(texto) <= 2000),
  foto      text check (foto is null or foto like usuario::text || '/%'),
  criado_em timestamptz not null default now()
);
create index if not exists diario_usuario_dia on public.diario (usuario, dia desc);
alter table public.diario enable row level security;

-- cada uma só enxerga e apaga o que é dela; gravar exige VIP valendo
drop policy if exists "ler_meus" on public.meus_dados;
create policy "ler_meus" on public.meus_dados for select to authenticated using (usuario = (select auth.uid()));
drop policy if exists "criar_meus" on public.meus_dados;
create policy "criar_meus" on public.meus_dados for insert to authenticated with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "mudar_meus" on public.meus_dados;
create policy "mudar_meus" on public.meus_dados for update to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "apagar_meus" on public.meus_dados;
create policy "apagar_meus" on public.meus_dados for delete to authenticated using (usuario = (select auth.uid()));

drop policy if exists "ler_diario" on public.diario;
create policy "ler_diario" on public.diario for select to authenticated using (usuario = (select auth.uid()));
drop policy if exists "criar_diario" on public.diario;
create policy "criar_diario" on public.diario for insert to authenticated with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "mudar_diario" on public.diario;
create policy "mudar_diario" on public.diario for update to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.sou_vip()));
drop policy if exists "apagar_diario" on public.diario;
create policy "apagar_diario" on public.diario for delete to authenticated using (usuario = (select auth.uid()));

grant select, insert, update, delete on public.meus_dados, public.diario to authenticated;
grant all on public.meus_dados, public.diario to service_role;

-- fotos do diário: privadas, uma pasta por pessoa, só JPEG de até 1 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('diario', 'diario', false, 1048576, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];
drop policy if exists "diario_ler" on storage.objects;
create policy "diario_ler" on storage.objects for select to authenticated
  using (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "diario_enviar" on storage.objects;
create policy "diario_enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.sou_vip()));
drop policy if exists "diario_apagar" on storage.objects;
create policy "diario_apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'diario' and (storage.foldername(name))[1] = (select auth.uid())::text);
