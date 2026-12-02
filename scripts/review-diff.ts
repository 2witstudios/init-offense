/** Live PR diff facts; reviewers cannot opt into a lighter evidence tier. */
export type ReviewDiff = {
  readonly headSha: string;
  readonly complete: boolean;
  readonly files: readonly {
    readonly path: string;
    readonly previousPath?: string;
    readonly status: string;
    readonly oldMode?: string;
    readonly newMode?: string;
  }[];
};

const documentPath = (path: string): boolean =>
  /^docs\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.md$/.test(path) &&
  !/(?:^|\/)(?:AGENTS|CLAUDE|SKILL)\.md$/i.test(path) &&
  !/(?:^|\/)(?:skills|templates|workflows)(?:\/|$)/i.test(path);

type DiffFile = ReviewDiff['files'][number];

/** A regular, non-executable file changed in place at an accepted path. */
const plainChange = (
  file: DiffFile,
  accepted: (path: string) => boolean,
): boolean => {
  if (!accepted(file.path)) return false;
  if (file.status === 'added')
    return file.oldMode === undefined && file.newMode === '100644';
  if (file.status === 'removed')
    return file.oldMode === '100644' && file.newMode === undefined;
  if (file.status === 'renamed')
    return (
      Boolean(file.previousPath && accepted(file.previousPath)) &&
      file.oldMode === '100644' &&
      file.newMode === '100644'
    );
  return (
    file.status === 'modified' &&
    file.oldMode === '100644' &&
    file.newMode === '100644'
  );
};

const everyFile = (
  diff: ReviewDiff | undefined,
  headSha: string,
  accepted: (file: DiffFile) => boolean,
): boolean =>
  Boolean(
    diff?.complete &&
    diff.headSha === headSha &&
    diff.files.length > 0 &&
    diff.files.every(accepted),
  );

/** Missing, mixed, executable, symlink, renamed-in instructions fail closed. */
export function documentationOnly(
  diff: ReviewDiff | undefined,
  headSha: string,
): boolean {
  return everyFile(diff, headSha, (file) => plainChange(file, documentPath));
}

/**
 * policy/risk-tiers.json: the paths whose changes the CI gate and browser
 * suite decide on their own. Everything else, and anything matching
 * `protectedWithin`, needs an independent review record.
 */
export type RiskTiers = {
  readonly routine: readonly string[];
  readonly protectedWithin: readonly string[];
};

const globList = (value: unknown): readonly string[] | undefined =>
  Array.isArray(value) &&
  value.every((entry) => typeof entry === 'string' && entry !== '')
    ? (value as readonly string[])
    : undefined;

/** A malformed file names no routine path, so every change needs a record. */
export function parseRiskTiers(json: string | undefined): RiskTiers {
  const none: RiskTiers = { routine: [], protectedWithin: [] };
  if (json === undefined) return none;
  try {
    const parsed = JSON.parse(json) as Record<string, unknown> | null;
    const routine = globList(parsed?.routine);
    const protectedWithin = globList(parsed?.protectedWithin);
    return routine && protectedWithin ? { routine, protectedWithin } : none;
  } catch {
    return none;
  }
}

const matchesAny = (globs: readonly string[], path: string): boolean =>
  globs.some((glob) => new Bun.Glob(glob).match(path));

const testFile = (path: string): boolean =>
  /\.(test|integration|e2e)\.tsx?$/.test(path);

/**
 * Whether every changed file sits in a routine path. Removing or renaming a
 * test never qualifies: a routine change may add or edit proof, not drop it.
 */
export function routineChange(
  diff: ReviewDiff | undefined,
  headSha: string,
  tiers: RiskTiers,
): boolean {
  const routinePath = (path: string): boolean =>
    matchesAny(tiers.routine, path) && !matchesAny(tiers.protectedWithin, path);
  return everyFile(
    diff,
    headSha,
    (file) =>
      plainChange(file, routinePath) &&
      !(
        testFile(file.previousPath ?? file.path) &&
        file.status !== 'added' &&
        file.status !== 'modified'
      ),
  );
}
