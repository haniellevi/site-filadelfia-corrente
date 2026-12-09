// Cliente da API do Cora (Integração Direta, mTLS).
// Docs: https://developers.cora.com.br/docs/client-credentials-int-direta
//       https://developers.cora.com.br/reference/emissão-de-boleto-registrado
//
// Variáveis de ambiente:
//   CORA_AMBIENTE   "stage" (teste, padrão) ou "producao"
//   CORA_CLIENT_ID  Client ID da Integração Direta
//   CORA_CERT       conteúdo do certificate.pem (texto PEM ou em base64)
//   CORA_KEY        conteúdo do private-key.key (texto PEM ou em base64)
import https from "node:https";
import { randomUUID } from "node:crypto";

const BASES = {
  stage: "https://matls-clients.api.stage.cora.com.br",
  producao: "https://matls-clients.api.cora.com.br",
} as const;

function pem(valor: string | undefined, nome: string): string {
  if (!valor) throw new Error(`Falta a variável ${nome}`);
  const v = valor.trim();
  if (v.startsWith("-----")) return v.replace(/\\n/g, "\n");
  return Buffer.from(v, "base64").toString("utf8");
}

let agente: https.Agent | null = null;
function agenteMtls() {
  if (!agente) {
    agente = new https.Agent({
      cert: pem(process.env.CORA_CERT, "CORA_CERT"),
      key: pem(process.env.CORA_KEY, "CORA_KEY"),
      keepAlive: true,
      ...(process.env.CORA_TEST_CA ? { ca: pem(process.env.CORA_TEST_CA, "CORA_TEST_CA") } : {}),
    });
  }
  return agente;
}

function base() {
  if (process.env.CORA_BASE_URL) return process.env.CORA_BASE_URL; // só para testes locais
  return process.env.CORA_AMBIENTE === "producao" ? BASES.producao : BASES.stage;
}

type Resposta = { status: number; corpo: any };

function requisitar(
  metodo: string,
  caminho: string,
  headers: Record<string, string>,
  corpo?: string,
): Promise<Resposta> {
  const url = new URL(caminho, base());
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: metodo,
        agent: agenteMtls(),
        headers: corpo ? { ...headers, "Content-Length": Buffer.byteLength(corpo).toString() } : headers,
        timeout: 15000,
      },
      (res) => {
        let dados = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (dados += c));
        res.on("end", () => {
          let json: any = dados;
          try {
            json = dados ? JSON.parse(dados) : null;
          } catch {}
          resolve({ status: res.statusCode ?? 0, corpo: json });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Tempo esgotado falando com o Cora")));
    req.on("error", reject);
    if (corpo) req.write(corpo);
    req.end();
  });
}

let tokenCache: { valor: string; expira: number } | null = null;

export async function tokenCora(): Promise<string> {
  if (tokenCache && tokenCache.expira > Date.now() + 60_000) return tokenCache.valor;
  const clientId = process.env.CORA_CLIENT_ID;
  if (!clientId) throw new Error("Falta a variável CORA_CLIENT_ID");
  const corpo = new URLSearchParams({ grant_type: "client_credentials", client_id: clientId }).toString();
  const r = await requisitar("POST", "/token", { "Content-Type": "application/x-www-form-urlencoded" }, corpo);
  if (r.status !== 200 || !r.corpo?.access_token) {
    throw new Error(`Cora recusou o token (HTTP ${r.status})`);
  }
  tokenCache = { valor: r.corpo.access_token, expira: Date.now() + (r.corpo.expires_in ?? 3600) * 1000 };
  return tokenCache.valor;
}

async function chamar(metodo: string, caminho: string, corpo?: unknown, idempotencia?: string) {
  const token = await tokenCora();
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: "application/json" };
  if (corpo !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencia) headers["Idempotency-Key"] = idempotencia;
  return requisitar(metodo, caminho, headers, corpo === undefined ? undefined : JSON.stringify(corpo));
}

export type Boleto = {
  id: string;
  status: string;
  valor: number;
  vencimento: string;
  pdf: string | null;
  linhaDigitavel: string | null;
  pixCopiaECola: string | null;
};

function paraBoleto(inv: any): Boleto {
  return {
    id: inv.id,
    status: inv.status,
    valor: inv.total_amount,
    vencimento: inv.payment_terms?.due_date,
    pdf: inv.payment_options?.bank_slip?.url ?? null,
    linhaDigitavel: inv.payment_options?.bank_slip?.digitable ?? null,
    pixCopiaECola: inv.pix?.emv ?? null,
  };
}

export async function emitirBoleto(p: {
  codigo: string;
  pagador: { nome: string; cpf: string; email?: string };
  descricao: string;
  valor: number;
  vencimento: string;
}): Promise<Boleto> {
  const corpo: any = {
    code: p.codigo,
    customer: {
      name: p.pagador.nome.slice(0, 60),
      document: { identity: p.pagador.cpf.replace(/\D/g, ""), type: "CPF" },
      ...(p.pagador.email ? { email: p.pagador.email.slice(0, 60) } : {}),
    },
    services: [{ name: "ACAMP 2027", description: p.descricao.slice(0, 100), amount: p.valor }],
    payment_terms: { due_date: p.vencimento },
    payment_forms: ["BANK_SLIP", "PIX"],
  };
  if (p.pagador.email) {
    corpo.notifications = {
      channels: ["EMAIL"],
      destination: { name: p.pagador.nome.slice(0, 60), email: p.pagador.email },
      rules: ["NOTIFY_TWO_DAYS_BEFORE_DUE_DATE", "NOTIFY_ON_DUE_DATE", "NOTIFY_WHEN_PAID"],
    };
  }
  const r = await chamar("POST", "/v2/invoices/", corpo, randomUUID());
  if (r.status < 200 || r.status >= 300) {
    throw new Error(`Cora recusou o boleto (HTTP ${r.status}): ${JSON.stringify(r.corpo).slice(0, 300)}`);
  }
  return paraBoleto(r.corpo);
}

export async function consultarBoleto(id: string): Promise<Boleto> {
  const r = await chamar("GET", `/v2/invoices/${encodeURIComponent(id)}`);
  if (r.status !== 200) throw new Error(`Cora não achou o boleto ${id} (HTTP ${r.status})`);
  return paraBoleto(r.corpo);
}

export async function registrarWebhook(url: string) {
  return chamar("POST", "/endpoints/", { url, resource: "invoice", trigger: "paid" }, randomUUID());
}

export async function listarWebhooks() {
  return chamar("GET", "/endpoints/");
}
