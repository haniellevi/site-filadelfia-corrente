/**
 * Recebe as inscrições do formulário do ACAMP 2027 e grava na aba "inscrição 2027"
 * da planilha ACAMPAMENTO - SECRETARIA.
 *
 * Como instalar (uma vez):
 * 1. Na planilha, abra Extensões > Apps Script, apague o que estiver lá e cole este arquivo.
 * 2. (Opcional, mais seguro) Em Configurações do projeto > Propriedades do script, crie a propriedade
 *    SEGREDO com uma senha longa e use a mesma senha na variável APPS_SCRIPT_SEGREDO do Vercel.
 * 3. Implantar > Nova implantação > tipo "App da Web".
 *    Executar como: Eu. Quem pode acessar: Qualquer pessoa.
 * 4. Autorize, copie a URL do app da Web e coloque na variável APPS_SCRIPT_URL do Vercel.
 */
var ABA = 'inscrição 2027';
var COLUNAS = [
  'Data', 'Código', 'Tipo', 'Nome', 'Nascimento', 'Idade', 'Parentesco', 'Líder de célula',
  'Necessidade especial', 'Hospedagem', 'Gincana', 'Valor da pessoa (R$)', 'Regra',
  'Pagador', 'CPF', 'WhatsApp', 'E-mail', 'Total da inscrição (R$)', 'Forma',
  'Parcela 1 (R$)', 'Vencimento 1', 'Parcela 2 (R$)', 'Vencimento 2', 'Situação'
];

function doPost(e) {
  var dados;
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (err) {
    return resposta({ ok: false, erro: 'json' });
  }
  var segredo = PropertiesService.getScriptProperties().getProperty('SEGREDO');
  if (segredo && dados.segredo !== segredo) return resposta({ ok: false, erro: 'nao autorizado' });
  if (!Array.isArray(dados.linhas) || !dados.linhas.length) return resposta({ ok: false, erro: 'sem linhas' });

  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    var planilha = SpreadsheetApp.getActiveSpreadsheet();
    var aba = planilha.getSheetByName(ABA) || planilha.insertSheet(ABA);
    if (aba.getLastRow() === 0) {
      aba.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS]).setFontWeight('bold');
      aba.setFrozenRows(1);
    }
    var linhas = dados.linhas.map(function (l) {
      var x = l.slice(0, COLUNAS.length);
      while (x.length < COLUNAS.length) x.push('');
      return x;
    });
    var inicio = aba.getLastRow() + 1;
    var faixa = aba.getRange(inicio, 1, linhas.length, COLUNAS.length);
    // Texto puro, para o Google não transformar CPF, telefone e datas em números.
    faixa.setNumberFormat('@');
    linhas.forEach(function (l, i) {
      if (typeof l[5] === 'number') aba.getRange(inicio + i, 6).setNumberFormat('0');
      [11, 17, 19, 21].forEach(function (c) {
        if (typeof l[c] === 'number') aba.getRange(inicio + i, c + 1).setNumberFormat('#,##0.00');
      });
    });
    faixa.setValues(linhas);
  } finally {
    trava.releaseLock();
  }
  return resposta({ ok: true });
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
