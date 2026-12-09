# Site Filadélfia Corrente

Repositório do site novo da Igreja Batista Filadélfia Internacional de Corrente. Por enquanto ele tem só a
inscrição do ACAMP 2027. O resto do site vai ser construído depois.

## Inscrição ACAMP 2027

- Formulário: `public/acamp/inscricao.html`, servido em `/acamp/inscricao`. Página independente, sem framework.
  Abra `/acamp/inscricao#teste` para simular a data da inscrição (só muda a conta na tela).
- `POST /api/acamp/inscricao`: valida, recalcula o valor no servidor (`lib/acamp/precos.ts`), gera os boletos
  com Pix no Cora e grava a inscrição no Google Sheets.
- `POST /api/acamp/cora-webhook`: aviso de pagamento do Cora. Consulta o boleto na API e atualiza a planilha.
- `/api/acamp/admin/registrar-webhook?token=ADMIN_TOKEN`: configuração única. Cria as abas da planilha e
  registra o aviso de pagamento no Cora.

### Regras de valor

| Quem | Até 31/12/2026 | A partir de 01/01/2027 |
| --- | --- | --- |
| Até 4 anos | grátis | grátis |
| 5 a 9 anos | R$ 180 | R$ 180 |
| 10 anos ou mais | R$ 270 | R$ 320 |
| Família com 3+ pessoas de 10 anos ou mais | R$ 270 | R$ 270 |

Idade contada em 05/02/2027. Pagamento à vista (vence em 5 dias) ou 2x no boleto (entrada em 5 dias e a 2ª
parcela igual 30 dias depois), o 2x só para inscrições até 31/12/2026.

### Configuração

Variáveis em `.env.example`. Cadastre no Vercel (Settings > Environment Variables), nunca no repositório.

1. **Cora:** no app ou Cora Web, Conta > Integrações > Integração Direta. Gere o Client ID e baixe o
   certificado (`certificate.pem`) e a chave (`private-key.key`). Comece com `CORA_AMBIENTE=stage`.
2. **Google Sheets:** crie uma conta de serviço no Google Cloud com a API do Sheets ativada, gere uma chave JSON
   e compartilhe a planilha com o e-mail da conta de serviço como Editor.
3. Depois do deploy, abra `/api/acamp/admin/registrar-webhook?token=SEU_ADMIN_TOKEN` uma vez.

### Desenvolvimento

```bash
npm install
npm test        # regras de valor e parcelas
npm run dev
```
