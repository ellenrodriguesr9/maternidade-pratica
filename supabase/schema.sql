-- Maternidade Prática · Área VIP
-- Rodar uma vez no Supabase: SQL Editor → New query → colar → Run.

-- Quem tem acesso VIP. Preenchida só pelo webhook da Hotmart (chave de serviço).
create table if not exists public.vip (
  email          text primary key,           -- sempre em minúsculas
  status         text not null default 'ativo', -- ativo | atrasado | cancelado | reembolsado
  plano          text,                       -- nome do plano na Hotmart (mensal/anual)
  assinatura     text,                       -- código do assinante na Hotmart
  transacao      text,                       -- última transação recebida
  ultimo_evento  text,                       -- ex.: PURCHASE_APPROVED
  acesso_ate     timestamptz,                -- se cancelou, o acesso vale até o fim do período já pago
  atualizado_em  timestamptz not null default now()
);

alter table public.vip enable row level security;

-- Cada usuária logada só enxerga a própria linha (pelo e-mail do login).
drop policy if exists "vip_ler_propria_linha" on public.vip;
create policy "vip_ler_propria_linha" on public.vip
  for select to authenticated
  using (email = lower(auth.jwt() ->> 'email'));

-- Ninguém pelo site pode inserir, alterar ou apagar (sem políticas de escrita).

-- VIP vale enquanto está ativa, ou cancelada mas ainda dentro do período pago.
create or replace function public.vip_valido(v public.vip)
returns boolean language sql stable as $$
  select v.status = 'ativo'
      or (v.status = 'cancelado' and v.acesso_ate is not null and v.acesso_ate > now());
$$;

-- Histórico bruto dos avisos da Hotmart, para conferir se algo der errado.
create table if not exists public.hotmart_eventos (
  id          bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  evento      text,
  email       text,
  corpo       jsonb
);
alter table public.hotmart_eventos enable row level security;
-- sem políticas: só o webhook (chave de serviço) e o painel do Supabase leem.

-- Cupons com código, só para VIP (a Ellen preenche pelo painel do Supabase
-- ou o robô copia da planilha).
create table if not exists public.cupons_vip (
  id          bigint generated always as identity primary key,
  loja        text not null,
  codigo      text not null,
  desconto    text,
  minimo      text,
  validade    date,
  vale_para   text,
  link        text,
  mostrar     boolean not null default true
);
alter table public.cupons_vip enable row level security;

-- Só quem é VIP ativa lê os cupons.
drop policy if exists "cupons_so_vip" on public.cupons_vip;
create policy "cupons_so_vip" on public.cupons_vip
  for select to authenticated
  using (
    mostrar
    and (validade is null or validade >= current_date)
    and exists (
      select 1 from public.vip v
      where v.email = lower(auth.jwt() ->> 'email') and public.vip_valido(v)
    )
  );

-- Acesso pela API (o projeto foi criado sem expor tabelas novas automaticamente).
grant usage on schema public to anon, authenticated, service_role;
grant select on public.vip, public.cupons_vip to authenticated;
grant all on public.vip, public.cupons_vip, public.hotmart_eventos to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.vip_valido(public.vip) to authenticated, service_role;

-- Conteúdo da Área VIP (receitas, livro etc.): arquivos .json num bucket privado.
-- Para atualizar: Supabase → Storage → vip → enviar o arquivo novo por cima.
insert into storage.buckets (id, name, public) values ('vip', 'vip', false)
  on conflict (id) do update set public = false;

drop policy if exists "conteudo_so_vip" on storage.objects;
create policy "conteudo_so_vip" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'vip'
    and exists (
      select 1 from public.vip v
      where v.email = lower(auth.jwt() ->> 'email') and public.vip_valido(v)
    )
  );

-- Batimento: o robô grava uma linha por dia, para o Supabase não pausar o projeto por falta de uso.
create table if not exists public.batimento (dia date primary key, vezes int not null default 1);
alter table public.batimento enable row level security;
create or replace function public.bater() returns int
language sql security definer set search_path = '' as $$
  insert into public.batimento (dia) values (current_date)
  on conflict (dia) do update set vezes = public.batimento.vezes + 1
  returning vezes;
$$;
revoke all on function public.bater() from public;
grant execute on function public.bater() to anon;
