import { assert, describe, setupRitewayBun, test } from 'riteway/bun';
import { deliveryRates, parseMergeLog } from './delivery-metrics';

setupRitewayBun();

const merge = (branch: string, title: string) => ({
  subject: `Merge pull request #7 from acme/${branch}`,
  body: `${title}\n`,
});

describe('deliveryRates', () => {
  test('counts reverts and fix-forward merges against all merges', () => {
    assert({
      given:
        'four merges: a feature, a fix by title, a fix by branch and a revert',
      should: 'report one revert and two fixes out of four',
      actual: deliveryRates([
        merge('feat/rename', 'feat(account): rename a project'),
        merge('pu/auth-3', 'fix(auth)!: reject an expired link'),
        merge('fix/port-probe', 'Port probe'),
        merge('revert-12-feat/rename', 'Revert "feat(account): rename"'),
      ]),
      expected: {
        merges: 4,
        reverts: 1,
        fixes: 2,
        revertRate: 0.25,
        fixForwardRate: 0.5,
      },
    });
  });

  test('never counts a revert twice', () => {
    assert({
      given: 'a revert landed from a fix branch',
      should: 'count it as a revert only',
      actual: deliveryRates([merge('fix/undo', 'Revert "feat: x"')]),
      expected: {
        merges: 1,
        reverts: 1,
        fixes: 0,
        revertRate: 1,
        fixForwardRate: 0,
      },
    });
  });

  test('reports no rate without a merge', () => {
    assert({
      given: 'an empty window',
      should: 'return null rates rather than divide by zero',
      actual: deliveryRates([]),
      expected: {
        merges: 0,
        reverts: 0,
        fixes: 0,
        revertRate: null,
        fixForwardRate: null,
      },
    });
  });
});

describe('parseMergeLog', () => {
  test('splits records and keeps a multi-line body', () => {
    assert({
      given: 'two git log records, the first with a two-line body',
      should: 'return each subject with its body',
      actual: parseMergeLog(
        'Merge a\u001ffix: one\n\nmore\n\u001e\nMerge b\u001f\u001e\n',
      ),
      expected: [
        { subject: 'Merge a', body: 'fix: one\n\nmore\n' },
        { subject: 'Merge b', body: '' },
      ],
    });
  });
});
