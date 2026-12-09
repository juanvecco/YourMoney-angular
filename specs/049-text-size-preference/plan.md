# Implementation Plan: Ajuste do tamanho do texto

**Branch**: `codex/049-text-size-preference` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification in `specs/049-text-size-preference/spec.md`.

## Summary

Give each person three simple reading-size choices in **Configurações → Acessibilidade**. A single Angular preference service keeps the choice locally in the current browser and applies the same page scale across the product. The default is unchanged. No account data, API contract, billing behavior, or financial calculation is modified.

## Technical Context

**Language/Version**: TypeScript 5.8 strict; Angular 20.1 standalone.

**Primary Dependencies**: Angular standalone components, dependency injection, global SCSS, Angular Router.

**Storage**: Browser-local storage only; in-memory fallback when unavailable. No database or server setting.

**Testing**: `npm run build` plus manual keyboard, screen-reader, storage-failure and responsive review. Automated tests are deferred under the current execution instruction.

**Target Platform**: YourMoney web application on desktop and mobile, in pt-BR.

**Project Type**: Angular SPA served as static assets by the existing ASP.NET Core API service on Render.

**Performance Goals**: Apply the choice immediately and restore it during application startup without a network request.

**Constraints**: Do not change money values, calculations, authorization, subscription status, API contracts or analytics. Keep the preference local to the browser. Recheck responsive layout at 360 CSS pixels using the largest option.

**Scale/Scope**: One configuration section, one shared preference service, and one global presentation rule; no redesign of existing pages.

## Constitution Check

*Gate before design: PASS. Re-check after design: PASS.*

- **Angular standalone/domain structure**: Add a standalone accessibility preference UI within the existing configuration page; add a root-provided preference service and global styling in existing source paths. No new NgModule.
- **Typed REST contracts**: No REST request, service contract or endpoint is added.
- **Authentication and protected routes**: The preference section is inside existing authenticated Configurações; current route guard and token flow are unchanged. Preference storage contains only a presentation enum, not financial or account data.
- **Quality and tests**: TypeScript strict compilation and production build are required. Automated tests are deferred per current execution instruction; keyboard, narrow viewport, storage fallback and manual screen-reader checks are listed in the quickstart.
- **Financial UI and localization**: Reuse `ym-*` tokens and control styles, use pt-BR labels, and confirm monetary text and values are unchanged.

## Design Decisions

1. Add “Acessibilidade” to the existing Configurações sections, with a radio group for “Padrão”, “Grande” and “Muito grande”. Each option has a short plain-language description and a visible selected state.
2. Implement a `providedIn: 'root'` preference service. It validates stored values against a closed enum, falls back to “Padrão” for unknown data, and catches local-storage access errors.
3. Store the choice under a non-sensitive, non-account-specific browser key. Do not call the API, add a database column, or emit analytics.
4. Apply a consistent page scale through the root document element so text, controls and layout reflow together. Preserve the application's own focus styles and test the narrow mobile layout with the largest scale.
5. Keep financial operations and values independent from the scale. No backend source code is needed; the production Angular bundle is copied to the existing backend `wwwroot` for Render deployment.

## Project Structure

### Documentation

```text
specs/049-text-size-preference/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code

```text
src/app/components/configuracao/configuracao-page/
├── configuracao-page.ts
├── configuracao-page.html
└── configuracao-page.css
src/app/services/text-size-preference.service.ts
src/app/app.ts
src/styles/_base.scss
```

**Structure Decision**: Extend the existing configuration page and global stylesheet. The app root initializes the shared browser-local preference before route content is shown. Keep all code in the established Angular standalone domains.

## Complexity Tracking

No constitution violations or new backend dependencies.
