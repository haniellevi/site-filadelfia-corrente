// Grava as inscrições na planilha ACAMPAMENTO - SECRETARIA (aba "inscrição 2027")
// através do Apps Script em apps-script/Inscricao2027.gs, publicado como App da Web.
// Variáveis de ambiente:
//   APPS_SCRIPT_URL      URL do App da Web (termina em /exec)
//   APPS_SCRIPT_SEGREDO  mesma senha da propriedade SEGREDO do script

export async function gravarLinhas(linhas: (string | number)[][]) {
  const url = process.env.APPS_SCRIPT_URL;
  const segredo = process.env.APPS_SCRIPT_SEGREDO;
  if (!url || !segredo) throw new Error("Faltam APPS_SCRIPT_URL ou APPS_SCRIPT_SEGREDO");
  // O Apps Script responde com um redirecionamento; o fetch segue e lê a resposta.
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ segredo, linhas }),
    redirect: "follow",
  });
  const texto = await r.text();
  let j: any = null;
  try {
    j = JSON.parse(texto);
  } catch {}
  if (!r.ok || !j?.ok) throw new Error(`Planilha recusou a gravação: ${j?.erro ?? r.status}`);
}
