---
name: fiflip-project-context
description: Fast orientation for the Fiflip real estate project — the fiflip-landing (React/Vite frontend) and fiflip-backend (Spring Boot) repos together. Covers full-stack architecture, the lead-capture pipeline, the admin panel, deployment locations, and a list of non-obvious gotchas discovered through trial and error (Spring Boot 4 artifact renames, Railway SMTP blocking, Meta CAPI UI limitations, etc). Consult this at the start of any session touching either repo, and before assuming stack details, dependency artifact names, or deployment steps — guessing on this project has repeatedly cost real debugging time, and the answers are already documented here.
---

# Fiflip project context

Fiflip (site: https://fiflip-landing.vercel.app — `fiflip.realestate` is only the Instagram handle, not a domain) has two wings: renovation leads (refacciones) and
real-estate flipping investment leads. This skill orients a fresh session
fast — read it in full before touching either repo.

## Repos and where things are deployed

| Piece | Repo | Deploys to | Auto-deploy |
|---|---|---|---|
| Frontend | `iancrespiok/fiflip-landing` | Vercel | on push to `main` |
| Backend | `iancrespiok/fiflip-backend` | Railway (project "observant-exploration", service `fiflip-backend`) | on push to `main` |
| Database | — | Railway Postgres addon, same project | — |
| Image storage | — | Cloudflare R2, bucket `fiflip-backend` | — |
| Email | — | Resend (HTTP API, not SMTP) | — |
| Ad tracking | — | Meta dataset "FiFlip Landing Page", pixel id `1353577153419443` | — |

Local backend builds need `JAVA_HOME` set explicitly (Homebrew's openjdk
isn't on PATH by default) and a Maven repo outside `~/.m2` — the sandbox
blocks writes there, so pass `-Dmaven.repo.local=<scratchpad>/m2`.

## Architecture

```
React/Vite (Vercel) ──POST /api/leads/*──> Spring Boot (Railway)
                                                │
                                    LeadProcessingService (synchronous)
                                                │
                              ┌─────────────────┼─────────────────┐
                              ▼                                   ▼
                   Resend HTTP API (email)           Meta Conversions API (ad event)

Postgres (Railway, JPA/Hibernate ddl-auto=update) — Project entity (portfolio)
Cloudflare R2 (S3-compatible) — project images, uploaded via backend proxy endpoint
```

No Redis yet despite it being in the original stack ask — not built because
nothing has needed it so far. Don't assume it exists.

## Lead capture flow

Two forms (renovation, investor) POST to `/api/leads/renovation` and
`/api/leads/investor`. Both DTOs carry: `nombre`, `email`, `telefono`,
form-specific fields, an `eventId` and `customEventId` (client-generated
UUIDs), plus `ipAddress`/`userAgent` filled in server-side by
`LeadController` (from `X-Forwarded-For`/`User-Agent`, not trusted from the
client).

`LeadController` calls `LeadProcessingService` synchronously, which:
1. Sends the email notification (`LeadNotificationService`, Resend HTTP API).
2. Fires **two** Meta Conversions API events (`MetaConversionsService`):
   - Generic `Lead` (used for campaign optimization).
   - A per-intent custom event, so separate retargeting audiences can be
     built per funnel:
     - Renovation `tipo` → `LeadVenderMasCaro` / `LeadListoParaMudarte` /
       `LeadRefaccion` / `LeadRenovacionOtro` (see
       `LeadProcessingService.renovationCustomEventName`).
     - Investor → `LeadInversion`.

The frontend fires the matching client-side Pixel events
(`fbq('track', 'Lead', ..., {eventID})` and
`fbq('trackCustom', <name>, ..., {eventID})`) using the **same** `eventId`/
`customEventId` sent to the backend, so Meta dedupes browser + server
events instead of double-counting. If you add a new lead field or funnel
branch, keep both sides (frontend Pixel call, backend CAPI call) in sync —
mismatched event names break dedup silently.

## Admin panel (`/admin/projects`)

No router library — `App.jsx` does simple `pathname` + `pushState`-based
routing (see the shared `navigate()` helper). Vercel needs SPA rewrites in
`vercel.json` for `/admin/*` and `/proyecto/:id` to not 404 on direct load.

Auth: the admin logs in with a shared password (`ADMIN_PASSWORD`) or with a
Google account listed in `ADMIN_EMAILS`; partners and investors log in with
Google (`POST /api/admin/login/google`, ID token checked against Google's
`tokeninfo` and `GOOGLE_CLIENT_ID`; frontend needs `VITE_GOOGLE_CLIENT_ID`).
Either way the backend issues an HMAC-signed token (`ADMIN_TOKEN_SECRET`)
whose payload is `expiry:ROLE:partnerId` (old tokens with only the expiry
count as ADMIN). `AdminAuthInterceptor` guards `/api/admin/**` except the
login endpoints, stores the `Session` on the request, and only lets SOCIO /
INVERSOR reach `/api/admin/finance/**` and `/api/admin/me`. There are no
user accounts beyond the partners table — don't build more unless asked.

Portfolio projects (`Project` entity) have: title, description, category
(`RENOVATION`/`FLIP`), a cover image, `beforeImageUrls`/`afterImageUrls`
(ordered `@ElementCollection`s), optional `status`/`tea`/`teaProjected`
(FLIP only), and `projectDate` (month/year, drives sort order — **not**
`createdAt`). Images upload immediately on file-input selection (not
deferred to form submit) via `POST /api/admin/uploads` → R2, which is what
makes drag-to-reorder possible before saving. Reordering uses `@dnd-kit`
(native HTML5 drag-and-drop was tried first and rejected — no touch
support, felt janky; dnd-kit fixed both).

Public-facing: `PortfolioSection.jsx` (gallery with Refacciones/Flips
tabs) and `ProjectDetailPage.jsx` (own page per project, black-background
"Antes" carousel, white-background "Después" carousel, click-to-lightbox).
`InvestSection.jsx` also pulls the 3 most recent `FLIP` projects as
investment opportunity cards — same `Project` data, different view.

Link previews for shared project links: `vercel.json` routes
`/proyecto/:id` to the Vercel function `api/proyecto.js` **only for
link-preview bot user-agents** (WhatsApp, facebookexternalhit, Telegram,
etc.), which answers a minimal HTML with the project's `og:*` tags read
from the backend (`VITE_API_URL` at runtime). People get the plain SPA,
whose tab title `ProjectDetailPage` sets client-side. The function must
not fetch the site's own `index.html` — preview deploys sit behind
Vercel's SSO protection and would return the login page.

## Budget calculator (`/presupuesto`)

Multi-step wizard (`BudgetCalculatorPage.jsx`): room count → per room
(optional name + type BAÑO/COCINA/HABITACIÓN/PASILLO/TERRAZA + m² + a
yes/no checklist specific to that type, see `QUESTIONS`) → estimated total
with margin applied, plus an expandable per-room price report → a
lead-capture CTA that reuses `POST /api/leads/renovation` (so calculator
users land in the same pipeline as the regular form, with the itemized
breakdown and each room's name/price stuffed into `descripcion`). The
total number of rooms can be changed at any point mid-wizard (− / + next
to the "Habitación N de M" header; removing drops the last room).

The pricing math lives **in the backend**, not the browser:
`POST /api/budget/calculate` takes room inputs (type, dimensions, checked
item keys) and returns `{ total, rooms: [{ total }] }` — one margin-inclusive
price per room, index-aligned with the request, each rounded to whole pesos
so the report always sums to `total`. Room names are frontend-only (matched
by index). A new room type or checklist item needs **both** sides: the
`QUESTIONS`/`ROOM_TYPES` entry in the frontend and the `RoomType` enum +
`RoomItemCatalog` formula in the backend (plus catalog rows in
`PricingSeeder`). Deploy the backend first — it's additive, so the old
frontend keeps working. PASILLO reuses HABITACIÓN's items and prices;
TERRAZA has its own pricing group (membrane per m², tank move fixed).

Pricing is entirely admin-editable (`pricing_items` table /
`PricingItem` entity, protected `/api/admin/budget/pricing` GET/PUT,
edited from the "Precios" tab
in `/admin/projects`, next to "Proyectos"). Every line item carries
**material and labor as separate rows** (`<key>_material_fixed` /
`<key>_labor_fixed`, or `_material_m2` / `_labor_m2` for area-based
ones) — the backend sums both. Paint is the one exception: it's a
formula, not a flat per-m² price — `paint_labor_m2` (labor) plus
however many paint/enduido buckets and fijador units the m² requires,
computed from separate `*_coverage_m2` (`PricingUnit.COVERAGE_M2`)
"yield" rows also editable in admin (see `paintCost()` in
`BudgetCalculationService` and the `PINTURA` group in the pricing
catalog). `PricingSeeder` keeps the catalog in sync on every boot
(deletes superseded keys, inserts missing ones, never touches a value
an admin already edited for a key that still exists) — see gotcha #8
below before adding another `PricingUnit` value.

### "Generar presupuesto" (admin)

Admin tab (`AdminBudgetsPage` → `AdminBudgetEditor`, replaced the old
"Costos" tab) for building a client quote: all rooms on one page, each with
the calculator checklist plus free "ítems adicionales" (description, rubro,
material, labor), plus a "General" list for whole-property work (plumbing,
electrical panel...). `POST /api/admin/budget/breakdown` returns each
checklist item's cost **without margin**, split into material/labor and
tagged with a `Trade` (rubro — mapping in `RoomItemCatalog.tradeOf`); the
frontend sums everything into the per-rubro sheet and applies the budget's
own editable margin. Saved budgets (`saved_budgets` table,
`/api/admin/budgets` CRUD) store the whole editor state as an opaque JSON
string (`data`), including the breakdown snapshot, so a saved budget's PDF
keeps its original prices even after "Precios" changes ("Recalcular con
precios actuales" refreshes it on purpose). The client PDF
(`src/admin/budgetPdf.js`, jsPDF, lazy-loaded) copies the format of
FiFlip's hand-made quotes: logo bar, payment terms, tasks per room, final
price in USD when a rate is set — never costs or rubros. Task wording for
the PDF lives in `budgetModel.js` (`TASK_TEXT`), separate from the public
checklist labels.

The PDF's "Precio final" lists each place's price (General + rooms, with
margin) and the total; `placePrices` rounds each and puts the rounding
difference on the biggest one so the list adds up to the total exactly.
"General" has quick-add buttons (`PRESETS` in `budgetModel.js`: PPR
plumbing, rewiring + panel, drains, debris/cleanup) that prefill the
description, rubro and cost from the `FRECUENTES` pricing group.

Reference brands (`reference_brands` table, `/api/admin/budget/brands`
GET/PUT, edited at the bottom of "Precios") are free text per material type
(CERAMICOS, GRIFERIAS, SANITARIOS, ...). `budgetModel.js` maps checklist
keys / floor types / presets to a type (`BRAND_BY_*`) and the PDF appends
"(marcas de referencia: X)" to each task; ABERTURAS is a spec
("línea Módena…") shown without that prefix. Each budget snapshots the
brands in `data.brands` like it does prices; brands that are
missing or empty in the snapshot (saved before that material type existed
or had brands) are filled from the current ones (`withCurrentBrands`). The PDF footer reads "fiflip.com" but links
to https://fiflip-landing.vercel.app/.

The admin tab "Cómo se calcula" (`AdminMethodologyPage`) documents every
formula for the user. It is generated, not hand-written: formulas come from
`GET /api/admin/budget/methodology` (built from `RoomItemCatalog`), prices
from `/pricing`, and the per-item examples from a real `/breakdown` call —
so a new checklist item or formula shows up there automatically. Keep its
prose (steps about margin, rounding, USD, snapshots) in sync if those rules
change.

"Cambiar pisos" has a floor type, admin-only: `CERAMICO` (default, and the
only one the public calculator uses), `PARQUET` (pulir y plastificar) or
`PVC` (clic). The room's `floorType` goes in the breakdown request
(optional field on `RoomRequest`; missing → cerámico) and the backend swaps
the `pisos` pricing via `RoomItemCatalog.floorPricing` — keys
`floor_*_m2`, `parquet_polish_*_m2`, `pvc_click_*_m2`, all editable in
"Precios" under General.

## Gestión (finance) tab

Replaces the per-operation Google Sheets (flip: projection/ROI/TEA,
expenses by category, labor contract with weekly payments, treasury;
renovation: client weekly payments vs expenses). Backend module `finance/`
stores `finance_operations` (type FLIP/REFACCION, status, `memberIds`, and
`data` = the editor's JSON, opaque like `saved_budgets`), `finance_partners`
(SOCIO/INVERSOR + Google email) and `finance_capital_movements` (aportes /
retiros). Type/status/kind are plain strings on purpose (gotcha #8).
**All math lives in `src/admin/financeModel.js`** (verified against the
Belaustegui/Amenábar sheets); everything is summarized in USD, ARS amounts
carry the day's rate.

Gestión is its own full-width page at `/admin/gestion` (sections
`/flips`, `/refacciones`, `/socios`; an operation at `/admin/gestion/:id`),
rendered by `AdminFinancePage`; the "Gestión" admin tab just navigates
there, and partners/investors only ever see it. An operation
(`AdminOperationWorkspace`) is three desktop columns — Gastos, Ingresos /
Pagos del cliente, Resumen — plus "Proveedores" and "Socios e inversores"
views. Everything is entered through pop-ups (`MovementModal`,
`AdjustmentModal`, `ProviderModal`, `OperationDataModal` = "Editar datos")
and saved immediately (movements via their endpoints, the rest via PUT with
`expectedUpdatedAt`).

Payment plans (`paymentSchedule` in `financeModel.js`) are shared by the
client of a renovation (`data.plan`, default 30 % anticipo / 60 % in 10
weeks / 10 % final) and each provider (`data.contracts[]`, default 0 / 70 /
30): adicionales/descuentos (`adjustments`, positive amount + `kind`) are
prorated over the remaining weeks from `fromWeek` so the final payment stays
the same % of the new total; payments cover cuotas in order except
`advance: true` movements (adelantos), which go to the final payment first.
Provider payments are EXPENSE movements with `contractId`; old contracts
(`weeklyPercent`/`weeks`) are converted in `normalizeData`.

Exchange rates: `src/admin/dolar.js` fills the "cotización" of a new
movement automatically (venta; today from dolarapi.com, past dates from
api.argentinadatos.com, falling back to the previous business day; type
oficial/blue/MEP remembered per browser, default oficial — it matches the
rates used in the old sheets). USD movements also store the day's rate so
the Gastos/Ingresos columns can be shown in pesos (US$ / $ Pesos switch);
movements without a stored rate use today's rate and show "≈".

Client payment e-mails: `POST /api/admin/finance/operations/{id}/movements/{movementId}/notify`
(admin or a SOCIO member) sends "recibimos tu pago" to `data.clientEmail`
through Resend and stamps the movement's `notifiedAt`. Resend only delivers
to arbitrary recipients when `MAIL_FROM` is on a domain verified in Resend —
with the default `onboarding@resend.dev` it only reaches the account owner,
and the admin sees the 502 error message.

Permissions are enforced in `FinanceService`: admin does everything; SOCIO
sees all operations, partners and capital (capital is company-wide) and can
add/edit/delete only **their own** movements, only in operations where they
are a member; INVERSOR sees only operations they're in, read-only, no
capital. Movements are saved one by one through
`/operations/{id}/movements` (the backend edits only the `movements` array
and stamps `id`/`createdBy`); the rest of the operation is saved by the
admin with `expectedUpdatedAt` → 409 if a partner added something meanwhile.
Partner profit = operation profit (real when closed, projected when open)
minus investor payouts (% of profit or fixed), split by each operation's
`shares`. Receipts upload to R2 under `receipts/` (public, unguessable URLs).

## Design system

Strict monochrome black/white brutalist look — bold 2px borders, hard
edges, no rounded corners, no color accents. This was an explicit user
decision (asked once, confirmed "100% blanco y negro"); don't introduce an
accent color without checking first. Fonts: Archivo Black (headings, all
caps) + Space Grotesk (body).

## Gotchas (each cost real debugging time — check here before re-deriving)

1. **Spring Boot 4 renamed starter artifacts.** It's not
   `spring-boot-starter-web`, it's `spring-boot-starter-webmvc`. Don't
   guess artifact names from memory — fetch the real ones first:
   `curl -s "https://start.spring.io/pom.xml?dependencies=X,Y&type=maven-project&javaVersion=21"`.

2. **Never add `spring-boot-starter-mail` / use SMTP on Railway.** Railway
   blocks outbound SMTP ports, so the actuator's `MailHealthIndicator`
   hangs ~135 seconds trying to connect, which makes `/actuator/health`
   (and everything gated behind it) appear to hang too. This project sends
   email via Resend's **HTTP API** (`RestClient` POST to
   `api.resend.com/emails`) specifically to avoid this — don't switch back
   to SMTP.

3. **Meta's Custom Audience / Custom Conversion creation UI won't list a
   custom event** until it has accumulated real volume, even when the
   event is already firing successfully via CAPI (confirmed via "Probar
   eventos" showing it as processed). This is a UI-only limitation of the
   dropdown, not a bug in the integration. The workaround if it's urgent:
   create the audience directly via the Marketing API
   (`POST /act_<id>/customaudiences`) with an explicit event-name rule,
   which isn't gated the same way — but that needs an `ads_management`
   token from Graph API Explorer, not the CAPI system-user token.

4. **Railway's Postgres addon doesn't auto-inject its vars into other
   services.** After adding the Postgres plugin (in the *same* Railway
   project as `fiflip-backend`, not a separate one), you still have to add
   `PGHOST=${{Postgres.PGHOST}}` (and `PGPORT`/`PGDATABASE`/`PGUSER`/
   `PGPASSWORD`) to `fiflip-backend`'s own Variables tab.

5. **New `NOT NULL` columns on `Project` will break the live deploy** if
   the table already has rows, since `ddl-auto=update` can't backfill a
   default. Add new required-looking fields as nullable at the JPA level
   first (`private LocalDate projectDate;`, no `@Column(nullable=false)`),
   enforce "required" only in the DTO/admin-form validation, and only
   tighten the DB constraint later via a real migration if it matters.

6. **Don't push backend changes to `main` speculatively** when they depend
   on infrastructure that isn't provisioned yet (a new Postgres table, R2
   bucket, env var). Railway auto-deploys on push and will crash-loop the
   *whole* service — including the parts that already work (email) — if
   the new code can't start. Build and verify locally
   (`mvn package`, H2 in-memory datasource in tests) first; only push once
   the required infra/env vars are confirmed in place, or use a feature
   branch if they aren't yet.

7. **Vercel's bot-protection interstitial ("Vercel Security Checkpoint")**
   can make `curl` against the live site return 403 even though the site
   is fine — it's blocking the non-browser request, not reporting a real
   outage. Verify through the actual Browser tool (which solves the
   challenge automatically) before concluding the deploy is broken.

8. **Adding a value to a Java enum used with `@Enumerated(EnumType.STRING)`
   can crash the app on next deploy**, even though it compiles fine and
   the local H2 tests pass. Hibernate's `ddl-auto=update` generates a
   Postgres `CHECK` constraint listing the enum's literal values *at the
   moment the column is first created*, and never widens that constraint
   later — so the first insert using the new value gets rejected
   (`violates check constraint "<table>_<column>_check"`) and
   `CommandLineRunner`/seeder beans that run at startup take the whole
   app down with them. H2 doesn't reproduce this (its `create-drop` test
   datasource always starts from a fresh schema), so this only shows up
   against the real Postgres — check Railway's Deploy Logs for
   `DataIntegrityViolationException` / `ConstraintViolationException` if
   a deploy is stuck "Crashed" with no obvious cause. Fix: drop the stale
   constraint before it's needed, e.g. from the seeder itself via
   `JdbcTemplate.execute("ALTER TABLE <table> DROP CONSTRAINT IF EXISTS <table>_<column>_check")`
   (see `PricingSeeder` for the pattern — it now does this defensively on
   every boot). `budget/` (the `/presupuesto` calculator) is the module
   this happened in; watch for it again if `PricingUnit` or `Project`'s
   enums grow another value.
