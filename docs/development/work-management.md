# Authority, modes and work management

Who may do what on a branch, how the owner and autonomous agents differ, and
how work is tracked. [AGENTS.md](../../AGENTS.md) carries the short form of
each rule and links here for the procedure.

## Branch autonomy and acceptance

An owner instruction to implement an outcome authorizes planning, task
administration, isolated experimentation, provisional unmerged integration,
PurePoint delegation, independent reviews and fixes within that outcome. Do not
turn routine branch work into repeated owner or parent approval. A planning-only
request stays planning-only. Follow [the agent delivery pipeline](agent-pipeline.md)
for long-running execution, dependency evidence, check scheduling and review stages.

Branches may contain incomplete transitions and temporary failing/deferred checks;
record their reason, candidate, remaining work, responsible agent and discharge
point. Coordinate actual concurrent writers and shared resources. Before main
acceptance, complete the transition and all applicable checks, preserve architecture,
security and migration integrity, and obtain independent exact-candidate review.
Production identity, secrets, deployment and data actions retain human sign-off.

Non-main integration authority is identical for owners, point guards, root and
worktree agents in their own allocated receiving checkout/branch. Resolve the
symbolic default and live protected targets, and validate the live PR base before
merge automation. Main/default/protected release and production protections
remain. See [branch integration](agent-pipeline.md#receiving-branch-authority)
for target checks, checkout isolation and provisional evidence.

## Two modes: owner and autonomous

The owner works in the loop and merges any PR whenever they choose; the
independent review record may follow the merge. Agents started by `pu` run
autonomously (`AGENT_AUTONOMOUS=1`) under the agent machine identity from
the main checkout's `.env.agent`, never the owner's token or SSH key
(`bun doctor` checks it). Until the owner creates that file, agents act as
the owner and `bun doctor` warns. An autonomous agent never directly merges main, the symbolic default or
protected release targets. For main it requests a merge with `gh pr merge --auto --merge` only after confirming
the live `main` ruleset requires `review-record`; GitHub then merges only
once every required check passes, including `review-record`, which only an
independent review record for the exact head SHA can mint. Without that
ruleset it reports "ready for owner merge" to its parent and waits.

- Spawn agents with `pu spawn` and message them with `pu send`. Builders
  report to whoever spawned them directly; the owner is not the message bus.
- Code-writing help is a `pu` child in its own worktree, never a
  worktree-isolated subagent or fork; subagents and forks do read-only work.
- Take ADR numbers from `bun adr:next`; `bun policy` fails a
  number an earlier open PR holds.
- A decision made on the owner's behalf is recorded with
  `bun decision:record`; it stays open until confirmed or overruled.
- Consequential or complex plans get independent read-only review, normally
  with `bun plan:review`; an independent reviewer is also valid. Routine small
  execution refinements do not require another gate. Apply findings and continue
  an authorized implementation without owner/parent approval. Planning-only
  requests stop at discussion; ambiguous product intent, scope cuts and protected
  actions go to the owner. The command's reviewer comes from `planReview` in
  `project.config.json` and supports per-run runner/model overrides.
- Board plumbing is committed: `bun board:read|status|create|relate|replace`
  and `bun board:stale`. Hand off with the `/handoff` skill.

## Work management

All repository work is planned in the project's PageSpace drive (via the
`pagespace` CLI); its `Roadmap` page is the operating system. The drive and
its pages are recorded in `project.config.json`; `bun drive:bootstrap`
provisions them and rewrites the drive line in
[AGENTS.md](../../AGENTS.md#work-management), which the `/task`, `/review`
and `/pr` skills read to find the drive and its conventions page.

Record authorized work in tasks: claim or create `Ready` leaves, advance In Progress to
In Review at handoff, and mark Done only when acceptance criteria are
proven. Status belongs in the status field; task bodies are acceptance
criteria (`Given X, should Y`). Plan and task epics with the `/task` skill
(or the repository [epic-pipeline](../../.claude/skills/epic-pipeline/SKILL.md)
skill for planning and delivery within existing owner authorization).

PageSpace is the workspace, not only the board. Plans, prompts, handoffs and
review records are task artifacts: they live in the drive's `Plans`,
`Prompts` and `Reviews` folders (one subfolder per epic), reusable prompts
and skills live in `Library`, and tasks link them with page mentions. The
rules are the drive's conventions page ("Task artifacts and linking", named
in the drive block above); read it before producing any of these.
Board and scratch-versus-durable-artifact rules (what counts as scratch, who
keeps the board current, the no-edit-criteria rule, and Done coming only
from an independent review record) are in [parallel
work](parallel-work.md#branch-and-worktree-hygiene); they
apply to every agent, worktree or not.

Work that is not an epic leaf goes in the drive-root `Issues` task list,
filed into one of its buckets (Bugs, Test coverage, Agent tooling, Doc and
spec drift, User feedback), never in GitHub Issues: defects found after the
owning leaf is Done, review findings and minors with no open leaf to carry
them, and small non-epic improvements. The test is whether an open leaf
owns it: if one does, the finding is a follow-up leaf under that phase
regardless of merge state. Title `ISSUE-n — Given X, should Y`; the body
records origin (PR, review record, reporter), why, and the acceptance
criteria; the Related pages block links the origin. An issue closes through
a PR that names it, or is promoted to an epic leaf when it grows into
feature work. `Issues/Backlog` holds feature candidates awaiting a spec,
and `Issues/Pending decisions` the open owner decisions. Filing is an
obligation: whoever observes a defect or a deferrable improvement —
reviewer, builder, or orchestrator — creates the leaf or issue in the same
session rather than mentioning it in prose, because an observation that
lives only in a record or a handoff is lost once the PR merges. Before a
stage starts, the orchestrator reads every `Issues` bucket for anything
touching the files or phase about to be built and carries it into the
prompt; an epic cannot close while any issue it produced is untriaged
(promoted, scheduled, or deferred by the owner with a reason).

Open and update pull requests with the `/pr` skill: the description links
the task, plan and prompt pages (and handoff and reviews as they land) so a
reviewer can check the change against what was asked, and every review
verdict (`/review`) is also posted as a PR comment. PR titles are
conventional commits: the documentation pipeline classifies a merge from
that prefix (`!` marks a breaking change) and reads task codes from the
title, branch and body, so name every task code in full (`AUTH-3.1`,
`AUTH-3.2`, never `AUTH-3.1–3.6`). The body carries `Builder: <agent id>`,
which the review-record check compares with the record's reviewer. A merged
task moves to **Merged** automatically and reaches Done only from an
independent review record. Use `/triage` for review-comment triage.

Parallel sessions follow [parallel work](parallel-work.md):
short-lived vertical branches, one open vertical per agent, and execution refinements
are recorded in the plan before declaring done. The
orchestrator owns Agent Memory writes.
Reviews use the [review record](review-record.md) format.

While work is open, post the daily Yesterday / Today / Blockers standup and
send scope, ceremony, epic, or incident updates to the drive's channels:
standup for daily standups, epic-updates for epic milestones, sprint-room
for merge notices and discussion, incidents for failures. Keep durable
environment findings in the drive's Agent Memory page. Deploy-rail and
production-data changes require a human-only sign-off leaf; agents never
self-approve.
