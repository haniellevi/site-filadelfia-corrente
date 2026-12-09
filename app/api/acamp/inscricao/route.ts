import { randomBytes } from "node:crypto";
import { calcularPrecos, hojeBrasilia, montarParcelas, brl } from "@/lib/acamp/precos.ts";
import { validarInscricao } from "@/lib/acamp/validar.ts";
import { gravarLinhas } from "@/lib/planilha.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

const reais = (c: number) => c / 100;
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export async function POST(req: Request) {
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ ok: false, erros: ["Envio inválido."] }, { status: 400 });
  }
  const v = validarInscricao(corpo);
  if (!v.ok) return Response.json(v, { status: 422 });
  const d = v.dados;

  const hoje = hojeBrasilia();
  const precos = calcularPrecos(d.tipo, d.pessoas.map((p) => p.idade), hoje);
  const parcelas = montarParcelas(precos.total, d.forma, hoje);
  const forma = parcelas.length === 2 ? "2x" : "avista";
  const codigo = "AC27-" + randomBytes(3).toString("hex").toUpperCase();
  const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const cpfFmt = d.pagador.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  const situacao = precos.total === 0 ? "Isento" : "Aguardando boleto";
  const p1 = parcelas[0];
  const p2 = parcelas[1];
  // Uma linha por pessoa. Os dados de pagamento da inscrição vão só na primeira linha,
  // para a soma da coluna de total não contar a mesma inscrição duas vezes.
  const linhas = d.pessoas.map((p, i) => {
    const comum = [
      agora, codigo, d.tipo === "familia" ? "Família" : "Individual", p.nome, p.nascimento, p.idade, p.parentesco,
      p.semCelula ? "Não está em célula" : p.lider, p.necessidade || "Não", p.hospedagem, p.gincana,
      reais(precos.itens[i].valor), precos.itens[i].regra, d.pagador.nome, cpfFmt, d.pagador.whatsapp, d.pagador.email,
    ];
    if (i > 0) return comum;
    return [
      ...comum, reais(precos.total), forma === "2x" ? "2x boleto" : "À vista",
      p1 ? reais(p1.valor) : "", p1 ? dataBR(p1.vencimento) : "",
      p2 ? reais(p2.valor) : "", p2 ? dataBR(p2.vencimento) : "", situacao,
    ];
  });

  try {
    await gravarLinhas(linhas);
  } catch (e) {
    console.error("[acamp] erro ao salvar na planilha", codigo, e);
    return Response.json(
      { ok: false, erros: ["Não conseguimos registrar sua inscrição agora. Tente de novo em alguns minutos."] },
      { status: 503 },
    );
  }

  return Response.json({
    ok: true,
    codigo,
    total: precos.total,
    totalTexto: brl(precos.total),
    itens: precos.itens,
    descontoFamilia: precos.descontoFamilia,
    parcelas,
  });
}
