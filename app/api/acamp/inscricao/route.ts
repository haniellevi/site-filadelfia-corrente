import { randomBytes } from "node:crypto";
import { calcularPrecos, hojeBrasilia, montarParcelas, brl } from "@/lib/acamp/precos.ts";
import { validarInscricao } from "@/lib/acamp/validar.ts";
import { emitirBoleto, type Boleto } from "@/lib/cora.ts";
import { ABAS, adicionarLinhas } from "@/lib/sheets.ts";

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
  const descricao =
    d.tipo === "familia"
      ? `Inscrição ${codigo}: família, ${d.pessoas.length} pessoas`
      : `Inscrição ${codigo}: ${d.pessoas[0].nome}`;

  const boletos: Boleto[] = [];
  let erroBoleto = "";
  try {
    for (const p of parcelas) {
      boletos.push(
        await emitirBoleto({
          codigo: `${codigo}-${p.numero}`,
          pagador: { nome: d.pagador.nome, cpf: d.pagador.cpf, email: d.pagador.email || undefined },
          descricao: parcelas.length > 1 ? `${descricao} (parcela ${p.numero}/2)` : descricao,
          valor: p.valor,
          vencimento: p.vencimento,
        }),
      );
    }
  } catch (e) {
    erroBoleto = e instanceof Error ? e.message : String(e);
    console.error("[acamp] erro ao gerar boleto", codigo, erroBoleto);
  }

  const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const cpfFmt = d.pagador.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  const colsParcela = (i: number) => {
    const p = parcelas[i];
    const b = boletos[i];
    return p ? [reais(p.valor), dataBR(p.vencimento), b?.id ?? "", b?.status ?? "", b?.pdf ?? ""] : ["", "", "", "", ""];
  };
  const situacao = precos.total === 0 ? "Isento" : erroBoleto ? "Boleto pendente" : "Aguardando pagamento";

  try {
    await adicionarLinhas(ABAS.inscricoes.nome, [
      [
        agora, codigo, d.tipo === "familia" ? "Família" : "Individual", d.pessoas.length,
        d.pagador.nome, cpfFmt, d.pagador.whatsapp, d.pagador.email, reais(precos.total),
        forma === "2x" ? "2x boleto" : "À vista", ...colsParcela(0), ...colsParcela(1), situacao, erroBoleto,
      ],
    ]);
    await adicionarLinhas(
      ABAS.participantes.nome,
      d.pessoas.map((p, i) => [
        agora, codigo, p.nome, p.nascimento, p.idade, p.parentesco, p.semCelula ? "Não está em célula" : p.lider,
        p.necessidade || "Não", p.hospedagem, p.gincana, reais(precos.itens[i].valor), precos.itens[i].regra,
      ]),
    );
  } catch (e) {
    console.error("[acamp] erro ao salvar na planilha", codigo, e, JSON.stringify({ codigo, d, boletos }));
    if (!boletos.length) {
      return Response.json(
        { ok: false, erros: ["Não conseguimos registrar sua inscrição agora. Tente de novo em alguns minutos."] },
        { status: 503 },
      );
    }
  }

  return Response.json({
    ok: true,
    codigo,
    total: precos.total,
    totalTexto: brl(precos.total),
    itens: precos.itens,
    descontoFamilia: precos.descontoFamilia,
    parcelas,
    boletos,
    boletoPendente: Boolean(erroBoleto) && precos.total > 0,
  });
}
