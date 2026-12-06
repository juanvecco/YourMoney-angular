# Data Model: Ajuste do tamanho do texto

This feature does not add a server-side entity or modify financial records.

## Browser preference

| Field | Type | Allowed values | Default | Purpose |
|---|---|---|---|---|
| `textSize` | String enum | `standard`, `large`, `extraLarge` | `standard` | Applies the person's chosen reading scale in this browser. |

## Rules

- The preference is local to a browser profile and is not linked to an account identifier.
- Unknown or invalid stored values resolve to `standard`.
- A read or write failure in browser storage is handled without blocking navigation or financial actions.
- The preference is not sent to the API or analytics.
