import { createHash } from 'node:crypto';

/**
 * The zero-trust model every emailed link follows (ADR 0025): the
 * link carries only an opaque CSPRNG token; the server stores its SHA3-256
 * digest keyed by purpose, with the subject in the row's value and its
 * expiry, and consumes it atomically once. Nothing about the account or the
 * operation travels inside the token.
 */
export const EMAILED_LINK_PURPOSES = [
  'sign-in',
  'email-change-approve',
  'email-change-verify',
] as const;

export type EmailedLinkPurpose = (typeof EMAILED_LINK_PURPOSES)[number];

/** 32 CSPRNG bytes (256 bits), base64url-encoded: 43 characters. */
export function generateEmailedLinkToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
    'base64url',
  );
}

const digest = (token: string): string =>
  createHash('sha3-256').update(token).digest('hex');

/**
 * Better Auth's magic-link plugin prepends this to whatever its token
 * hasher returns, so its rows can never be consumed as another plugin's.
 */
const MAGIC_LINK_NAMESPACE = 'magic-link:';

/**
 * What the magic-link plugin's hasher returns for a sign-in token: the
 * stored identifier without the namespace the plugin adds itself.
 */
export const magicLinkStoredToken = (token: string): string =>
  `sign-in:${digest(token)}`;

/**
 * Everything before the digest in a stored identifier. Sign-in rows are
 * written by the magic-link plugin and carry its namespace; the email-change
 * rows are written here and do not.
 */
export const emailedLinkPrefix = (purpose: EmailedLinkPurpose): string =>
  `${purpose === 'sign-in' ? MAGIC_LINK_NAMESPACE : ''}${purpose}:`;

/**
 * The only form of a token the server keeps, exactly as its row's
 * identifier. The purpose prefix scopes the lookup, so a token issued for
 * one flow can never be consumed by another.
 */
export const emailedLinkIdentifier = (
  purpose: EmailedLinkPurpose,
  token: string,
): string => `${emailedLinkPrefix(purpose)}${digest(token)}`;
