# Tasks: Cobrança recorrente acessível com Asaas

**Input**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/billing.md`
**Tests**: Omitidos conforme instrução vigente; executar apenas os builds definidos no plano.

## Phase 1: Base e persistência

- [x] T001 [P] Criar entidades `CobrancaAssinatura` e `AsaasWebhookEvent` em `YourMoney/src/YourMoney.Infrastructure/Data/` e mapeá-las no `ApplicationDbContext`.
- [x] T002 Gerar migrações do banco de identidade e script PostgreSQL para as tabelas e índices descritos em `data-model.md`, mantendo compatibilidade SQL Server/PostgreSQL.
- [x] T003 [P] Criar opções tipadas `AsaasBillingOptions` com binding de configuração e estado inativo por padrão em `YourMoney/src/YourMoney.Api/Configuration/`.
- [x] T004 Registrar integração Asaas e serviço HTTP em `YourMoney/src/YourMoney.Api/Configuration/DependencyInjectionConfig.cs`.

## Phase 2: Jornada principal (P1)

- [x] T005 Implementar serviço de estado e criação de Checkout no backend em `YourMoney/src/YourMoney.Api/Services/AsaasCheckoutService.cs`, usando recurring card Checkout, referência opaca, valor configurado e sem `customerData`.
- [x] T006 Criar endpoints autenticados de oferta/estado e criação de Checkout em `YourMoney/src/YourMoney.Api/Controllers/CobrancaController.cs`; validar propriedade por Identity ID e URL Asaas.
- [x] T007 [P] Criar modelos tipados em `YourMoneyAngular-billing/src/app/models/cobranca.model.ts` e serviço REST em `src/app/services/cobranca.service.ts`.
- [x] T008 Adicionar seção Cobrança na página de Configurações em `YourMoneyAngular-billing/src/app/components/configuracao/configuracao-page/`, com conteúdo de pelo menos 18 CSS px, alvos de pelo menos 48 × 48 CSS px, estados indisponível/carregando/erro/pagamento pendente e oferta transparente.
- [x] T009 Implementar retorno do Checkout que mostra confirmação pendente e nunca interpreta query string como prova de pagamento.

## Phase 3: Webhooks e cancelamento (P2)

- [x] T010 Implementar endpoint anônimo de webhook Asaas com validação do token dedicado, allowlist, persistência idempotente e tolerância a campos desconhecidos no controller de cobrança.
- [x] T011 Processar eventos Checkout/assinatura/cobrança para atualizar IDs, método, estado e atraso sem guardar corpo original nem PII; reconciliar notificações fora de ordem e preservar estados finais.
- [x] T012 Implementar cancelamento autenticado no serviço e endpoint, sem confirmar conclusão antes de resposta/evento do Asaas.
- [x] T013 Exibir estado da assinatura, próxima cobrança e cancelamento em Configurações com mensagens acessíveis em pt-BR.

## Phase 4: Verificação

- [x] T014 Executar `npm run build` em `YourMoneyAngular-billing` e `dotnet build YourMoney.sln` em `YourMoney-billing`; corrigir erros.
- [x] T015 Revisar `git diff` e confirmar que nenhum preço fictício, chave, PII, transação real ou alteração de acesso foi introduzido.
- [ ] T016 Validar manualmente a área de cobrança com teclado e leitor de tela, conferir foco visível e medir as combinações de contraste para WCAG 2.2 nível AA.
- [x] T017 Fazer a API responder com cobrança indisponível sem consultar as tabelas novas quando a configuração de cobrança estiver incompleta.

## Dependências

- T002 depende de T001; T005/T006 dependem de T001/T003/T004; T008 depende de T007; T010/T011 dependem de T001/T004; T012/T013 dependem de T005/T006/T010/T011; T014/T015/T017 fecham a implementação local; T016 permanece pendente para validação manual de acessibilidade.
- O Checkout ficará inativo até conta, preço, callback e segredos serem configurados fora do código. Não publicar em produção nesta implementação.
- A conta sandbox e o fluxo real de compra/cancelamento não foram testados; preço aprovado, política comercial e credenciais válidas continuam necessários antes de ativar a oferta. A validação manual de acessibilidade também permanece pendente em T016.
