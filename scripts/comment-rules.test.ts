import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { assert, describe, setupRitewayBun, test } from 'riteway/bun';
import { taskCodesIn } from '../eslint.comments.mjs';
import { repositoryEslint } from '../eslint.config.test-support';

setupRitewayBun();

const workflows = resolve(import.meta.dir, '../.github/workflows');

describe('taskCodesIn', () => {
  test('finds task and issue codes, never standards that share the shape', () => {
    assert({
      given: 'a comment naming tasks, an acceptance criterion and standards',
      should: 'return only the task and issue codes',
      actual: taskCodesIn(
        ' ISSUE-11 and AUTH-6.2-AC7 hash with SHA-256 per RFC-9110 (ADR-0026), UTF-8',
      ).map(({ code }) => code),
      expected: ['ISSUE-11', 'AUTH-6.2-AC7'],
    });
  });
});

describe('acme/no-task-code-comments', () => {
  test('rejects a task code in a comment and leaves strings alone', async () => {
    const [result] = await repositoryEslint().lintText(
      "// ISSUE-11: name the error.\nexport const title = 'AUTH-3.1 — Given X';\n/** Hashes with SHA-256. */\nexport const hash = 1;\n",
      { filePath: 'packages/protocol/src/comment.ts' },
    );
    assert({
      given: 'a line comment citing an issue, a string and a clean comment',
      should: 'report the comment only, at the code',
      actual: result.messages.map(({ ruleId, line, column, message }) => ({
        ruleId,
        line,
        column,
        named: message.startsWith('Remove ISSUE-11 from this comment.'),
      })),
      expected: [
        {
          ruleId: 'acme/no-task-code-comments',
          line: 1,
          column: 4,
          named: true,
        },
      ],
    });
  });
});

describe('workflow comments', () => {
  test('cite no task or issue code', () => {
    const cited = readdirSync(workflows)
      .filter((name) => name.endsWith('.yml'))
      .flatMap((name) =>
        readFileSync(join(workflows, name), 'utf8')
          .split('\n')
          .flatMap((line, index) => {
            const comment = /(?:^|\s)#(.*)$/.exec(line)?.[1] ?? '';
            return taskCodesIn(comment).map(
              ({ code }) => `${name}:${index + 1} ${code}`,
            );
          }),
      );
    assert({
      given: 'every workflow under .github/workflows',
      should: 'carry no task or issue code in a comment',
      actual: cited,
      expected: [],
    });
  });
});
