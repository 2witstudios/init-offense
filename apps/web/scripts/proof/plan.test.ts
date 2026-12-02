import { assert, describe, setupRitewayBun, test } from 'riteway/bun';
import {
  nextLinks,
  pageProblems,
  parseProofArgs,
  proofName,
  redactText,
  redactUrl,
  type PageObservation,
} from './plan';

setupRitewayBun();

const page: PageObservation = {
  url: 'http://127.0.0.1:3000/settings',
  status: 200,
  title: 'Settings',
  consoleErrors: [],
  pageErrors: [],
  failedResponses: [],
  links: [],
};

describe('parseProofArgs', () => {
  test('reads paths and flags, defaulting the origin to PUBLIC_APP_URL', () => {
    assert({
      given: 'two paths, an output folder, crawl and a limit',
      should: 'return them with the environment origin',
      actual: parseProofArgs(
        ['/', '--out', 'evidence', '/settings', '--crawl', '--limit', '5'],
        'http://127.0.0.1:3000',
      ),
      expected: {
        base: 'http://127.0.0.1:3000',
        paths: ['/', '/settings'],
        out: 'evidence',
        crawl: true,
        limit: 5,
      },
    });
  });

  test('refuses a run with no page, no origin or a bad limit', () => {
    const results = [
      parseProofArgs([], 'http://127.0.0.1:3000'),
      parseProofArgs(['/'], undefined),
      parseProofArgs(['/', '--limit', '0'], 'http://127.0.0.1:3000'),
    ];
    assert({
      given: 'no path, no origin, and a zero limit',
      should: 'return an error for each',
      actual: results.map((result) => 'error' in result),
      expected: [true, true, true],
    });
  });
});

describe('proofName', () => {
  test('names a page by its path and query', () => {
    assert({
      given: 'the root, a nested path and an emailed link with a token',
      should: 'return file-safe names without the origin or any query value',
      actual: [
        proofName('http://127.0.0.1:3000/'),
        proofName('http://127.0.0.1:3000/settings/security'),
        proofName('http://127.0.0.1:3000/auth/confirm?token=abc'),
      ],
      expected: ['root', 'settings-security', 'auth-confirm-token'],
    });
  });
});

describe('redactUrl', () => {
  test('replaces every query value and drops credentials', () => {
    assert({
      given: 'an emailed link with a token, a URL with credentials and text',
      should: 'keep the keys and paths and none of the secret values',
      actual: [
        redactUrl('http://127.0.0.1:3000/auth/confirm?token=abc&next=%2Fhome'),
        redactUrl('http://user:pass@127.0.0.1:3000/'),
        redactText(
          'Failed to load http://127.0.0.1:3000/api/x?token=abc (500)',
        ),
        redactUrl('not a url'),
      ],
      expected: [
        'http://127.0.0.1:3000/auth/confirm?token=REDACTED&next=REDACTED',
        'http://127.0.0.1:3000/',
        'Failed to load http://127.0.0.1:3000/api/x?token=REDACTED (500)',
        'not a url',
      ],
    });
  });
});

describe('pageProblems', () => {
  test('accepts a page that loaded cleanly', () => {
    assert({
      given: 'a 200 with no errors',
      should: 'report nothing',
      actual: pageProblems(page),
      expected: [],
    });
  });

  test('names every reason a page is not proof', () => {
    assert({
      given:
        'a 500 with an uncaught error, a console error and a failed request',
      should: 'list each',
      actual: pageProblems({
        ...page,
        status: 500,
        pageErrors: ['x is not a function'],
        consoleErrors: ['hydration failed'],
        failedResponses: ['503 http://127.0.0.1:3000/api/ops/health'],
      }),
      expected: [
        'responded 500',
        'uncaught error: x is not a function',
        'console error: hydration failed',
        'server error: 503 http://127.0.0.1:3000/api/ops/health',
      ],
    });
  });

  test('treats a page that never answered as a failure', () => {
    assert({
      given: 'no response',
      should: 'say so',
      actual: pageProblems({ ...page, status: null }),
      expected: ['no response'],
    });
  });
});

describe('nextLinks', () => {
  test('keeps unseen same-origin pages within the limit', () => {
    assert({
      given:
        'a seen link, a fragment, another origin, a mail link and two new pages',
      should: 'return the new same-origin pages up to the limit',
      actual: nextLinks(
        'http://127.0.0.1:3000',
        [
          'http://127.0.0.1:3000/',
          'http://127.0.0.1:3000/#main',
          'https://example.com/elsewhere',
          'mailto:person@example.com',
          'http://127.0.0.1:3000/terms',
          'http://127.0.0.1:3000/privacy',
          'http://127.0.0.1:3000/settings',
        ],
        new Set(['http://127.0.0.1:3000/']),
        2,
      ),
      expected: [
        'http://127.0.0.1:3000/terms',
        'http://127.0.0.1:3000/privacy',
      ],
    });
  });
});
