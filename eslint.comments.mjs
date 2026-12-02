// Standards, algorithms and identifier schemes whose names share the shape
// of a task code (`SHA-256`, `RFC-9110`).
const technicalPrefixes = new Set([
  'ADR',
  'AES',
  'BCP',
  'CVE',
  'CWE',
  'ECMA',
  'ES',
  'HMAC',
  'HS',
  'HTTP',
  'ISO',
  'PS',
  'RFC',
  'RS',
  'SHA',
  'SHA2',
  'SHA3',
  'TLS',
  'UTF',
  'WCAG',
]);

const taskCode = /\b([A-Z][A-Z0-9]{1,7})-\d+(?:\.\d+)*(?:-AC\d+)?\b/g;

/** Every task or issue code in a comment's text, with its offset. */
export function taskCodesIn(text) {
  return [...text.matchAll(taskCode)]
    .filter((match) => !technicalPrefixes.has(match[1]))
    .map((match) => ({ code: match[0], index: match.index }));
}

const noTaskCodeComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      taskCode:
        'Remove {{code}} from this comment. A comment states what the code must keep true; which task or issue produced it is in git history and the pull request. If nothing is left once the reference is gone, delete the comment.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    return {
      Program() {
        for (const comment of source.getAllComments())
          for (const { code, index } of taskCodesIn(comment.value)) {
            // `comment.value` starts after the two-character opener.
            const start = comment.range[0] + 2 + index;
            context.report({
              loc: {
                start: source.getLocFromIndex(start),
                end: source.getLocFromIndex(start + code.length),
              },
              messageId: 'taskCode',
              data: { code },
            });
          }
      },
    };
  },
};

export const commentRules = {
  rules: { 'no-task-code-comments': noTaskCodeComments },
};
