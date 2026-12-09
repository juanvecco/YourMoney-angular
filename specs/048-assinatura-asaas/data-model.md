# Modelo de dados: Cobrança Asaas

## CobrancaAssinatura

Registro por tentativa/assinatura que associa identidade local a uma recorrência remota.

| Campo | Tipo | Regra |
|---|---|---|
| Id | Guid | Chave primária local |
| UserId | string (até 450) | ID do Identity; não e-mail |
| OpenUserId | string (até 450), opcional | Mantém o slot único da conta enquanto há checkout/assinatura pendente ou ativa; vazio em tentativas encerradas |
| ExternalReference | string (até 80) | Aleatório e opaco; enviado ao Asaas |
| CheckoutId | string (até 80), opcional | ID devolvido pelo Asaas |
| AsaasCustomerId | string (até 80), opcional | Somente identificador do provedor |
| AsaasSubscriptionId | string (até 80), opcional | Somente identificador do provedor |
| Status | enum/string | CriandoCheckout, AguardandoPagamento, Ativa, CancelamentoPendente, Cancelada, Expirada, FalhaConfirmada ou CriacaoInconclusiva |
| PaymentStatus | string | nao_iniciado, aguardando_pagamento, em_analise, pago, em_atraso, recusado, estornado, estorno_parcial, em_contestacao ou removido |
| PaymentMethod | string | CREDIT_CARD nesta versão |
| Value | decimal(18,2) | Valor configurado para a oferta; sem valor padrão |
| Currency | string (3) | BRL |
| Cycle | string | MONTHLY |
| NextDueAtUtc | DateTime?, opcional | Próxima data confirmada pelo provedor |
| AsaasPaymentId | string (até 80), opcional | Identificador da cobrança mais recente |
| PaymentUrl | string (até 500), opcional | Link HTTPS de detalhes de cobrança do Asaas, somente se o host for validado |
| PaymentDueAtUtc | DateTime?, opcional | Vencimento da cobrança mais recente |
| CreatedAtUtc / UpdatedAtUtc | DateTime | Instantes UTC |
| CancelRequestedAtUtc | DateTime?, opcional | Solicitação local de cancelamento |

Índices: `ExternalReference` único; `CheckoutId` e `AsaasSubscriptionId` únicos quando presentes; `OpenUserId` único enquanto preenchido; consulta por `UserId` + `CreatedAtUtc`. O sistema não mantém PAN, CVV, CPF/CNPJ, e-mail de cobrança, endereço ou payload bruto.

## AsaasWebhookEvent

Envelope mínimo para deduplicar e reconciliar eventos recebidos.

| Campo | Tipo | Regra |
|---|---|---|
| Id | Guid | Chave primária local |
| ProviderEventId | string (até 160) | Único por evento Asaas |
| EventType | string (até 80) | Evento recebido |
| CheckoutId | string (até 80), opcional | Identificador relacionado |
| SubscriptionId | string (até 80), opcional | Identificador relacionado |
| PaymentId | string (até 80), opcional | Identificador relacionado |
| CustomerId | string (até 80), opcional | Necessário apenas para reconciliar eventos fora de ordem |
| ProviderStatus | string (até 40), opcional | Estado relevante, sem dados cadastrais |
| ProviderDueDate | string (até 32), opcional | Próximo vencimento da assinatura ou da cobrança, conforme o evento |
| PaymentUrl | string (até 500), opcional | Link Asaas validado para a fatura |
| ReceivedAtUtc / ProcessedAtUtc | DateTime | Recebimento e processamento |

Índice único em `ProviderEventId`. Conteúdo original do webhook não é persistido.

## Oferta

Não é tabela. É configuração de servidor:

- `Enabled` (padrão falso)
- `MonthlyValue` (ausente até aprovação comercial)
- `Description`
- `Billing:AsaasApiKey` e `Billing:AsaasWebhookToken` em secrets/ambiente
- ambiente/base URL e URL pública da aplicação

Sem configuração completa, API retorna indisponível e não cria tentativa nem Checkout.
