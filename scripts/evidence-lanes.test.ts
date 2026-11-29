import { assert, describe, setupRitewayBun, test } from 'riteway/bun';
import { ciLaneProblems, FULL_LANE, jobCondition } from './evidence-lanes';

setupRitewayBun();

const laneWorkflows = {
  'ci.yml': [
    'jobs:',
    '  checks:',
    `    if: \${{ ${FULL_LANE} }}`,
    '    steps:',
    '      - if: failure()',
    '  affected:',
    `    if: \${{ !(${FULL_LANE}) }}`,
    '  audit:',
    '    steps: []',
    '  migrations:',
    '    steps: []',
    '  integration:',
    `    if: \${{ ${FULL_LANE} }}`,
  ].join('\n'),
  'e2e.yml': ['jobs:', '  e2e:', `    if: \${{ ${FULL_LANE} }}`].join('\n'),
};

describe('jobCondition', () => {
  test("reads a job's own condition, never a step's", () => {
    assert({
      given: 'a job with an if: and a later job with only a step-level if:',
      should: 'return the job condition and undefined',
      actual: [
        jobCondition(
          'jobs:\n  a:\n    if: always()\n  b:\n    steps:\n      - if: x',
          'a',
        ),
        jobCondition(
          'jobs:\n  a:\n    if: always()\n  b:\n    steps:\n      - if: x',
          'b',
        ),
      ],
      expected: ['always()', undefined],
    });
  });
});

describe('ciLaneProblems', () => {
  test('accepts the two-lane wiring', () => {
    assert({
      given: 'workflows whose jobs carry the full and affected conditions',
      should: 'report nothing',
      actual: ciLaneProblems(laneWorkflows),
      expected: [],
    });
  });

  test('flags a full-lane job whose condition was narrowed', () => {
    assert({
      given: 'an integration job that skips every pull request',
      should: 'fail with UNRUN_SUITE naming the job and the condition',
      actual: ciLaneProblems({
        ...laneWorkflows,
        'ci.yml': laneWorkflows['ci.yml'].replace(
          /(integration:\n {4}if: ).*/,
          "$1github.event_name == 'push'",
        ),
      }),
      expected: [
        {
          code: 'UNRUN_SUITE',
          detail: `ci.yml job integration must have if: \${{ ${FULL_LANE} }}; found github.event_name == 'push'`,
        },
      ],
    });
  });

  test('flags an always-on job that gained a condition', () => {
    assert({
      given: 'an audit job limited to the full lane',
      should: 'fail: the audit runs on every event',
      actual: ciLaneProblems({
        ...laneWorkflows,
        'ci.yml': laneWorkflows['ci.yml'].replace(
          '  audit:',
          '  audit:\n    if: false',
        ),
      }).map(({ detail }) => detail),
      expected: [
        'ci.yml job audit must run on every event (no if:); found false',
      ],
    });
  });
});
