# Research: Ajuste do tamanho do texto

## Decisões

### Preferência local ao navegador

- **Decision**: Remember the chosen text size in browser-local storage.
- **Rationale**: The preference changes presentation, not the user's financial profile. Local storage avoids a new API contract, migration, and collection of extra personal data.
- **Alternatives considered**: Store the preference on the account, which would synchronize across devices but requires a backend contract and creates additional profile data; keep it only in memory, which would require the person to set it again after every reload.

### Três escolhas com rótulos diretos

- **Decision**: Provide “Padrão”, “Grande” and “Muito grande”.
- **Rationale**: The person can compare a small set of choices without interpreting a technical percentage or slider value.
- **Alternatives considered**: A continuous slider, which is more precise but harder to understand and operate; two choices, which may not fit different reading needs.

### Aplicar a preferência à aplicação inteira

- **Decision**: Apply the selected scale at the application root so navigation, pages, and dialogs follow the same choice.
- **Rationale**: An adjustment limited to one settings card would not help with the financial tasks that follow.
- **Alternatives considered**: Add overrides to individual screens, which would produce inconsistent behavior and require repeated maintenance.

### Storage failure

- **Decision**: Keep the selection in the in-memory service for the current session when browser storage cannot be read or written; use “Padrão” after a reload if it could not be saved.
- **Rationale**: A presentation preference must not block the financial app.

## Implementation Context

- Existing Angular standalone app, global SCSS entry at `src/styles/styles.scss`, and configuration tabs in `src/app/components/configuracao/configuracao-page/`.
- There is no account preference API for this setting, and none will be added.
- Existing preference controls follow the application's keyboard focus styles and use pt-BR copy.
- Build the Angular application and inspect the deployed static bundle packaging path. Automated tests are deferred under the current execution instruction; this plan still requires a production build and manual responsive review.
