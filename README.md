# Site Filadélfia Corrente

Repositório do site novo da Igreja Batista Filadélfia Internacional de Corrente. Por enquanto ele tem só a
inscrição do ACAMP 2027. O resto do site vai ser construído depois.

## Inscrição ACAMP 2027

- Formulário: `public/acamp/inscricao.html`, servido em `/acamp/inscricao`. Página independente, sem framework.
  Abra `/acamp/inscricao#teste` para simular a data da inscrição (só muda a conta na tela).
- `POST /api/acamp/inscricao`: valida, recalcula o valor no servidor (`lib/acamp/precos.ts`) e grava na aba
  "inscrição 2027" da planilha ACAMPAMENTO - SECRETARIA, uma linha por pessoa. Os dados de pagamento da
  inscrição (total, forma, parcelas) ficam só na primeira linha de cada inscrição. Quem grava é o Apps Script
  em `apps-script/Inscricao2027.gs`. Os boletos são gerados pela secretaria a partir da planilha.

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

1. Na planilha, Extensões > Apps Script: cole `apps-script/Inscricao2027.gs` (as instruções estão no topo do
   arquivo), implante como App da Web (a senha `SEGREDO` é opcional).
2. No Vercel (Settings > Environment Variables), cadastre `APPS_SCRIPT_URL` (e `APPS_SCRIPT_SEGREDO`, se criou a senha).

### Desenvolvimento

```bash
npm install
npm test        # regras de valor e parcelas
npm run dev
```
