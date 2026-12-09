# Site Filadélfia Corrente

Repositório do site novo da Igreja Batista Filadélfia Internacional de Corrente. Por enquanto ele tem só a
inscrição do ACAMP 2027. O resto do site vai ser construído depois.

## Inscrição ACAMP 2027

- Formulário: `public/acamp/inscricao.html`, servido em `/acamp/inscricao`. Página independente, sem framework.
  Abra `/acamp/inscricao#teste` para simular a data da inscrição (só muda a conta na tela).
- `POST /api/acamp/inscricao`: valida, recalcula o valor no servidor (`lib/acamp/precos.ts`) e grava a inscrição
  numa planilha do Google, nas abas "Inscrições" (pagador, total, parcelas) e "Participantes" (uma linha por
  pessoa). As abas e os cabeçalhos são criados sozinhos na primeira inscrição. Os boletos são gerados pela
  secretaria a partir da planilha.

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

1. Crie uma conta de serviço no Google Cloud com a API do Google Sheets ativada e gere uma chave JSON.
2. Crie a planilha e compartilhe com o e-mail da conta de serviço como Editor.
3. No Vercel, cadastre `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` e `GOOGLE_PRIVATE_KEY`.

### Desenvolvimento

```bash
npm install
npm test        # regras de valor e parcelas
npm run dev
```
