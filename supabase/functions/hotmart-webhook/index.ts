// Maternidade Prática · webhook da Hotmart → libera/bloqueia a Área VIP.
// Supabase → Edge Functions → nome: hotmart-webhook (com "Verify JWT" DESLIGADO).
// Segredo necessário (Edge Functions → Secrets): HOTMART_HOTTOK = o hottok da Hotmart.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm prontos no Supabase.

import { createClient } from "jsr:@supabase/supabase-js@2";

const PRODUTO_VIP = 9385584; // Área VIP Maternidade Prática

const LIBERA = new Set(["PURCHASE_APPROVED", "PURCHASE_COMPLETE"]);
const STATUS_POR_EVENTO: Record<string, string> = {
  PURCHASE_DELAYED: "atrasado",
  PURCHASE_PROTEST: "atrasado",
  PURCHASE_CANCELED: "cancelado",
  PURCHASE_EXPIRED: "cancelado",
  SUBSCRIPTION_CANCELLATION: "cancelado",
  PURCHASE_REFUNDED: "reembolsado",
  PURCHASE_CHARGEBACK: "reembolsado",
};

function iguais(a: string, b: string) {
  // comparação em tempo constante
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function quando(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  const d = Number.isFinite(n) ? new Date(n) : new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

// Chave de serviço: a antiga (service_role) ou a nova (sb_secret_...), a que existir.
function chaveServico(): string {
  const antiga = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (antiga) return antiga;
  const novas = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  try {
    const obj = JSON.parse(novas);
    const v = Object.values(obj)[0];
    if (typeof v === "string") return v;
  } catch { /* não é JSON */ }
  return novas;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok", { status: 200 });

  const esperado = Deno.env.get("HOTMART_HOTTOK") ?? "";
  let corpo: any;
  try {
    corpo = await req.json();
  } catch {
    return new Response("json inválido", { status: 400 });
  }
  const recebido = req.headers.get("x-hotmart-hottok") ?? corpo?.hottok ?? "";
  if (!esperado || !iguais(String(recebido), esperado)) {
    return new Response("não autorizado", { status: 401 });
  }

  const evento: string = String(corpo?.event ?? "");
  const d = corpo?.data ?? {};
  const produto = Number(d?.product?.id ?? 0);
  const email = String(d?.buyer?.email ?? d?.subscriber?.email ?? "").trim().toLowerCase();

  const db = createClient(Deno.env.get("SUPABASE_URL")!, chaveServico(), {
    auth: { persistSession: false },
  });

  await db.from("hotmart_eventos").insert({ evento, email: email || null, corpo });

  // Avisos de outros produtos, ou sem e-mail: só registra.
  if ((produto && produto !== PRODUTO_VIP) || !email) {
    return new Response("ignorado", { status: 200 });
  }

  let status: string | null = null;
  let acesso_ate: string | null = null;
  if (LIBERA.has(evento)) {
    status = "ativo";
  } else if (evento in STATUS_POR_EVENTO) {
    status = STATUS_POR_EVENTO[evento];
    if (evento === "SUBSCRIPTION_CANCELLATION") {
      // continua com acesso até a próxima cobrança, que não vai mais acontecer
      acesso_ate = quando(d?.date_next_charge ?? d?.subscription?.date_next_charge);
    }
  }
  if (!status) return new Response("evento sem efeito", { status: 200 });

  const linha: Record<string, unknown> = {
    email,
    status,
    ultimo_evento: evento,
    atualizado_em: new Date().toISOString(),
    acesso_ate: status === "ativo" ? null : acesso_ate,
  };
  const plano = d?.subscription?.plan?.name ?? d?.plan?.name;
  if (plano) linha.plano = String(plano);
  const assinatura = d?.subscription?.subscriber?.code ?? d?.subscriber?.code;
  if (assinatura) linha.assinatura = String(assinatura);
  const transacao = d?.purchase?.transaction;
  if (transacao) linha.transacao = String(transacao);

  const { error } = await db.from("vip").upsert(linha, { onConflict: "email" });
  if (error) {
    console.error(error);
    return new Response("erro ao salvar", { status: 500 }); // a Hotmart tenta de novo
  }
  return new Response("ok", { status: 200 });
});
