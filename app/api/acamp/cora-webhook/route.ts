// Recebe o aviso do Cora quando um boleto é pago.
// O Cora manda um POST sem corpo, com os headers webhook-event-type e webhook-resource-id,
// e não assina a mensagem. Por isso não confiamos no aviso: consultamos o boleto no Cora
// e só gravamos o status que a API devolver.
// Docs: https://developers.cora.com.br/reference/exemplo-de-post-da-notificação
import { after } from "next/server";
import { consultarBoleto } from "@/lib/cora.ts";
import { marcarBoleto } from "@/lib/sheets.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const evento = (req.headers.get("webhook-event-type") ?? "").toLowerCase();
  const id = req.headers.get("webhook-resource-id") ?? "";
  if (!evento.startsWith("invoice.") || !/^inv_[A-Za-z0-9]+$/.test(id)) {
    return new Response(null, { status: 204 });
  }
  // Responde rápido (o Cora espera no máximo ~2 s) e processa depois.
  after(async () => {
    try {
      const boleto = await consultarBoleto(id);
      const achou = await marcarBoleto(id, boleto.status);
      if (!achou) console.warn("[acamp] boleto pago não encontrado na planilha", id);
    } catch (e) {
      console.error("[acamp] erro ao processar aviso do Cora", id, e);
    }
  });
  return new Response(null, { status: 204 });
}
