# Feature Specification: Cobrança recorrente acessível com Asaas

**Feature Branch**: `codex/048-billing-asaas`
**Created**: 2026-12-06
**Status**: Implementação local concluída; validação sandbox pendente
**Input**: User direction: continue YourMoney for older adults and choose the recommended billing approach.

## User Scenarios & Testing

### User Story 1 - Entender e iniciar uma assinatura (Priority: P1)

Como pessoa usuária do YourMoney, quero entender o valor, a periodicidade e a forma de cobrança antes de contratar, para decidir com segurança e concluir o pagamento em um ambiente confiável.

**Why this priority**: A cobrança é o primeiro passo para gerar receita, mas uma cobrança recorrente sem preço, periodicidade e confirmação claros prejudica a confiança, especialmente para quem precisa de uma jornada simples e previsível.

**Independent Test**: Com a cobrança habilitada e os dados comerciais configurados, uma pessoa autenticada consegue ler a oferta e abrir o Checkout recorrente hospedado pelo Asaas sem digitar dados de cartão ou documento no YourMoney.

**Acceptance Scenarios**:

1. **Given** cobrança configurada, **When** a pessoa abre a opção de assinatura, **Then** vê o valor em reais, a periodicidade, que haverá renovação e como cancelar antes de confirmar.
2. **Given** uma oferta clara, **When** a pessoa escolhe continuar, **Then** o sistema abre somente uma URL HTTPS de Checkout do Asaas para cobrança recorrente por cartão.
3. **Given** preço, conta ou credencial ainda não configurados, **When** a pessoa abre a área de cobrança, **Then** não recebe uma oferta inventada nem um botão que inicia uma cobrança; vê um estado informativo simples.
4. **Given** retorno do navegador após o Checkout, **When** nenhum webhook confirmou o resultado, **Then** o YourMoney mostra “Estamos confirmando seu pagamento” e não presume que foi pago.

---

### User Story 2 - Consultar a situação da cobrança (Priority: P2)

Como pessoa assinante, quero encontrar a situação atual da assinatura e a próxima cobrança em Configurações, para saber se preciso agir.

**Why this priority**: Estados compreensíveis e atualizados reduzem dúvida e contatos de suporte.

**Independent Test**: Com eventos de cobrança processados, a pessoa autenticada consulta seu estado sem acessar ou ver dados de outra conta.

**Acceptance Scenarios**:

1. **Given** assinatura confirmada, **When** a pessoa consulta a área, **Then** vê “Ativa”, o valor e a próxima data de cobrança quando esses dados forem confirmados pelo Asaas.
2. **Given** Checkout ainda pendente, expirado ou cancelado, **When** a pessoa consulta a área, **Then** vê uma mensagem em português que explica o estado e a ação disponível.
3. **Given** evento repetido ou recebido fora de ordem, **When** o sistema processa o evento, **Then** não duplica registros nem regride um estado confirmado sem evidência mais recente.

---

### User Story 3 - Cancelar sem dificuldade (Priority: P2)

Como pessoa assinante, quero localizar e confirmar o cancelamento com linguagem direta, para interromper renovações sem depender de uma conversa com o suporte.

**Why this priority**: Uma cobrança recorrente exige uma saída fácil e previsível.

**Independent Test**: Uma assinatura ativa pode ser encerrada pelo titular; a tela informa o resultado confirmado pelo Asaas e o acesso atual ao produto não muda.

**Acceptance Scenarios**:

1. **Given** assinatura ativa, **When** a pessoa escolhe cancelar, **Then** recebe um resumo claro do efeito e precisa confirmar a ação.
2. **Given** cancelamento confirmado pelo Asaas, **When** a pessoa volta à área, **Then** vê que a assinatura terminou, que cobranças pendentes ou vencidas vinculadas foram removidas e que pagamentos já confirmados permanecem registrados.
3. **Given** falha ou resposta inconclusiva do provedor, **When** a pessoa solicita cancelamento, **Then** o YourMoney não afirma que cancelou e apresenta uma orientação segura para tentar novamente ou obter ajuda.

## Edge Cases

- Conta de cobrança, preço, chave de API ou token do webhook ausentes ou inválidos.
- Timeout na criação do Checkout: não repetir automaticamente uma operação de resultado incerto; permitir identificar o pedido existente.
- URL de Checkout ausente, inválida ou fora do domínio HTTPS autorizado do Asaas.
- Webhook sem token válido, duplicado, desconhecido, malformado ou recebido antes do retorno do navegador.
- Assinatura criada, atualizada ou cancelada no Asaas fora da interface do YourMoney.
- Duas tentativas de Checkout abertas para a mesma conta.
- Usuário tenta consultar ou cancelar uma assinatura pertencente a outra pessoa.
- Pagamento recusado, atraso, estorno, contestação ou próxima cobrança indisponível.

## Requirements

### Functional Requirements

- **FR-001**: O sistema MUST apresentar uma oferta recorrente somente quando preço, periodicidade, configuração da conta e integração estiverem preenchidos e válidos.
- **FR-002**: A oferta MUST informar valor em BRL, periodicidade, renovação automática e modo de cancelar antes de abrir o Checkout.
- **FR-003**: O sistema MUST abrir uma página HTTPS hospedada pelo Asaas para cobrança recorrente de cartão; dados completos de cartão e CPF/CNPJ MUST NOT ser coletados nem enviados pelo YourMoney.
- **FR-004**: O sistema MUST guardar somente identificadores do provedor, referência opaca à conta, estado, valor configurado e datas necessárias para o ciclo da assinatura.
- **FR-005**: O estado financeiro MUST ser confirmado por webhooks autenticados do Asaas, nunca por query string ou URL de retorno do navegador.
- **FR-006**: O processamento de webhooks MUST ser idempotente pelo ID do evento, tolerar campos adicionais e mapear eventos de Checkout, assinatura e ciclo da cobrança, sem regredir um estado final por eventos atrasados.
- **FR-007**: A pessoa autenticada MUST consultar somente sua própria assinatura e MUST encontrar o estado na área de Configurações.
- **FR-008**: O titular MUST conseguir solicitar cancelamento com confirmação explícita e receber uma descrição verdadeira do efeito e do estado final.
- **FR-009**: Erros de configuração, indisponibilidade e falhas de pagamento MUST ser apresentados em português claro, sem expor segredos ou respostas técnicas internas.
- **FR-010**: A área de cobrança MUST usar texto de conteúdo com pelo menos 18 CSS px e alvos interativos de pelo menos 48 × 48 CSS px. Todos os controles MUST ter rótulos acessíveis, funcionar por teclado e exibir foco de teclado visível. Mensagens de estado e erro MUST ser anunciadas às tecnologias assistivas. As combinações de cor MUST atender ao nível AA das WCAG 2.2. A linguagem MUST ser direta, sem jargão ou tom infantil.
- **FR-011**: Analytics MUST NOT receber nome, e-mail, CPF/CNPJ, cartão, token de pagamento nem detalhes financeiros pessoais.
- **FR-012**: Pix Automático MUST NOT ser anunciado ou tratado como disponível nesta primeira integração. Sua adoção requer validação sandbox da elegibilidade e do fluxo Asaas de assinatura/API, com autorização explícita do pagador.
- **FR-013**: A falta de preço ou conta Asaas MUST NOT bloquear o acesso atual ao produto nem iniciar cobrança.
- **FR-014**: O backend MUST permitir no máximo um Checkout ou assinatura pendente/ativa por conta, inclusive em solicitações concorrentes.
- **FR-015**: O cancelamento MUST encerrar a assinatura no Asaas e informar claramente o efeito sobre cobranças pendentes, vencidas e já pagas.

### Architecture & Security Requirements

- **ASR-001**: A área de cobrança é privada e exige JWT; o endpoint de webhook é público apenas para receber eventos do Asaas e validar token próprio do webhook.
- **ASR-002**: O frontend usa endpoints tipados em `environment.apiUrl` para obter a oferta/estado, iniciar Checkout e solicitar cancelamento. O backend usa API Asaas via segredo de servidor; browser não recebe chave de API.
- **ASR-003**: Valores e datas exibidos devem vir da configuração comercial validada ou de estado confirmado pelo provedor; exibir valores em BRL e datas `pt-BR`.
- **ASR-004**: A interface cobre carregando, não configurado, pendente, ativo, cancelado, cobrança em atraso/recusada/estornada, erro, confirmação de cancelamento e falha de comunicação.
- **ASR-005**: Mudanças de esquema são aditivas no `ApplicationDbContext` de identidade, sem armazenar PAN, código de segurança, CPF/CNPJ ou cópia de dados completos do checkout.

### Key Entities

- **CobrancaAssinatura**: associação entre usuário autenticado, referência interna opaca, IDs Asaas do Checkout/assinatura, método, estado e datas de renovação/cancelamento.
- **AsaasWebhookEvent**: ID único do evento, tipo, identificadores de checkout/assinatura/pagamento e data de recebimento, para autenticar e processar cada evento uma vez.
- **OfertaCobranca**: configuração de valor, periodicidade, descrição, ambiente e estado habilitado; nunca contém credenciais.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Uma pessoa consegue identificar valor, frequência e condição de renovação antes de sair para o Checkout.
- **SC-002**: Nenhum dado de cartão ou CPF/CNPJ é inserido no domínio YourMoney durante o Checkout.
- **SC-003**: Retornos do navegador sem webhook não ativam uma assinatura.
- **SC-004**: Reentregas do mesmo webhook não criam alterações ou cobranças duplicadas.
- **SC-005**: O titular consegue localizar a situação e o caminho de cancelamento em Configurações.
- **SC-006**: Sem preço e credenciais configurados, nenhuma cobrança pode ser iniciada e o acesso atual não muda.
- **SC-007**: Duas solicitações simultâneas para a mesma conta não criam dois Checkouts recorrentes.
- **SC-008**: Após confirmação de encerramento, a interface não exibe uma próxima cobrança como se a recorrência ainda estivesse ativa.
- **SC-009**: A área de cobrança usa texto de conteúdo de pelo menos 18 CSS px e alvos de pelo menos 48 × 48 CSS px; os controles são operáveis por teclado com foco visível, estados e erros são anunciados a tecnologias assistivas e as combinações de cor atendem WCAG 2.2 nível AA.

## Assumptions

- A primeira versão é uma assinatura recorrente mensal por cartão via Checkout hospedado Asaas; o valor não foi aprovado e não será inventado. Ao encerrar, será usada a remoção permanente da assinatura no Asaas, que também remove cobranças pendentes ou vencidas vinculadas; pagamentos confirmados não são estornados.
- A conta Asaas, elegibilidade, preço, ciclo contratual, textos legais e segredos de webhook/API serão fornecidos em configuração segura antes de habilitar o fluxo.
- A integração não altera o acesso ao YourMoney nem cobra usuários até existir uma política comercial aprovada e testes sandbox completos.
- Pix Automático pode ser uma evolução: a documentação atual descreve a oferta opcional em assinaturas criadas pela API e sujeita a elegibilidade; esse fluxo não foi confirmado para o Checkout recorrente hospedado.
- Não estão incluídos preço, planos, período grátis, regras de inadimplência/acesso, split, nota fiscal ou cobrança real em produção.
