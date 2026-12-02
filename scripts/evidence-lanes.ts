type LaneProblem = {
  readonly code: 'UNRUN_SUITE';
  readonly detail: string;
};

/**
 * The condition of CI's full lane: every event except a pull request into a
 * branch other than the default. Leaves merged into an integration branch
 * run the affected lane; the full gate runs once, on the integration
 * branch's pull request into the default branch.
 */
export const FULL_LANE =
  "github.event_name != 'pull_request' || github.base_ref == github.event.repository.default_branch";

/** A job's own `if:` in a workflow whose jobs sit at two-space indent. */
export const jobCondition = (
  workflow: string,
  job: string,
): string | undefined => {
  const lines = workflow.split('\n');
  const start = lines.indexOf(`  ${job}:`);
  if (start === -1) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {0,2}\S/.test(line));
  return /^ {4}if:[ \t]*(.+?)[ \t]*$/m.exec(
    rest.slice(0, end === -1 ? undefined : end).join('\n'),
  )?.[1];
};

const laneRules: readonly (readonly [
  'ci.yml' | 'e2e.yml',
  string,
  string | undefined,
])[] = [
  ['ci.yml', 'checks', `\${{ ${FULL_LANE} }}`],
  ['ci.yml', 'integration', `\${{ ${FULL_LANE} }}`],
  ['ci.yml', 'affected', `\${{ !(${FULL_LANE}) }}`],
  ['ci.yml', 'audit', undefined],
  ['ci.yml', 'migrations', undefined],
  ['e2e.yml', 'e2e', `\${{ ${FULL_LANE} }}`],
];

/**
 * A lane condition narrowed by hand would stop the full gate for pull
 * requests into the default branch without any job failing.
 */
export const ciLaneProblems = (
  workflows: Readonly<Record<'ci.yml' | 'e2e.yml', string | undefined>>,
): readonly LaneProblem[] =>
  laneRules.flatMap(([file, job, expected]) => {
    const actual = jobCondition(workflows[file] ?? '', job);
    return actual === expected
      ? []
      : [
          {
            code: 'UNRUN_SUITE' as const,
            detail: `${file} job ${job} must ${expected === undefined ? 'run on every event (no if:)' : `have if: ${expected}`}; found ${actual ?? 'none'}`,
          },
        ];
  });
