// Configuração única, protegida por ADMIN_TOKEN:
//   abra /api/acamp/admin/registrar-webhook?token=<ADMIN_TOKEN> no navegador
//   (ou POST com o header Authorization: Bearer <ADMIN_TOKEN>)
// 1. Cria as abas e cabeçalhos na planilha.
// 2. Registra no Cora o endereço de aviso de pagamento (se ainda não existir).
import { timingSafeEqual } from "node:crypto";
import { listarWebhooks, registrarWebhook } from "@/lib/cora.ts";
import { prepararPlanilha } from "@/lib/sheets.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

function autorizado(req: Request) {
  const esperado = process.env.ADMIN_TOKEN;
  const recebido =
    new URL(req.url).searchParams.get("token") ?? (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!esperado || esperado.length < 16) return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!autorizado(req)) return Response.json({ ok: false }, { status: 401 });
  const resultado: Record<string, unknown> = {};
  try {
    await prepararPlanilha();
    resultado.planilha = "ok";
  } catch (e) {
    resultado.planilha = e instanceof Error ? e.message : String(e);
  }
  try {
    const url = new URL("/api/acamp/cora-webhook", process.env.SITE_URL ?? req.url).toString();
    const lista = await listarWebhooks();
    const existentes: any[] = Array.isArray(lista.corpo) ? lista.corpo : [];
    const ja = existentes.find((w) => w.url === url && w.active);
    if (ja) {
      resultado.webhook = { jaExistia: true, id: ja.id, url };
    } else {
      const r = await registrarWebhook(url);
      resultado.webhook = { status: r.status, resposta: r.corpo, url };
    }
  } catch (e) {
    resultado.webhook = e instanceof Error ? e.message : String(e);
  }
  return Response.json(resultado);
}

export const POST = GET;
