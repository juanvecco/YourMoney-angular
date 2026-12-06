# Tasks: Ajuste do tamanho do texto

**Input**: Design documents in `specs/049-text-size-preference/`.

**Tests**: Automated tests omitted under the current execution instruction. Build and manual validation remain required.

## Phase 1: Setup

**Purpose**: Use the existing Angular project and documented build workflow.

- [x] T001 Confirm the active configuration page, app root and global style entry in `src/app/components/configuracao/configuracao-page/`, `src/app/app.ts` and `src/styles/styles.scss`.

## Phase 2: Foundational

**Purpose**: Create a safe shared preference and apply it across the application.

- [x] T002 Create the typed browser-local text-size preference service with validated enum values and safe storage fallback in `src/app/services/text-size-preference.service.ts`.
- [x] T003 Initialize and apply the stored preference to the root document element in `src/app/app.ts`.
- [x] T004 Add global default, large and extra-large scale rules in `src/styles/_base.scss`.

## Phase 3: User Story 1 - Escolher um texto mais confortável (Priority: P1)

**Goal**: Let the person choose a text size in Configurações, understand the choice and reset it.

**Independent Test**: Change among the three options, navigate, reload and reset; confirm the selected state and scale.

- [x] T005 [US1] Add the “Acessibilidade” configuration section and restore it from the `secao` query parameter in `src/app/components/configuracao/configuracao-page/configuracao-page.ts`.
- [x] T006 [US1] Add the “Padrão”, “Grande” and “Muito grande” choice group with plain-language descriptions, selected state and reset behavior in `src/app/components/configuracao/configuracao-page/configuracao-page.html`.
- [x] T007 [US1] Style the choice cards for readable labels, visible focus and 48px minimum controls in `src/app/components/configuracao/configuracao-page/configuracao-page.css`.

## Phase 4: User Story 2 - Usar a interface ampliada sem perder acesso às ações (Priority: P2)

**Goal**: Keep navigation and primary financial actions available at the largest scale on mobile and desktop.

**Independent Test**: At 360 CSS pixels with “Muito grande”, inspect Dashboard and primary actions in receitas, despesas, investimentos, metas, Open Finance and Configurações; confirm controls remain visible and operable.

- [ ] T008 [US2] Review and correct overflow or clipping caused by the largest scale in shared app-shell and configuration styles at a 360 CSS-pixel viewport.
- [ ] T009 [US2] Confirm keyboard access, visible focus, selected-state announcement and current-session behavior when storage is blocked using `specs/049-text-size-preference/quickstart.md`.

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Build the Angular app and prepare the existing Render static asset package.

- [x] T010 Run `npm run build` from the frontend repository root and resolve compilation errors.
- [x] T011 Copy the built browser assets to `YourMoney/src/YourMoney.Api/wwwroot` using the existing publication workflow and confirm `index.html` references the new bundle.
- [x] T012 Review `specs/049-text-size-preference/quickstart.md` against the implemented setting and note any manual accessibility review still outstanding.

## Dependencies & Execution Order

- T001 is an inspection task and completes first.
- Phase 2 (T002–T004) provides the shared scale before the configuration controls.
- User Story 1 (T005–T007) follows Phase 2.
- User Story 2 (T008–T009) follows the scale and control implementation. Responsive and screen-reader review remains pending.
- Polish (T010–T012) follows both stories.

## Parallel Opportunities

- T002 and T004 touch separate files and can be implemented independently after T001.
- T005–T007 share the same configuration section and should be completed as one sequential UI change.
- T008–T009 are manual review tasks and can be performed after the UI is ready.

## Implementation Strategy

Deliver the local preference and settings control first. Then verify the largest scale at narrow width and with keyboard access, build the app, and update the static assets served by Render. Do not add a database migration, API endpoint, analytics event, or automated test in this increment.
