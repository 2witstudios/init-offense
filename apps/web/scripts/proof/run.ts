#!/usr/bin/env bun
/**
 * `bun proof <path>...`: loads each page of a running app in Chromium and
 * writes a screenshot and a JSON observation per page, so a change ships
 * with evidence of what a person would see. Exits 1 when a page answers
 * 4xx or 5xx, throws, logs a console error or triggers a 5xx request. With
 * `--crawl` it follows same-origin links from the given pages; it only
 * navigates, so it submits nothing.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import {
  nextLinks,
  pageProblems,
  parseProofArgs,
  proofName,
  redactText,
  redactUrl,
  type PageObservation,
} from './plan';

async function observe(
  page: Page,
  url: string,
  screenshot: string,
): Promise<PageObservation> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error')
      consoleErrors.push(redactText(message.text()));
  });
  page.on('pageerror', (error) => pageErrors.push(redactText(error.message)));
  page.on('response', (response) => {
    if (response.status() >= 500)
      failedResponses.push(`${response.status()} ${redactUrl(response.url())}`);
  });
  const response = await page
    .goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
    .catch(() => null);
  await page.screenshot({ path: screenshot, fullPage: true });
  return {
    url: redactUrl(url),
    status: response?.status() ?? null,
    title: await page.title(),
    consoleErrors,
    pageErrors,
    failedResponses,
    links: await page.$$eval('a[href]', (anchors) =>
      anchors.map((anchor) => (anchor as HTMLAnchorElement).href),
    ),
  };
}

const parsed = parseProofArgs(
  process.argv.slice(2),
  process.env.PUBLIC_APP_URL,
);
if ('error' in parsed) {
  process.stderr.write(`${parsed.error}\n`);
  process.exit(2);
}
await mkdir(parsed.out, { recursive: true });
const chromiumPath = process.env.PROOF_CHROMIUM_PATH;
const browser = await chromium.launch(
  chromiumPath ? { executablePath: chromiumPath } : {},
);
const queue = parsed.paths.map((path) => new URL(path, parsed.base).href);
const seen = new Set(queue);
let failed = false;
try {
  for (let visited = 0; visited < queue.length; visited += 1) {
    const url = queue[visited] ?? '';
    const context = await browser.newContext();
    const name = proofName(url);
    const observation = await observe(
      await context.newPage(),
      url,
      join(parsed.out, `${name}.png`),
    );
    await context.close();
    const problems = pageProblems(observation);
    await writeFile(
      join(parsed.out, `${name}.json`),
      `${JSON.stringify(
        { ...observation, links: observation.links.map(redactUrl), problems },
        null,
        2,
      )}\n`,
    );
    failed ||= problems.length > 0;
    process.stdout.write(
      `${problems.length === 0 ? 'PASS' : 'FAIL'} ${redactUrl(url)} → ${join(parsed.out, `${name}.png`)}\n${problems.map((problem) => `  ${problem}\n`).join('')}`,
    );
    if (parsed.crawl)
      for (const link of nextLinks(
        parsed.base,
        observation.links,
        seen,
        parsed.limit - queue.length,
      )) {
        seen.add(link);
        queue.push(link);
      }
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
