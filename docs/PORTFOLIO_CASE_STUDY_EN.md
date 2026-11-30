# ANDON Web Industrial — Engineering case study

**Industrial operations · maintenance workflows · data quality · software engineering**

**Status (November 30, 2026):** evolving pilot. The repository documents implemented code, automated checks and a documentation milestone. It does **not** establish production-site acceptance, industrial certification, customer ROI or a commercial distribution license.

## Problem and engineering approach

When an industrial machine requires attention, operators, maintenance technicians and supervisors need a consistent account of the event: its status, assigned personnel, physical downtime and subsequent recovery. Disconnected records make follow-up and reliability indicators difficult to interpret.

ANDON Web Industrial organizes that workflow through a responsive web application, backend business rules and a relational database. It supports a module-based experience for operations, maintenance, global history, machine priorities, analytics, administration and audit.

## Technological architecture

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS, charting via Recharts.  
**Backend:** Node.js, Fastify, TypeScript.  
**Data:** PostgreSQL, Prisma and schema migrations.  
**Engineering practices:** GitHub Actions, automated regressions, Windows PowerShell deployment tooling, technical runbooks and traceable release documentation.

```mermaid
flowchart LR
  PERSON["Operations / Maintenance"] --> UI["React + TypeScript"]
  UI --> API["Fastify API"]
  API --> ORM["Prisma"]
  ORM --> DB[("PostgreSQL")]
  CI["GitHub Actions"] -.-> UI
  CI -.-> API
```

## Design decisions visible in the codebase

| Concern | Approach | Technical reference |
|---|---|---|
| Workflow correctness | Explicit call states, maintenance completion, operational confirmation and audit trail | [Operational flows](DOC1_FLUXOS_OPERACIONAIS_20261125.md) |
| Technician participation | Individual sessions, distinct from physical production downtime | [Data model](DOC1_DICIONARIO_DADOS_20261125.md) |
| Reliable BI | Eligibility cohorts, defensible calculations and “no sample” vs. measured zero | [BI contract](DOC1_CONTRATO_BI_20261125.md) |
| Access control | API-enforced permissions, scope and workstation governance | [Authorization overview](DOC1_AUTORIZACAO_MODULOS_20261125.md) |
| Technical delivery | CI, regression testing, Windows installation and recovery guidance | [CI workflow](../.github/workflows/pr-validate.yml) |
| Product documentation | Functional maps, manuals, acceptance gates and review control | [M1 document library](entregavel/README.md) |

## Evidence and limitations

This is a technical project, not a published claim of measured operational improvements. Automated tests do not replace real-device or factory acceptance, and a Git commit does not identify what has been installed at a customer site.

The release manifest states `1.0.0-pilot.3`; the code and documentation continue to evolve. The [M1 documentation milestone](https://github.com/projetoever/andon-evergreen/pull/657) is merged into `main`, while the [illustrated-manuals and acceptance preparation](https://github.com/projetoever/andon-evergreen/pull/658) is under review. Sanitized screenshots are planned; no customer data should appear in public materials.

## Professional relevance and intellectual property

The codebase offers evidence of skills spanning software architecture, industrial process modeling, full-stack implementation, database design, access control, analytics semantics, testing and technical documentation.

Individual contributors should only attribute work they actually performed and are authorized to disclose. This repository is associated with the Ever Green industrial context; publicly visible source code does **not** automatically grant reuse, redistribution or commercial rights. No explicit software license has been identified at this review.

[Portuguese case study](PORTFOLIO_ESTUDO_DE_CASO.md) · [Project overview](../README.md) · [Documentation index](README.md)
