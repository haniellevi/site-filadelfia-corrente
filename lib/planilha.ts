// Grava as inscrições na planilha ACAMPAMENTO - SECRETARIA (aba "inscrição 2027")
// através do Apps Script em apps-script/Inscricao2027.gs, publicado como App da Web.
// Variáveis de ambiente:
//   APPS_SCRIPT_URL      URL do App da Web (termina em /exec)
//   APPS_SCRIPT_SEGREDO  opcional: mesma senha da propriedade SEGREDO do script
// A URL do App da Web só fica no servidor; trate-a como senha.

export async function gravarLinhas(linhas: (string | number)[][]) {
  const url = process.env.APPS_SCRIPT_URL;
  const segredo = process.env.APPS_SCRIPT_SEGREDO;
  if (!url) throw new Error("Falta APPS_SCRIPT_URL");
  // O Apps Script responde com um redirecionamento; o fetch segue e lê a resposta.
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ segredo: segredo ?? "", linhas }),
    redirect: "follow",
  });
  const texto = await r.text();
  let j: any = null;
  try {
    j = JSON.parse(texto);
  } catch {}
  if (!r.ok || !j?.ok) throw new Error(`Planilha recusou a gravação: ${j?.erro ?? r.status}`);
}
