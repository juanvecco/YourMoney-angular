# Quickstart: cobrança Asaas

## Estado inicial esperado

Sem configuração comercial e credenciais, `GET /api/cobranca` deve informar que a cobrança está temporariamente indisponível. Nenhum usuário pode abrir Checkout, e o acesso existente ao produto permanece igual.

Enquanto a cobrança estiver desativada ou incompleta, a API não consulta as tabelas de cobrança; o script PostgreSQL só é necessário antes de habilitar uma configuração completa.

## Configuração de sandbox (pendente de dados externos)

O preço comercial e as credenciais da conta Asaas ainda não foram fornecidos nem configurados. Portanto, esta feature permanece inativa e o fluxo de compra sandbox ainda não foi validado. Os valores entre `<...>` abaixo são marcadores de posição, não valores configurados: não copie esses textos literalmente como configuração. Quando houver conta sandbox e aprovação comercial, configure os valores reais em User Secrets ou variáveis de ambiente do processo; não salve segredos em arquivos rastreados nem os compartilhe em chats.

- `Billing__Enabled=true`
- `Billing__MonthlyValue=<valor aprovado, não definido nesta feature>`
- `Billing__Description=Assinatura YourMoney`
- `Billing__FirstChargeOffsetDays=<intervalo aprovado entre checkout e primeira cobrança, de 1 a 30 dias>`
- `Billing__AsaasApiBaseUrl=https://api-sandbox.asaas.com/v3`
- `Billing__AsaasCheckoutUrlPrefix=<prefixo HTTPS de Checkout sandbox confirmado na conta>`
- `Billing__AsaasApiKey=<chave sandbox>`
- `Billing__AsaasWebhookToken=<token dedicado, diferente da chave API e com ao menos 32 caracteres>`
- `Billing__PublicAppUrl=<origem HTTPS para retorno>`

É necessário receber o preço aprovado, chave de API sandbox, token exclusivo do webhook, origem pública HTTPS e prefixo HTTPS de Checkout sandbox confirmado na conta. Configuração incompleta deve manter `Billing__Enabled` desativado e não pode iniciar cobrança.

## Fluxo para conferir

1. Fazer login com uma conta de sandbox/autorizada e abrir Configurações → Cobrança.
2. Conferir valor mensal, renovação e texto sobre cancelamento antes do link.
3. Continuar para a página HTTPS do Checkout Asaas e preencher os dados exclusivamente no domínio do provedor.
4. Retornar ao YourMoney: até evento `CHECKOUT_PAID` e criação da assinatura, a tela deve dizer que está confirmando.
5. Entregar eventos Checkout, assinatura e cobrança via webhook com `asaas-access-token`; repetir um evento para confirmar idempotência e simular chegada fora de ordem.
6. Encerrar pelo YourMoney e conferir `SUBSCRIPTION_DELETED` antes de exibir “encerrada”; conferir que cobranças pendentes/vencidas vinculadas foram removidas e pagamentos confirmados permanecem.

## Verificação de build

- `npm run build` em `YourMoneyAngular-billing`.
- `dotnet build YourMoney.sln` em `YourMoney-billing`.
- Não executar compras reais. Nenhum fluxo sandbox é considerado validado até usar uma conta Asaas de sandbox configurada.
