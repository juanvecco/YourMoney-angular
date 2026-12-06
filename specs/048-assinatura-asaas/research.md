# Research: Cobrança recorrente com Asaas

**Data da consulta**: 2026-12-06

## Decisões e evidências

### 1. Checkout recorrente de cartão como primeira forma

- A documentação “Checkout com Assinatura (recorrente)” define `chargeTypes = RECURRENT`, `subscription.cycle = MONTHLY` e `billingTypes = [CREDIT_CARD]`; após o pagador completar o Checkout, o Asaas cria a assinatura.
- O Checkout hospeda o formulário de pagamento. Se o YourMoney não enviar `customer` nem `customerData`, o pagador informa seus dados diretamente na página Asaas. Isso evita o YourMoney coletar número do cartão, CVV ou CPF/CNPJ.
- O Checkout devolve ID; o link é `https://asaas.com/checkoutSession/show?id=<id>` em produção. A URL só é montada no backend a partir do ID retornado.
- Fontes: [Checkout com Assinatura](https://docs.asaas.com/docs/checkout-com-assinatura-recorrente), [Como informar dados do cliente](https://docs.asaas.com/docs/como-informar-os-dados-do-cliente), [Link do Checkout](https://docs.asaas.com/docs/link-do-checkout-e-redirecionamento-do-cliente).

### 2. Confirmação por webhook, não pelo redirecionamento

- Checkout tem eventos `CHECKOUT_CREATED`, `CHECKOUT_PAID`, `CHECKOUT_CANCELED` e `CHECKOUT_EXPIRED`. A URL de retorno apenas navega o pagador; não confirma pagamento.
- As notificações usam o header `asaas-access-token`, distinto da API key; eventos podem ser reenviados, então o ID do evento precisa ter unicidade/idempotência.
- Para acompanhar recorrência, há eventos de assinatura `SUBSCRIPTION_CREATED`, `SUBSCRIPTION_UPDATED`, `SUBSCRIPTION_INACTIVATED` e `SUBSCRIPTION_DELETED`; pagamentos continuam tendo eventos próprios.
- Campos de vencimento de assinatura podem vir como data ou data/hora ISO; a integração extrai a data do provedor antes de convertê-la para o fuso de São Paulo.
- O ciclo de cada cobrança informa estados como recebida, vencida, recusada, estornada e contestada; esses estados são exibidos separadamente do estado da assinatura.
- Fontes: [Eventos do Checkout](https://docs.asaas.com/docs/eventos-para-checkout), [Eventos de assinatura](https://docs.asaas.com/docs/eventos-para-assinaturas), [Eventos de cobrança](https://docs.asaas.com/docs/webhook-para-cobrancas), [Idempotência em webhooks](https://docs.asaas.com/docs/how-to-implement-idempotence-in-webhooks).

### 3. Pix Automático não será habilitado por suposição

- O Asaas oferece autorização Pix Automático opcional para assinaturas aptas criadas via `POST /v3/subscriptions`. A cobrança é paga ou agendada, e a autorização aparece no app do banco do pagador; se ele não autorizar, as cobranças seguem comuns. A disponibilidade depende da conta e dos parâmetros do ciclo.
- Esse guia não descreve o Checkout recorrente hospedado como um caminho de Pix Automático. A documentação detalhada de Checkout recorrente descreve cartão; por isso o suporte Pix exige validação separada em sandbox e elegibilidade confirmada antes de ser anunciado.
- Fonte: [Oferta automática de Pix Automático em assinaturas via API](https://docs.asaas.com/docs/oferta-autom%C3%A1tica-de-pix-autom%C3%A1tico-em-assinaturas-via-api).

## Opções consideradas

| Opção | Adequação à primeira entrega | Decisão |
|---|---|---|
| Checkout hospedado recorrente por cartão | Fluxo recorrente está documentado, coleta de cartão fica no provedor e reduz a coleta de dados pelo YourMoney | Usar como primeiro fluxo técnico, condicionado a preço/conta aprovados |
| Pix manual por mês | Obriga o cliente a lembrar e repetir o pagamento; não atende o objetivo de reduzir etapas | Não usar como método principal |
| Pix Automático em assinatura via API | Bom potencial para público que prefere Pix, mas depende de elegibilidade e de fluxo diferente do Checkout hospedado | Fase posterior, após sandbox e revisão da coleta mínima de dados |

## Limitações

- Não há conta Asaas sandbox/prod nem preço aprovado neste ambiente. Não será realizada transação.
- Este é um levantamento documental e estático; o fluxo recorrente não foi exercitado em sandbox.
- Antes de habilitar cobrança, confirmar as configurações exigidas pelo plano comercial, a política de cancelamento/acesso e os eventos de webhook habilitados na conta.
