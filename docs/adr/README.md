# Architecture Decision Records

Lightweight ADRs for the Vynno **frontend** repository.

An ADR earns a file only when it passes all three gates: **hard to reverse**, **surprising without context**, and a **real trade-off**. Most changes should write zero ADRs. Superseded or obsolete ADRs are deleted rather than kept as stubs (history lives in `git log`).

| ADR                                           | Title                                               | Status   |
| --------------------------------------------- | --------------------------------------------------- | -------- |
| [0008](./0008-named-themes.md)                | Named color themes (`data-theme` list)              | Accepted |
| [0010](./0010-http-json-contract.md)          | HTTP JSON contract (DTO-first)                      | Accepted |
| [0011](./0011-ssr-session-state.md)           | SSR + request-scoped session state                  | Accepted |
| [0012](./0012-env-origins.md)                 | Hosts and ports come from the environment           | Accepted |
| [0014](./0014-local-production-spa.md)        | Local production SPA (adapter-node on this machine) | Accepted |
| [0017](./0017-ui-primitives.md)               | UI primitives own their chrome classes              | Accepted |
| [0020](./0020-local-operator-logs.md)         | Local operator logs (JSON files + scripts)          | Accepted |
| [0024](./0024-session-continuous-interval.md) | Session is a continuous interval (start/stop only)  | Accepted |
| [0025](./0025-security-headers.md)            | Security response headers (CSP, frame, referrer)    | Accepted |
| [0026](./0026-session-sync.md)                | Keep tabs and devices in step with the server       | Accepted |

## Format

Each ADR captures: context, decision, consequences, alternatives. New decisions get the next number (`0038-…`).
