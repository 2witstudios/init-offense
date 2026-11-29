import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { assert, describe, setupRitewayBun, test } from 'riteway/bun';

setupRitewayBun();

const root = resolve(import.meta.dir, '..');
const WORD_BUDGET = 1000;

/** Relative link targets in a Markdown file that do not exist on disk. */
const brokenLinks = (file: string): readonly string[] => {
  const path = resolve(root, file);
  return [
    ...readFileSync(path, 'utf8').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g),
  ]
    .map((match) => match[1] ?? '')
    .filter((target) => !/^[a-z]+:/.test(target))
    .filter((target) => !existsSync(resolve(dirname(path), target)));
};

describe('AGENTS.md', () => {
  const map = readFileSync(resolve(root, 'AGENTS.md'), 'utf8');

  test('stays inside its word budget', () => {
    const words = map.split(/\s+/).filter((word) => word !== '').length;
    assert({
      given: 'the map every agent session loads',
      should: `hold at most ${WORD_BUDGET} words; move procedure to a linked document or skill, and a rule a check can enforce into that check`,
      actual: words <= WORD_BUDGET,
      expected: true,
    });
  });

  test('links only to files that exist', () => {
    assert({
      given: 'the map and the procedure document it delegates to',
      should: 'have no broken relative link',
      actual: [
        ...brokenLinks('AGENTS.md'),
        ...brokenLinks('docs/development/work-management.md'),
      ],
      expected: [],
    });
  });

  test('keeps the drive block the bootstrap rewrites', () => {
    assert({
      given: 'the map',
      should: 'carry the drive markers in order under Work management',
      actual:
        /## Work management\n[\s\S]*<!-- drive:start -->[\s\S]*<!-- drive:end -->/.test(
          map,
        ),
      expected: true,
    });
  });

  test('is the only top-level agent map', () => {
    assert({
      given: 'the repository root',
      should: 'hold no CLAUDE.md beside AGENTS.md',
      actual: existsSync(resolve(root, 'CLAUDE.md')),
      expected: false,
    });
  });
});
