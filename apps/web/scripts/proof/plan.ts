/** What one visited page showed, as the browser observed it. */
export type PageObservation = {
  readonly url: string;
  readonly status: number | null;
  readonly title: string;
  readonly consoleErrors: readonly string[];
  readonly pageErrors: readonly string[];
  readonly failedResponses: readonly string[];
  readonly links: readonly string[];
};

export type ProofOptions = {
  readonly base: string;
  readonly paths: readonly string[];
  readonly out: string;
  readonly crawl: boolean;
  readonly limit: number;
};

const usage =
  'usage: bun proof <path|url>... [--base <origin>] [--out <dir>] [--crawl] [--limit <pages>]';

const flagValue = (
  argv: readonly string[],
  flag: string,
): string | undefined => {
  const index = argv.indexOf(flag);
  return index === -1 ? undefined : argv[index + 1];
};

/** Parses the command line; the origin falls back to PUBLIC_APP_URL. */
export function parseProofArgs(
  argv: readonly string[],
  publicAppUrl: string | undefined,
): ProofOptions | { readonly error: string } {
  const valued = new Set(['--base', '--out', '--limit']);
  const paths = argv.filter(
    (arg, index) => !arg.startsWith('--') && !valued.has(argv[index - 1] ?? ''),
  );
  const base = flagValue(argv, '--base') ?? publicAppUrl;
  const limit = Number(flagValue(argv, '--limit') ?? '25');
  if (paths.length === 0) return { error: usage };
  if (!base || !URL.canParse(base))
    return {
      error: `proof: no origin; pass --base or set PUBLIC_APP_URL\n${usage}`,
    };
  if (!Number.isInteger(limit) || limit < 1)
    return { error: `proof: --limit must be a positive integer\n${usage}` };
  return {
    base,
    paths,
    out: flagValue(argv, '--out') ?? 'proof',
    crawl: argv.includes('--crawl'),
    limit,
  };
}

/**
 * A URL safe to print, store and name a file after: every query value is
 * replaced, since an emailed link carries its bearer token there and the
 * confirm pages render without redeeming it. Navigation uses the original.
 */
export function redactUrl(url: string): string {
  if (!URL.canParse(url)) return url;
  const redacted = new URL(url);
  for (const key of [...redacted.searchParams.keys()])
    redacted.searchParams.set(key, 'REDACTED');
  redacted.username = '';
  redacted.password = '';
  return redacted.href;
}

/** `redactUrl` applied to every URL inside free text (a console message). */
export const redactText = (text: string): string =>
  text.replace(/https?:\/\/[^\s"'<>)]+/g, (url) => redactUrl(url));

/** A file-safe name for a page: its path and query keys, never a value. */
export function proofName(url: string): string {
  const { pathname, searchParams } = new URL(url);
  const keys = [...new Set(searchParams.keys())].join('-');
  const slug = `${pathname}-${keys}`
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug === '' ? 'root' : slug.slice(0, 80);
}

/** Why this page is not proof of a working change; empty when it is. */
export function pageProblems(page: PageObservation): readonly string[] {
  return [
    ...(page.status === null
      ? ['no response']
      : page.status >= 400
        ? [`responded ${page.status}`]
        : []),
    ...page.pageErrors.map((error) => `uncaught error: ${error}`),
    ...page.consoleErrors.map((error) => `console error: ${error}`),
    ...page.failedResponses.map((response) => `server error: ${response}`),
  ];
}

/**
 * The same-origin pages a crawl visits next: links not yet seen, without
 * their fragment, up to the page limit.
 */
export function nextLinks(
  origin: string,
  links: readonly string[],
  seen: ReadonlySet<string>,
  remaining: number,
): readonly string[] {
  const next = new Set<string>();
  for (const link of links) {
    if (!URL.canParse(link)) continue;
    const url = new URL(link);
    url.hash = '';
    if (url.origin !== new URL(origin).origin) continue;
    if (!/^https?:$/.test(url.protocol)) continue;
    if (!seen.has(url.href)) next.add(url.href);
  }
  return [...next].slice(0, Math.max(0, remaining));
}
