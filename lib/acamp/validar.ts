import { idadeNoEvento, type Tipo } from "./precos.ts";

export type Pessoa = {
  nome: string;
  nascimento: string; // DD/MM/AAAA
  idade: number;
  parentesco: string;
  lider: string; // vazio = não está em célula
  semCelula: boolean;
  necessidade: string; // vazio = não tem
  hospedagem: "Rede" | "Barraca";
  gincana: "Sim" | "Não";
};

export type Inscricao = {
  tipo: Tipo;
  pessoas: Pessoa[];
  pagador: { nome: string; cpf: string; whatsapp: string; email: string };
  forma: "avista" | "2x";
};

const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export function cpfValido(c: string) {
  const d = c.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += Number(d[i]) * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== Number(d[t])) return false;
  }
  return true;
}

/** Valida o corpo enviado pelo formulário. Devolve a inscrição limpa ou a lista de erros. */
export function validarInscricao(corpo: any): { ok: true; dados: Inscricao } | { ok: false; erros: string[] } {
  const erros: string[] = [];
  const tipo: Tipo = corpo?.tipo === "familia" ? "familia" : "individual";
  const brutas: any[] = Array.isArray(corpo?.pessoas) ? corpo.pessoas : [];
  if (tipo === "individual" && brutas.length !== 1) erros.push("Inscrição individual deve ter 1 pessoa.");
  if (tipo === "familia" && (brutas.length < 2 || brutas.length > 12)) erros.push("Família deve ter de 2 a 12 pessoas.");

  const pessoas: Pessoa[] = brutas.slice(0, 12).map((p, i) => {
    const n = i + 1;
    const nome = texto(p?.nome, 80);
    const nascimento = texto(p?.nascimento, 10);
    const idade = idadeNoEvento(nascimento);
    const semCelula = p?.semCelula === true;
    const lider = semCelula ? "" : texto(p?.lider, 80);
    const necessidade = p?.necessidade === "sim" ? texto(p?.necDesc, 300) : "";
    const hospedagem = p?.hosp === "Barraca" ? "Barraca" : p?.hosp === "Rede" ? "Rede" : null;
    const gincana = p?.gincana === "Sim" ? "Sim" : p?.gincana === "Não" ? "Não" : null;
    const parentesco = tipo === "familia" ? texto(p?.parentesco, 20) : "";
    if (nome.split(" ").length < 2) erros.push(`Pessoa ${n}: informe o nome completo.`);
    if (idade === null) erros.push(`Pessoa ${n}: data de nascimento inválida.`);
    if (!semCelula && !lider) erros.push(`Pessoa ${n}: informe o líder de célula ou marque que não está em célula.`);
    if (p?.necessidade !== "sim" && p?.necessidade !== "nao") erros.push(`Pessoa ${n}: responda sobre necessidade especial.`);
    if (p?.necessidade === "sim" && !necessidade) erros.push(`Pessoa ${n}: descreva a necessidade especial.`);
    if (!hospedagem) erros.push(`Pessoa ${n}: escolha rede ou barraca.`);
    if (!gincana) erros.push(`Pessoa ${n}: responda sobre a gincana.`);
    if (tipo === "familia" && !["Pai", "Mãe", "Filho(a)"].includes(parentesco)) erros.push(`Pessoa ${n}: escolha pai, mãe ou filho(a).`);
    return { nome, nascimento, idade: idade ?? 0, parentesco, lider, semCelula, necessidade, hospedagem: hospedagem ?? "Rede", gincana: gincana ?? "Não" };
  });

  const pagador = {
    nome: texto(corpo?.pagador?.nome, 60),
    cpf: texto(corpo?.pagador?.cpf, 14).replace(/\D/g, ""),
    whatsapp: texto(corpo?.pagador?.whatsapp, 14),
    email: texto(corpo?.pagador?.email, 60),
  };
  if (pagador.nome.split(" ").length < 2) erros.push("Informe o nome completo de quem vai pagar.");
  if (!cpfValido(pagador.cpf)) erros.push("CPF inválido.");
  if (!/^\d{2} 9 \d{4}-\d{4}$/.test(pagador.whatsapp)) erros.push("WhatsApp no formato 00 9 1122-0011.");
  if (pagador.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pagador.email)) erros.push("E-mail inválido.");

  const forma = corpo?.forma === "2x" ? "2x" : "avista";
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados: { tipo, pessoas, pagador, forma } };
}
