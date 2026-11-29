# 0051: Rules live in checks first, and ceremony follows risk

Status: accepted (builder decision on the owner's instruction, 2026-11-29).

Number note: `bun adr:next` could not list open pull requests from the
session that wrote this record, so 0051 is the next number after the highest
in the tree and was not checked against open claims.

## Context

The repository told agents how to work mostly in prose. `AGENTS.md` was 374
lines and about 3,100 words, loaded into every session, and held procedure
(standups, issue buckets, pull request title rules, merge modes) beside the
few facts an agent cannot discover. Roughly 700 comments cited the task or
issue that produced a line. Every pull request ran the full gate and the
browser suite, and every change to main needed an independent review record
whatever it touched. Five skills existed twice, in `.claude/skills` and in
`drive-seed/skills`. Nothing measured whether merged work held.

Three observations drove the change:

- An agent copies what the repository shows it. A leftover workaround, or a
  comment that justifies one, becomes the convention for the next change.
- A rule in prose is applied only when it is read and remembered. A rule in
  a check is applied every time, and its failure message arrives at the
  moment the agent breaks it.
- Review and full verification are the expensive steps. Spending them
  equally on a copy fix and a migration slows the first without protecting
  the second any better.

## Decision

1. **`AGENTS.md` is a map with a budget.** It holds facts an agent needs on
   every task and rules that need judgement, in at most 1,000 words
   (`scripts/agents-map.test.ts`). A rule a check enforces is not restated
   there. Procedure lives in `docs/development/work-management.md`, the
   other linked documents and the skills, read when the task calls for it.
2. **A repeated correction becomes a check.** When a review finding comes up
   twice, the fix is a lint rule, a type or an API that removes the mistake,
   with a message that says what to do. A new sentence in a document is the
   last resort.
3. **Comments state what must stay true.** `acme/no-task-code-comments`
   rejects task and issue codes in comments; the existing ones were removed.
   History is in git and the pull request.
4. **One system of record.** Anything an agent must follow lives in this
   repository. The PageSpace drive holds work state (tasks, plans, prompts,
   review records). The drive seed reads skills from `.claude/skills`
   instead of carrying copies.
5. **Review follows risk.** `policy/risk-tiers.json` names routine paths. A
   pull request that changes only those, in regular files, without removing
   or renaming a test, gets `review-record` from the required checks alone.
   Everything else keeps the independent record. The verifier runs from the
   default branch, so a pull request cannot widen the tiers for itself, and
   a missing or malformed tiers file makes nothing routine.
6. **CI is batched by target branch.** A pull request into a branch other
   than the default runs `check:affected`, the dependency audit and the
   migration guard. The full matrix, integration and the browser suite run
   for pull requests into the default branch and for pushes to it. Leaves
   land on an integration branch and are verified in full once, on that
   branch's pull request. `bun evidence` pins each job's lane condition.
7. **A change is seen working.** `bun proof <path>` loads pages of the
   running app in Chromium, saves a screenshot and an observation, and fails
   on an error. The Staging crawl workflow runs it against staging after
   each deploy.
8. **Outcomes are measured.** The metrics snapshot records revert and
   fix-forward rates over the churn window.

## Tradeoffs

- A routine change can reach main without a second reader. The path list is
  an allowlist, starts narrow, excludes auth, access, ops, legal and API
  paths inside it, and is itself a protected file. The revert and
  fix-forward rates are the signal for widening or narrowing it.
- A leaf merged into an integration branch has not run integration or
  browser tests. A break shows up on the integration branch's pull request,
  where it must be traced to a leaf. Batches should stay small enough for
  that to be quick.
- The main ruleset stays non-strict. Requiring an up-to-date branch would
  invalidate the review record for the exact head commit on every update of
  main; the push to main still runs the full gate.
- A merge queue was not adopted. `review-record` is minted per pull request
  head commit, and a queue's merge-group commit would never receive it.
- `bun proof` and the staging crawl reach only pages that need no sign-in.
  Signed-in journeys remain the browser suite's job.
- The comment rule matches the shape of a task code. Standards that share
  the shape (`SHA-256`, `RFC-9110`) are listed in `eslint.comments.mjs`; a
  new one needs adding there.

## Not done here

The harness under `scripts/` is about as large as the product code and is
copied into every generated project. Moving it into a versioned package that
projects depend on is a separate change: it needs a published package
identity, which is an owner decision, and it moves every file the gates
read.

## Consequences

- An agent session starts with about 870 words of instructions instead of
  about 3,100.
- The owner applies nothing for the CI and review changes: both read their
  conditions from the default branch once this merges.
- The Staging crawl needs no new secret; it reuses `STAGING_ENABLED` and the
  Incidents webhook.
