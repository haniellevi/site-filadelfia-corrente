// Google Sheets como banco das inscrições, via conta de serviço.
// Variáveis de ambiente:
//   GOOGLE_SHEET_ID              id da planilha (o trecho da URL entre /d/ e /edit)
//   GOOGLE_SERVICE_ACCOUNT_EMAIL e-mail da conta de serviço (compartilhe a planilha com ele como Editor)
//   GOOGLE_PRIVATE_KEY           chave privada da conta de serviço (PEM, pode ter \n literais)
import { createSign } from "node:crypto";

// GOOGLE_API_BASE / GOOGLE_TOKEN_URL só existem para testes locais.
const API = (process.env.GOOGLE_API_BASE ?? "https://sheets.googleapis.com") + "/v4/spreadsheets";
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token";

let tokenCache: { valor: string; expira: number } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function tokenGoogle(): Promise<string> {
  if (tokenCache && tokenCache.expira > Date.now() + 60_000) return tokenCache.valor;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const chave = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !chave) throw new Error("Faltam GOOGLE_SERVICE_ACCOUNT_EMAIL ou GOOGLE_PRIVATE_KEY");
  const agora = Math.floor(Date.now() / 1000);
  const cabecalho = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64url(
    JSON.stringify({
      iss: email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      iat: agora,
      exp: agora + 3600,
    }),
  );
  const assinatura = createSign("RSA-SHA256").update(`${cabecalho}.${corpo}`).sign(chave);
  const jwt = `${cabecalho}.${corpo}.${b64url(assinatura)}`;
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google recusou o acesso: ${j.error_description ?? j.error}`);
  tokenCache = { valor: j.access_token, expira: Date.now() + j.expires_in * 1000 };
  return tokenCache.valor;
}

async function api(caminho: string, init: RequestInit = {}) {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("Falta a variável GOOGLE_SHEET_ID");
  const r = await fetch(`${API}/${id}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${await tokenGoogle()}`, "Content-Type": "application/json", ...init.headers },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Erro no Google Sheets: ${j.error?.message ?? r.status}`);
  return j;
}

const faixa = (aba: string, intervalo: string) => encodeURIComponent(`'${aba}'!${intervalo}`);

export const ABAS = {
  inscricoes: {
    nome: "Inscrições",
    colunas: [
      "Data", "Código", "Tipo", "Pessoas", "Pagador", "CPF", "WhatsApp", "E-mail", "Total (R$)", "Forma",
      "Parcela 1 (R$)", "Vencimento 1", "Boleto 1", "Status 1", "PDF 1",
      "Parcela 2 (R$)", "Vencimento 2", "Boleto 2", "Status 2", "PDF 2",
      "Situação", "Observação",
    ],
  },
  participantes: {
    nome: "Participantes",
    colunas: [
      "Data", "Código", "Nome", "Nascimento", "Idade", "Parentesco", "Líder de célula", "Necessidade especial",
      "Hospedagem", "Gincana", "Valor (R$)", "Regra",
    ],
  },
} as const;

/** Cria as abas e cabeçalhos se ainda não existirem. */
export async function prepararPlanilha() {
  const info = await api("?fields=sheets.properties.title");
  const existentes: string[] = info.sheets.map((s: any) => s.properties.title);
  const faltam = Object.values(ABAS).filter((a) => !existentes.includes(a.nome));
  if (faltam.length) {
    await api(":batchUpdate", {
      method: "POST",
      body: JSON.stringify({ requests: faltam.map((a) => ({ addSheet: { properties: { title: a.nome } } })) }),
    });
  }
  for (const aba of Object.values(ABAS)) {
    const atual = await api(`/values/${faixa(aba.nome, "1:1")}`);
    if (!atual.values?.length) {
      await api(`/values/${faixa(aba.nome, "A1")}?valueInputOption=RAW`, {
        method: "PUT",
        body: JSON.stringify({ values: [aba.colunas] }),
      });
    }
  }
}

let preparada = false;

export async function adicionarLinhas(aba: string, linhas: (string | number)[][]) {
  if (!preparada) {
    await prepararPlanilha();
    preparada = true;
  }
  await api(`/values/${faixa(aba, "A1")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: linhas }),
  });
}

/** Procura o id do boleto nas colunas "Boleto 1/2" e atualiza o status e a situação da inscrição. */
export async function marcarBoleto(idBoleto: string, status: string) {
  const aba = ABAS.inscricoes;
  const dados = await api(`/values/${faixa(aba.nome, "A:V")}`);
  const linhas: string[][] = dados.values ?? [];
  const col = (nome: string) => aba.colunas.indexOf(nome as never);
  const letra = (i: number) => String.fromCharCode(65 + i);
  for (let r = 1; r < linhas.length; r++) {
    const linha = linhas[r];
    for (const n of [1, 2]) {
      if (linha[col(`Boleto ${n}`)] !== idBoleto) continue;
      linha[col(`Status ${n}`)] = status;
      const status1 = linha[col("Status 1")] ?? "";
      const status2 = linha[col("Status 2")] ?? "";
      const pagos = [status1, status2].filter((s) => s === "PAID").length;
      const total = [linha[col("Boleto 1")], linha[col("Boleto 2")]].filter(Boolean).length;
      const situacao = pagos === total ? "Pago" : pagos > 0 ? "Entrada paga" : "Aguardando pagamento";
      await api(`/values:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({
          valueInputOption: "RAW",
          data: [
            { range: `'${aba.nome}'!${letra(col(`Status ${n}`))}${r + 1}`, values: [[status]] },
            { range: `'${aba.nome}'!${letra(col("Situação"))}${r + 1}`, values: [[situacao]] },
          ],
        }),
      });
      return true;
    }
  }
  return false;
}
