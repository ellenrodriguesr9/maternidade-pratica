-- Mais Prática · contador de visitas. Só números somados por dia: nada que identifique a pessoa.
create table if not exists public.contagem (
  dia   date   not null,
  tipo  text   not null,
  chave text   not null,
  total bigint not null default 0,
  primary key (dia, tipo, chave)
);
alter table public.contagem enable row level security;
revoke all on public.contagem from anon, authenticated;

create or replace function public.contar(itens jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  i jsonb; t text; c text; n int := 0;
begin
  if jsonb_typeof(itens) is distinct from 'array' then return; end if;
  for i in select x from jsonb_array_elements(itens) as j(x) limit 8 loop
    t := i ->> 't'; c := i ->> 'c';
    if t is null or c is null or t not in ('visita', 'pessoa', 'pagina', 'origem', 'aparelho', 'loja', 'teste') or c !~ '^[a-z0-9_-]{1,40}$' then continue; end if;
    update public.contagem set total = total + 1 where dia = hoje and tipo = t and chave = c;
    if not found then
      select count(*) into n from public.contagem where dia = hoje;
      if n < 300 then
        insert into public.contagem (dia, tipo, chave, total) values (hoje, t, c, 1)
          on conflict (dia, tipo, chave) do update set total = public.contagem.total + 1;
      end if;
    end if;
  end loop;
end $$;
revoke all on function public.contar(jsonb) from public;
grant execute on function public.contar(jsonb) to anon, authenticated;

-- só a dona do site lê os números
create or replace function public.ver_contagem(desde date)
returns setof public.contagem language sql stable security definer set search_path = '' as $$
  select * from public.contagem
  where lower(auth.jwt() ->> 'email') = 'ellenrodriguesr9@gmail.com' and dia >= desde
  order by dia, tipo, total desc;
$$;
revoke all on function public.ver_contagem(date) from public, anon;
grant execute on function public.ver_contagem(date) to authenticated;
