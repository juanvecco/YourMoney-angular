# Contrato: Cobrança recorrente

Base: `${environment.apiUrl}/cobranca`. Valor monetário enviado como decimal JSON e apresentado como BRL; datas em ISO-8601 e exibidas em `pt-BR`.

## GET `/api/cobranca`

**Auth**: JWT obrigatório; os dados sempre correspondem ao usuário autenticado.

**Resposta 200**:

```json
{
  "cobrancaDisponivel": true,
  "oferta": {
    "valor": 0,
    "moeda": "BRL",
    "periodicidade": "MENSAL",
    "forma": "Cartão de crédito",
    "descricao": "Assinatura YourMoney",
    "primeiraCobranca": "2027-01-15T03:00:00Z"
  },
  "assinatura": {
    "status": "aguardando_pagamento",
    "situacaoPagamento": "nao_iniciado",
    "valor": 0,
    "moeda": "BRL",
    "periodicidade": "MENSAL",
    "proximaCobranca": null,
    "vencimentoPagamento": null,
    "linkPagamento": null,
    "podeCancelar": false
  }
}
```

Sem oferta habilitada, `cobrancaDisponivel=false`, `oferta=null`; valor zero é apenas exemplo de esquema e nunca aceito como oferta configurada. Sem assinatura, `assinatura=null`.

## POST `/api/cobranca/checkout`

**Auth**: JWT obrigatório. Body vazio. Só uma tentativa pendente por usuário.

**Resposta 201**: `{ "checkoutUrl": "https://asaas.com/checkoutSession/show?id=...", "status": "aguardando_pagamento" }`.

**Erros**: `401` não autenticado; `409` tentativa já em aberto ou resultado inconclusivo; `503` oferta/provedor indisponível ou erro de integração. Respostas públicas não incluem API key, payload de erro remoto ou dados pessoais.

## POST `/api/cobranca/cancelar`

**Auth**: JWT obrigatório. Body vazio. O serviço encerra somente assinatura própria e ativa usando a remoção permanente da recorrência no Asaas; cobranças pendentes ou vencidas vinculadas são removidas pelo provedor, enquanto pagamentos confirmados permanecem registrados.

**Resposta 202**: `{ "status": "cancelamento_pendente" }`; estado final só aparece após confirmação do Asaas.

**Erros**: `401`; `404` sem assinatura cancelável; `409` cancelamento já solicitado; `503` provedor indisponível.

## POST `/api/cobranca/webhook/asaas`

**Auth**: endpoint anônimo para infraestrutura; exige comparação segura do header `asaas-access-token` com secret dedicado. Nunca usa a API key como token de webhook.

**Body**: envelope Asaas. Eventos da allowlist: Checkout `CHECKOUT_CREATED`, `CHECKOUT_PAID`, `CHECKOUT_CANCELED`, `CHECKOUT_EXPIRED`; assinatura `SUBSCRIPTION_CREATED`, `SUBSCRIPTION_UPDATED`, `SUBSCRIPTION_INACTIVATED`, `SUBSCRIPTION_DELETED`; cobrança `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_AWAITING_RISK_ANALYSIS`, `PAYMENT_AUTHORIZED`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`, `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_RESTORED`, `PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE`, `PAYMENT_AWAITING_CHARGEBACK_REVERSAL`.

**Resposta**: `200` após persistência e processamento idempotente; `401` token inválido; `400` corpo inválido; `500` em falha transitória de persistência para permitir reentrega. Eventos duplicados retornam `200` sem reaplicar efeitos. Campos adicionais não causam falha.

## Segurança e confirmação

- `externalReference` é identificador aleatório, não e-mail, CPF nem ID Identity.
- Checkout só pode abrir em `https://asaas.com` ou domínio sandbox fixo configurado em servidor; nunca usar uma URL recebida pelo cliente.
- URL de retorno mostra estado “confirmando”; apenas webhooks alteram estado de cobrança.
- Segredos ficam somente no ambiente do servidor; não registrar headers, chaves nem corpo completo.
