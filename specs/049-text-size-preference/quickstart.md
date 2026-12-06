# Quickstart: Ajuste do tamanho do texto

## Build

From the frontend repository root:

```powershell
npm run build
```

## Manual review

1. Sign in and open **Configurações → Acessibilidade**.
2. Confirm the first-use choice is **Padrão**.
3. Choose **Grande** and **Muito grande**; check that navigation, financial pages and dialogs follow the selection.
4. At a 360 CSS-pixel viewport, confirm the Dashboard and primary actions remain reachable at **Muito grande**.
5. Navigate to another page, reload, and confirm the chosen size remains.
6. Choose **Padrão** and confirm the original layout returns.
7. Repeat the selection with keyboard only and inspect the announced selected state with a screen reader.
8. Confirm that displayed money values and totals do not change when changing text size.

If browser storage is blocked, confirm the choice applies during the current page session and does not prevent other navigation.

## Hosting

The Render service serves the frontend from the backend repository's `src/YourMoney.Api/wwwroot`. After the Angular build, publish the built browser files there using the existing static-asset workflow, then deploy the backend repository's Render-connected branch. No database migration or environment variable is needed.
