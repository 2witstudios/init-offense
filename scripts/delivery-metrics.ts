/** A merge on the default branch's first-parent line. */
export type MergeCommit = {
  /** The merge commit's subject (`Merge pull request #n from owner/branch`). */
  readonly subject: string;
  /** Its body, whose first line GitHub fills with the pull request title. */
  readonly body: string;
};

export type DeliveryRates = {
  readonly merges: number;
  readonly reverts: number;
  readonly fixes: number;
  /** Reverts per merge; null with no merge in the window. */
  readonly revertRate: number | null;
  /** Merges that repair earlier work, per merge; null with no merge. */
  readonly fixForwardRate: number | null;
};

const title = (commit: MergeCommit): string =>
  commit.body.split('\n').find((line) => line.trim() !== '') ?? commit.subject;

const isRevert = (commit: MergeCommit): boolean =>
  /^revert\b/i.test(title(commit)) || /\/revert-\d+-/.test(commit.subject);

const isFix = (commit: MergeCommit): boolean =>
  /^fix(?:\([^)]*\))?!?:/.test(title(commit)) ||
  /^Merge pull request #\d+ from [^/\s]+\/fix\//.test(commit.subject);

const rate = (count: number, merges: number): number | null =>
  merges === 0 ? null : Math.round((count / merges) * 1000) / 1000;

/**
 * How often merged work had to be undone or repaired. A revert is counted
 * once, as a revert, even when its title also reads as a fix.
 */
export function deliveryRates(commits: readonly MergeCommit[]): DeliveryRates {
  const reverts = commits.filter(isRevert).length;
  const fixes = commits.filter(
    (commit) => !isRevert(commit) && isFix(commit),
  ).length;
  return {
    merges: commits.length,
    reverts,
    fixes,
    revertRate: rate(reverts, commits.length),
    fixForwardRate: rate(fixes, commits.length),
  };
}

const RECORD = '\u001e';
const FIELD = '\u001f';

/** Parses `git log --format=%s<FIELD>%b<RECORD>` output. */
export const parseMergeLog = (output: string): readonly MergeCommit[] =>
  output
    .split(RECORD)
    .map((record) => record.replace(/^\n+/, ''))
    .filter((record) => record !== '')
    .map((record) => {
      const [subject = '', body = ''] = record.split(FIELD);
      return { subject, body };
    });

/** First-parent merges in the window; empty when git has no history. */
export function collectMerges(
  root: string,
  windowDays: number,
): readonly MergeCommit[] {
  const result = Bun.spawnSync(
    [
      'git',
      'log',
      '--first-parent',
      '--merges',
      `--since=${windowDays}.days`,
      `--format=%s${FIELD}%b${RECORD}`,
    ],
    { cwd: root, stdout: 'pipe', stderr: 'ignore' },
  );
  return result.exitCode === 0
    ? parseMergeLog(Buffer.from(result.stdout).toString())
    : [];
}
