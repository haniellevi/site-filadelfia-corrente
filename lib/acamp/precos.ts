// Regras de valor do ACAMP 2027 (banner de inscrições).
// - A partir de 10 anos: R$ 270 até 31/12/2026, R$ 320 a partir de janeiro.
// - Até 4 anos: grátis. De 5 a 9 anos: R$ 180.
// - Desconto família: 3 ou mais pessoas da família (pai, mãe e filhos) a partir de
//   10 anos pagam R$ 270 cada. Filhos de até 9 anos não entram na contagem.
// - Idade contada no primeiro dia do acampamento (05/02/2027).
// Valores em centavos.

export const EVENTO = { ano: 2027, mes: 2, dia: 5 };
export const ULTIMO_DIA_LOTE_1 = "2026-12-31";

export const VALOR_LOTE_1 = 27000;
export const VALOR_LOTE_2 = 32000;
export const VALOR_CRIANCA = 18000;

export type Tipo = "individual" | "familia";

export type ItemPreco = { idade: number; valor: number; regra: string };

/** "DD/MM/AAAA" -> idade no dia do evento, ou null se a data for inválida. */
export function idadeNoEvento(nascimento: string): number | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nascimento.trim());
  if (!m) return null;
  const [d, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, d));
  if (data.getUTCDate() !== d || data.getUTCMonth() !== mes - 1 || ano < 1900) return null;
  const evento = Date.UTC(EVENTO.ano, EVENTO.mes - 1, EVENTO.dia);
  if (data.getTime() > evento) return null;
  let idade = EVENTO.ano - ano;
  if (EVENTO.mes < mes || (EVENTO.mes === mes && EVENTO.dia < d)) idade--;
  return idade;
}

/** Data de hoje em Brasília, "AAAA-MM-DD". */
export function hojeBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export function calcularPrecos(tipo: Tipo, idades: number[], hoje: string) {
  const lote1 = hoje <= ULTIMO_DIA_LOTE_1;
  const maiores = idades.filter((i) => i >= 10).length;
  const descontoFamilia = tipo === "familia" && maiores >= 3 && !lote1;
  const itens: ItemPreco[] = idades.map((idade) => {
    if (idade <= 4) return { idade, valor: 0, regra: "até 4 anos" };
    if (idade <= 9) return { idade, valor: VALOR_CRIANCA, regra: "5 a 9 anos" };
    if (lote1) return { idade, valor: VALOR_LOTE_1, regra: "lote até 31/12" };
    if (descontoFamilia) return { idade, valor: VALOR_LOTE_1, regra: "desconto família" };
    return { idade, valor: VALOR_LOTE_2, regra: "a partir de janeiro" };
  });
  const total = itens.reduce((s, i) => s + i.valor, 0);
  return { itens, total, lote1, descontoFamilia };
}

export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const x = new Date(Date.UTC(a, m - 1, d + dias));
  return x.toISOString().slice(0, 10);
}

export type Parcela = { numero: number; valor: number; vencimento: string };

/**
 * À vista: um boleto que vence em 5 dias.
 * 2x (só para inscrições até 31/12/2026): entrada em 5 dias e a 2ª parcela,
 * de mesmo valor, 30 dias depois da primeira.
 */
export function montarParcelas(total: number, forma: "avista" | "2x", hoje: string): Parcela[] {
  if (total <= 0) return [];
  const venc1 = somarDias(hoje, 5);
  if (forma === "2x" && hoje <= ULTIMO_DIA_LOTE_1) {
    const p1 = Math.ceil(total / 2);
    return [
      { numero: 1, valor: p1, vencimento: venc1 },
      { numero: 2, valor: total - p1, vencimento: somarDias(venc1, 30) },
    ];
  }
  return [{ numero: 1, valor: total, vencimento: venc1 }];
}

export const brl = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
