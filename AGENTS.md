# Acme engineering map

This file holds what an agent needs on every task and cannot learn from a
failing check. A rule that a check enforces is not repeated here: run the
check and follow its message. Procedure lives in the linked document or
skill; read it when the task calls for it. Reasoning: [ADR 0051](docs/decisions/0051-mechanical-first-agent-harness.md).

## Facts

- Bun only, pinned by `.bun-version`: never npm, npx, yarn or pnpm.
- One modular monolith on Bun workspaces and Turborepo. `apps/web` owns Next.js routes and feature-local operations; `apps/realtime` is the WebSocket deployment; `packages/domain` is pure and framework-free; `packages/protocol` owns versioned JSON contracts; `packages/db` owns PostgreSQL, the durable source of truth; `packages/redis` owns expendable state. Rows are persistence representations, not domain entities. Map and allowed edges: [architecture overview](docs/architecture/overview.md).
- `project.config.json` holds the repository slug, display name and PageSpace ids. Scripts read ids from it; nothing hard-codes them.
- This repository is the init-offense template. Until `bun drive:bootstrap` has run, PageSpace commands refuse with "not provisioned": [README](README.md#quickstart).

## Rules that need judgement

- Put new work in its owning feature or package. No broad `utils`, service, registry or barrel files; a shared abstraction needs two real consumers. Structural recipes: [extending](docs/development/extending.md).
- Prefer pure functions. Inject time, ids and resources at the edges; a rejected operation leaves state unchanged.
- Zero trust at every boundary: validate input, environment and serialized messages, pass explicit principals, and take every access decision through `authorize` in `@acme/auth` ([ADR 0048](docs/decisions/0048-authorization-core.md)).
- Identifiers are cuid2, never UUID, and never bearer secrets. Secrets are stored and compared as SHA3-256 hashes. Randomness near security comes from the OS CSPRNG.
- Never log credentials, cookies, raw request bodies or raw exceptions; public errors expose no internals. Every field has a privacy category, and a personal-data column ships with its classification in the pull request: [privacy](docs/operations/privacy.md).
- Greenfield until first ship: no compatibility path, dual shape or legacy mode outlives the mistake that required it ([ADR 0023](docs/decisions/0023-greenfield-baseline.md)).
- Replace an abandoned approach in one move: delete the old path with its tests, config, CI steps, secrets, docs and everything it created outside the repository. No fallback and no "kept for now"; a removal that must wait on a deploy is a task, not a comment.
- Schema changes go through `bun db:generate` and forward migrations; never rewrite an applied migration: [database operations](docs/operations/database.md).
- Read a dependency's version-matched documentation before adding or configuring it, and record it in [the dependency registry](docs/dependencies.md). For Next.js read `apps/web/node_modules/next/dist/docs/` first.
- A new runtime, datastore, transport, package, or second library for a job one already does needs a decision record first: [decision index](docs/decisions/README.md).
- New behavior lands with its tests in the same change. Never skip, weaken or disable a test: [testing](docs/development/testing.md).
- When a gate fails, fix the cause. Never raise a threshold, add an ignore or re-baseline to get green.
- A correction that comes up twice becomes a check or an API that removes the mistake, not a sentence here. This file stays under 1,000 words (`scripts/agents-map.test.ts`) and is the only agent map: no CLAUDE.md or second copy.

## Commands

- Setup: `bun install --frozen-lockfile`, `cp .env.example .env`, `bun slot:up`, then `bun dev`. `bun doctor` checks the environment before service work.
- `bun check:affected` is the inner loop; `bun check` is the main acceptance gate; `bun verify` adds integration, browser and migration proof.
- `bun proof <path>` loads a page of the running app and saves a screenshot and observation; use it to see a UI or route change working.
- Full catalog: [local development](docs/development/local-development.md).

## Authority

- An owner instruction to implement an outcome authorizes the planning, branch work, delegation, reviews and fixes inside it; a planning-only request stays planning-only. Ambiguous product intent and scope cuts go to the owner.
- Agents never merge main, the default branch or a protected target directly. Production identity, secrets, deployment and data actions need human sign-off.
- `policy/risk-tiers.json` names the routine paths that merge on the required checks alone. Every other change needs an independent review record for its exact head commit: [review record](docs/development/review-record.md).
- A pull request into a branch other than the default runs the affected checks only; the full gate runs once, on that branch's pull request into the default branch. Land leaves on an integration branch to batch them.
- Code-writing help is a `pu` child in its own worktree; subagents and forks do read-only work.
- Procedure: [authority, modes and work management](docs/development/work-management.md), [agent pipeline](docs/development/agent-pipeline.md), [parallel work](docs/development/parallel-work.md), [pu workflow](docs/development/pu-workflow.md).

## Work management

<!-- drive:start -->

Drive: "Init Offense" (`j5rqt7l7ze1kg8gigt4xg2iq`) · conventions page "Task artifacts and linking" (`hdrmk39nj0smubsi7regdbza`)
<!-- drive:end -->

- Work is tracked in that PageSpace drive: tasks, plans, prompts and review records. The rules for them live in this repository and in the skills `/task`, `/plan`, `/pr`, `/review`, `/triage`, `/handoff`, `/orchestrate` and `epic-pipeline`.
- Whoever observes a defect or a deferrable improvement files it in the same session, as a follow-up leaf or in the drive's `Issues` list, rather than mentioning it in prose.

## Deeper documents

- Architecture: `docs/architecture/`. Development: `docs/development/`. Operations: `docs/operations/`.
- Decisions: [index](docs/decisions/README.md). UI rules: [UI conventions](docs/development/ui-conventions.md), [branding](docs/development/branding.md).
- Update the relevant document when behavior or architecture changes. Never commit `.env`, `.env.agent`, secrets, build output or `.pu/` runtime state.
