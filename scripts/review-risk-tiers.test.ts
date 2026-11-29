import { assert, describe, setupRitewayBun, test } from 'riteway/bun';
import {
  parseRiskTiers,
  routineChange,
  type ReviewDiff,
  type RiskTiers,
} from './review-diff';
import { ROUTINE_CHANGE } from './review-record';
import {
  pr,
  record,
  rules,
  sha,
  verifyReviewRecord,
} from './review-record.test-support';

setupRitewayBun();

type DiffFile = ReviewDiff['files'][number];

const file = (path: string, overrides: Partial<DiffFile> = {}): DiffFile => ({
  path,
  status: 'modified',
  oldMode: '100644',
  newMode: '100644',
  ...overrides,
});

const diff = (...files: readonly DiffFile[]): ReviewDiff => ({
  headSha: sha,
  complete: true,
  files,
});

const tiers: RiskTiers = rules.riskTiers;

describe('routineChange', () => {
  test('accepts changes confined to routine paths', () => {
    assert({
      given: 'a feature edit and a new browser test',
      should: 'be routine',
      actual: routineChange(
        diff(
          file('apps/web/src/features/account/rename.ts'),
          file('apps/web/e2e/rename.e2e.ts', {
            status: 'added',
            oldMode: undefined,
          }),
        ),
        sha,
        tiers,
      ),
      expected: true,
    });
  });

  test('fails closed on anything outside the routine paths', () => {
    const cases = [
      diff(file('scripts/review-record.ts')),
      diff(file('policy/risk-tiers.json')),
      diff(file('apps/web/src/features/auth/sign-in.ts')),
      diff(
        file('apps/web/src/features/account/rename.ts'),
        file('packages/db/migrations/0001_init.sql'),
      ),
      diff(file('apps/web/src/features/account/run.ts', { newMode: '100755' })),
      diff(
        file('apps/web/src/features/account/link.ts', { newMode: '120000' }),
      ),
      diff(
        file('apps/web/src/features/account/moved.ts', {
          status: 'renamed',
          previousPath: 'packages/auth/src/moved.ts',
        }),
      ),
      {
        ...diff(file('apps/web/src/features/account/rename.ts')),
        complete: false,
      },
      {
        ...diff(file('apps/web/src/features/account/rename.ts')),
        headSha: 'b'.repeat(40),
      },
      diff(),
      undefined,
    ];
    assert({
      given:
        'harness, policy, protected-within, mixed, executable, symlink, renamed-in, incomplete, stale, empty and missing diffs',
      should: 'treat none of them as routine',
      actual: cases.map((entry) => routineChange(entry, sha, tiers)),
      expected: cases.map(() => false),
    });
  });

  test('never lets a routine change drop a test', () => {
    assert({
      given: 'a removed unit test and a renamed browser test in routine paths',
      should: 'require a record for both',
      actual: [
        routineChange(
          diff(
            file('apps/web/src/features/account/rename.test.ts', {
              status: 'removed',
              newMode: undefined,
            }),
          ),
          sha,
          tiers,
        ),
        routineChange(
          diff(
            file('apps/web/e2e/renamed.e2e.ts', {
              status: 'renamed',
              previousPath: 'apps/web/e2e/rename.e2e.ts',
            }),
          ),
          sha,
          tiers,
        ),
      ],
      expected: [false, false],
    });
  });
});

describe('parseRiskTiers', () => {
  test('names no routine path when the file is missing or malformed', () => {
    const none = { routine: [], protectedWithin: [] };
    assert({
      given: 'no file, invalid JSON, a missing list and a non-string entry',
      should: 'return empty tiers, so every change needs a record',
      actual: [
        parseRiskTiers(undefined),
        parseRiskTiers('{'),
        parseRiskTiers('{"routine":["a/**"]}'),
        parseRiskTiers('{"routine":["a/**",1],"protectedWithin":[]}'),
        parseRiskTiers('null'),
      ],
      expected: [none, none, none, none, none],
    });
  });
});

describe('review-record for a routine change', () => {
  const routine = {
    ...pr,
    diff: diff(file('apps/web/src/features/account/rename.ts')),
  };

  test('succeeds without a record', () => {
    assert({
      given: 'a routine change with no review record',
      should: 'pass, leaving the decision to the required checks',
      actual: verifyReviewRecord(routine, []),
      expected: { state: 'success', description: ROUTINE_CHANGE },
    });
  });

  test('still obeys a record that refuses the change', () => {
    assert({
      given: 'a routine change whose record requests changes',
      should: 'fail',
      actual: verifyReviewRecord(routine, [
        record({
          verdict: '1 blocker / 0 major / 0 minor / 0 nit — REQUEST CHANGES',
        }),
      ]).state,
      expected: 'failure',
    });
  });

  test('keeps a protected change pending until a record exists', () => {
    assert({
      given: 'a change to the verifier itself with no record',
      should: 'stay pending',
      actual: verifyReviewRecord(
        { ...pr, diff: diff(file('scripts/review-record.ts')) },
        [],
      ).state,
      expected: 'pending',
    });
  });

  test('fails closed on an unreadable linked page', () => {
    assert({
      given: 'a routine change that links a page the verifier cannot read',
      should: 'fail rather than pass on the tier',
      actual: verifyReviewRecord(routine, [], ['page1']).state,
      expected: 'failure',
    });
  });
});
