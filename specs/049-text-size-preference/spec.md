# Feature Specification: Ajuste do tamanho do texto

**Feature Branch**: `codex/049-text-size-preference`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User direction: Make YourMoney self-explanatory and intuitive for older adults. This first accessibility increment lets each person choose a comfortable text size.

## User Scenarios & Testing

### User Story 1 - Escolher um texto mais confortável (Priority: P1)

Uma pessoa que considera o texto pequeno abre Configurações, escolhe um tamanho maior e continua usando o YourMoney com a leitura ajustada.

**Why this priority**: The product is being shaped for older adults, and readable content supports every later financial task.

**Independent Test**: Open the text-size section, select each available size, and confirm that representative labels and content become easier to read without changing financial values.

**Acceptance Scenarios**:

1. **Given** a person with no saved preference, **When** they open the text-size section, **Then** the current choice is shown as “Padrão”.
2. **Given** the text-size choices, **When** the person selects “Grande” or “Muito grande”, **Then** the interface text increases and the selected choice is announced to assistive technology.
3. **Given** a larger text choice, **When** the person navigates to another page or reloads the application in the same browser, **Then** the choice remains active.
4. **Given** any selected size, **When** the person selects “Padrão”, **Then** the application returns to its default text presentation.

---

### User Story 2 - Usar a interface ampliada sem perder acesso às ações (Priority: P2)

Uma pessoa usa receitas, despesas, Dashboard e configurações com o texto ampliado e ainda consegue identificar e acionar os controles principais.

**Why this priority**: Larger text must remain useful across the financial journey, not only inside the preference screen.

**Independent Test**: Use the larger choices at a narrow mobile viewport and confirm that primary content and actions remain available without clipping or horizontal page scrolling.

**Acceptance Scenarios**:

1. **Given** “Muito grande” is active, **When** the person visits the Dashboard, receitas, despesas, investimentos, metas, Open Finance and Configurações, **Then** content reflows and primary actions remain visible and operable.
2. **Given** the person uses only a keyboard, **When** they change the preference, **Then** the control can be reached, operated and understood without a pointer.
3. **Given** the browser cannot save the preference, **When** the person selects a size, **Then** the new size still applies for the current session and the rest of the application continues working.

## Edge Cases

- A first visit or cleared browser storage starts at “Padrão”.
- A saved value that is unknown or corrupted is ignored and “Padrão” is used.
- Browser storage is unavailable: the selection applies until the page is closed or reloaded, without blocking navigation.
- At the largest size and narrow viewport, cards and long labels wrap; the user can still reach the primary actions.
- The selected size does not alter amounts, dates, calculations, data visibility, account access or subscription state.

## Requirements

### Functional Requirements

- **FR-001**: The application MUST provide three clearly named text-size choices: “Padrão”, “Grande” and “Muito grande”.
- **FR-002**: A person MUST be able to find and change the text size in Configurações without contacting support.
- **FR-003**: The selected size MUST apply consistently to the YourMoney interface, including the Dashboard, financial modules, navigation and dialogs.
- **FR-004**: The application MUST indicate the current choice visibly and programmatically, and the control MUST work by keyboard and screen reader.
- **FR-005**: The selected choice MUST be remembered in the same browser across navigation, reloads and sign-ins; it MUST NOT be represented as a cross-device account preference.
- **FR-006**: The person MUST be able to restore “Padrão” at any time.
- **FR-007**: If local preference storage is unavailable, changing the size MUST still work for the current page session and MUST NOT block product use.
- **FR-008**: Changing text size MUST NOT change financial data, calculations, authorization or user-visible money values.
- **FR-009**: This preference MUST NOT send text-size data or user information to analytics or the API.

### Architecture & Security Requirements

- **ASR-001**: The preference affects presentation only; it does not grant access to authenticated financial routes or modify financial records.
- **ASR-002**: No REST interaction is required. The preference is local to the current browser and has a safe default when storage cannot be used.
- **ASR-003**: Money values, dates, calculations and locale remain unchanged.
- **ASR-004**: The interface has a default state, selected state, keyboard focus state and graceful storage-failure behavior; no network loading or error state is needed.

## Key Entities

- **Preferência de tamanho do texto**: One of the three presentation choices, scoped to a browser on the device and independent of the user's financial account.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A person can select any of the three choices and see the interface respond immediately.
- **SC-002**: The choice persists after reload in the same browser and returns to “Padrão” when reset.
- **SC-003**: At a 360 CSS-pixel viewport, the Dashboard and primary actions remain reachable with “Muito grande” selected.
- **SC-004**: A keyboard-only user can change and reset the preference, and a screen reader can identify the control and its current choice.
- **SC-005**: Financial values and calculations are identical before and after changing the text size.

## Assumptions

- The initial release is a browser-local preference; syncing it to a second device is out of scope.
- The control belongs in Configurações and applies across the product after selection.
- “Muito grande” is the largest supported choice for this increment; a later usability review with older adults may adjust the exact scale.
- This increment does not redesign navigation, rewrite financial terminology or change the default size for all users.
