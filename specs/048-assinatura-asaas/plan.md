# Implementation Plan: Cobrança recorrente acessível com Asaas

**Branch**: `codex/048-billing-asaas` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

## Summary

Adicionar uma jornada de assinatura mensal por cartão que abre o Checkout hospedado pelo Asaas, apresenta preço e renovação antes de sair do YourMoney, e registra os estados confirmados pelo webhook. A primeira versão ficará inativa enquanto preço e credenciais não estiverem configurados. Não altera o acesso atual nem inicia cobrança em produção. Pix Automático fica para uma etapa posterior após validação do fluxo e da elegibilidade Asaas.

## Technical Context

**Language/Version**: TypeScript 5.8 / Angular 20.1; C# / .NET 10
**Primary Dependencies**: Angular standalone, HttpClient/RxJS, ASP.NET Core API, Identity/JWT, EF Core, Asaas Checkout API
**Storage**: Tabelas aditivas no `ApplicationDbContext` de identidade; secrets e preço em configuração segura do servidor
**Testing**: Testes não serão adicionados nem executados nesta solicitação; validar com `npm run build` e `dotnet build YourMoney.sln`. O fluxo real requer sandbox Asaas configurado e não pode ser confirmado neste ambiente.
**Target Platform**: Web móvel e desktop em pt-BR; API YourMoney hospedada no Render
**Project Type**: Angular SPA + ASP.NET Core REST API em repositórios separados
**Performance Goals**: Consultar estado sem polling contínuo; criação de Checkout limitada ao necessário; webhooks idempotentes
**Constraints**: Não escolher preço, plano comercial, intervalo para a primeira cobrança, período grátis ou política de inadimplência; não coletar PAN, CVV ou CPF/CNPJ no YourMoney; não habilitar cobrança real, gate de acesso, Pix Automático ou configuração de conta; não incluir secrets no Git
**Scale/Scope**: Área de cobrança dentro da aba de Configurações, contrato REST privado, adaptação de Checkout recorrente Asaas por cartão e endpoint público de webhook; sem mudanças às áreas financeiras pessoais

## Constitution Check

- **Domain boundary**: Angular standalone dentro de Configurações; API e persistência em `YourMoney.Api` e `ApplicationDbContext`. Não usar o scaffold .NET da raiz.
- **Typed REST contract**: Ver [contracts/billing.md](contracts/billing.md) para oferta/estado, criação do Checkout, cancelamento e webhook.
- **Authentication and authorization**: Consultar, criar ou cancelar exige bearer JWT e usa somente o ID do usuário autenticado. Somente webhook é anônimo, protegido por token exclusivo de webhook. O interceptor existente permanece ativo.
- **Financial correctness and localization**: Não há cálculo financeiro. Valor é `decimal` vindo da configuração/Asaas e formatado como BRL; vencimentos como datas `pt-BR`.
- **Dashboard analytics**: Nenhum dashboard financeiro ou gráfico é alterado; dados pessoais não entram em analytics.
- **Verification**: Build de Angular e da solução .NET. Testes omitidos por instrução de execução vigente; limitação e dependência do sandbox estão registradas.

## Research Summary

Ver [research.md](research.md). A documentação oficial do Asaas confirma que o Checkout hospedado recorrente cria assinatura de cartão. Ele retorna ID, que forma o link público; a confirmação vem de webhooks, com token próprio e processamento idempotente. O Checkout pode deixar os dados do pagador para preenchimento no Asaas ao omitir `customer` e `customerData`. A oferta de Pix Automático está documentada para assinaturas criadas via API, com pré-requisitos de elegibilidade, e não foi confirmada no fluxo de Checkout recorrente; por isso não será anunciada nem ativada nesta versão.

## Design Decisions

1. Uma oferta mensal configurável no servidor será retornada apenas se `Billing:Enabled`, valor, descrição, intervalo da primeira cobrança, URLs públicas e credenciais Asaas estiverem válidos. Sem isso, a API responde estado “indisponível por enquanto”, sem preço fictício, e a UI não mostra ação de contratação.
2. O Checkout usa `billingTypes: [CREDIT_CARD]`, `chargeTypes: [RECURRENT]` e `subscription.cycle: MONTHLY`. O servidor não envia `customer`/`customerData`: o Asaas coleta os dados de pagamento e cadastro diretamente.
3. `externalReference` será um identificador aleatório da tentativa, nunca nome, e-mail ou ID de usuário. Armazenar o ID Asaas do Checkout junto à conta Identity.
4. Retorno do navegador serve apenas para exibir “confirmando”. Estados de checkout/assinatura são atualizados por webhook e endpoint privado de estado.
5. Webhook valida `asaas-access-token`, registra ID de evento com índice único e processa eventos allowlisted de Checkout, assinatura e cobrança. O payload bruto e dados pessoais não são persistidos. Eventos não mapeados são ignorados sem falha; alertas de atraso/recusa são separados do estado da assinatura.
6. Checkout, assinatura e eventos ficam no banco de identidade, sem qualquer ligação ao AppDb financeiro.
7. O titular pode cancelar assinatura ativa em Configurações. Cancelamento solicitado não será apresentado como concluído até resposta confirmatória do provedor/evento. Como o produto não tem ainda política aprovada de acesso após cancelamento, não haverá bloqueio de acesso nesta feature.
8. Pix Automático, preço, planos, trial, regras de inadimplência, paywall/gate, emissão fiscal e produção ficam fora do escopo. A migração do esquema pode ser aplicada localmente, mas produção requer setup e validação sandbox antes de habilitar.

9. Encerrar uma assinatura chama a remoção permanente no Asaas; cobranças pendentes/vencidas ligadas à recorrência são removidas, pagamentos confirmados permanecem e o acesso local não muda.

## Project Structure

```text
YourMoneyAngular-billing/specs/048-assinatura-asaas/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/billing.md
└── tasks.md

YourMoneyAngular/src/app/
├── components/configuracao/configuracao-page/configuracao-page.ts
├── components/configuracao/configuracao-page/configuracao-page.html
├── components/configuracao/configuracao-page/configuracao-page.css
├── models/cobranca.model.ts
└── services/cobranca.service.ts

YourMoney/src/
├── YourMoney.Api/Configuration/AsaasBillingOptions.cs
├── YourMoney.Api/Controllers/CobrancaController.cs
├── YourMoney.Api/Services/AsaasCheckoutService.cs
├── YourMoney.Infrastructure/Data/ApplicationDbContext.cs
└── YourMoney.Infrastructure/Migrations/ApplicationDb/
```

**Structure Decision**: A feature de cliente vive em Configurações, já autenticada e protegida; o webhook fica no controller de cobrança do projeto API ativo. Os registros usam o Identity/ApplicationDbContext e não os dados financeiros do usuário.

## Complexity Tracking

Sem violações da constituição. A verificação de testes fica adiada conforme instrução vigente; os builds são a checagem automatizada desta entrega.
