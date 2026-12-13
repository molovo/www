/**
 * Standard.site (https://standard.site) integration.
 *
 * Every post is mirrored to an atproto `site.standard.document` record in the
 * molovo.co repo, grouped under a single `site.standard.publication` record.
 *
 * Record keys are derived deterministically from each post's slug and date, so
 * the site can render AT-URIs at build time without having to read anything
 * back from the PDS, and the publishing script (scripts/publish-standard-site.ts)
 * can upsert records with putRecord instead of tracking state in the repo.
 *
 * This module is shared by Next.js and the publishing script (which runs under
 * plain Node with type stripping), so it must stay dependency-free and only use
 * erasable TypeScript syntax.
 */

/** DID for @molovo.co */
export const STANDARD_SITE_DID = 'did:plc:z3dnlcxaxn42c3ka23rhjzp7'

/** Base URL of the publication. No trailing slash, per the lexicon. */
export const STANDARD_SITE_URL = 'https://molovo.co'

/** Path posts are served under, relative to STANDARD_SITE_URL */
const STANDARD_SITE_POSTS_PATH = '/writing'

export const PUBLICATION_COLLECTION = 'site.standard.publication'
export const DOCUMENT_COLLECTION = 'site.standard.document'

/**
 * Fixed record key for the publication record. This is a TID generated once
 * for 2026-12-13T00:00:00Z. Never change it: it's what the
 * /.well-known/site.standard.publication endpoint returns, and what every
 * document record points at.
 */
export const PUBLICATION_RKEY = '3n4j4hnk22222'

export const publicationUri = () =>
  `at://${STANDARD_SITE_DID}/${PUBLICATION_COLLECTION}/${PUBLICATION_RKEY}`

const S32 = '234567abcdefghijklmnopqrstuvwxyz'

/**
 * Encode a TID (https://atproto.com/specs/tid): 1 zero bit, 53 bits of
 * microseconds since the Unix epoch, then a 10 bit clock identifier, encoded
 * as 13 characters of base32-sortable.
 */
const encodeTid = (micros: bigint, clockId: number): string => {
  let value = (micros << BigInt(10)) | BigInt(clockId & 1023)
  let out = ''

  for (let i = 0; i < 13; i++) {
    out = S32[Number(value & BigInt(31))] + out
    value >>= BigInt(5)
  }

  return out
}

/** 32-bit FNV-1a. Only used to spread record keys, not for anything secure. */
const fnv1a = (input: string): number => {
  let hash = 0x811c9dc5

  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }

  return hash >>> 0
}

/**
 * Deterministic record key for a post. The timestamp is the post's publish
 * date (so keys sort chronologically like a normal TID), offset within that
 * day by a hash of the slug so two posts on the same day can't collide.
 *
 * Changing a post's slug or date changes its record key. The publishing
 * script deletes the old record when that happens.
 */
export const documentRkey = (slug: string, date: string): string => {
  const millis = Date.parse(date)

  if (Number.isNaN(millis)) {
    throw new Error(`Invalid date "${date}" for post "${slug}"`)
  }

  const hash = fnv1a(slug)
  const offset = BigInt(hash % 86_400_000_000) // microseconds in a day

  return encodeTid(BigInt(millis) * BigInt(1000) + offset, hash >>> 22)
}

export const documentUri = (slug: string, date: string) =>
  `at://${STANDARD_SITE_DID}/${DOCUMENT_COLLECTION}/${documentRkey(slug, date)}`

export const documentPath = (slug: string) =>
  `${STANDARD_SITE_POSTS_PATH}/${slug}`
