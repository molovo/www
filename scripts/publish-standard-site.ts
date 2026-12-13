/**
 * Publishes molovo.co's posts to atproto as Standard.site records.
 * See https://standard.site and src/utils/standard-site.ts.
 *
 *   node scripts/publish-standard-site.ts            # publish
 *   node scripts/publish-standard-site.ts --dry-run  # print, don't write
 *
 * Environment:
 *   ATPROTO_APP_PASSWORD  App password for @molovo.co (required unless --dry-run)
 *   ATPROTO_PDS           PDS URL. Optional, resolved from the DID document if unset
 *
 * The script is idempotent: records are upserted with putRecord under
 * deterministic record keys, unchanged records are skipped, and document
 * records belonging to this publication that no longer match a post are
 * deleted.
 */
import { AtpAgent } from '@atproto/api'
import type { Program, Expression, Pattern } from 'estree'
import type { Root, RootContent, Nodes } from 'mdast'
import { glob } from 'glob'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import remarkMdx from 'remark-mdx'
import remarkParse from 'remark-parse'
import sharp from 'sharp'
import { unified } from 'unified'
import {
  DOCUMENT_COLLECTION,
  PUBLICATION_COLLECTION,
  PUBLICATION_RKEY,
  STANDARD_SITE_DID,
  STANDARD_SITE_URL,
  documentPath,
  documentRkey,
  publicationUri,
} from '../src/utils/standard-site.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const DRY_RUN = process.argv.includes('--dry-run')
const MAX_BLOB_SIZE = 1_000_000

const PUBLICATION = {
  name: 'molovo.',
  description:
    'Writing about design, development and the web, from James Dinsdale.',
  icon: path.join(ROOT, 'src/app/icon.svg'),
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type JsonBlob = {
  $type: 'blob'
  ref: { $link: string } | unknown
  mimeType: string
  size: number
}

type StoredRecord = {
  uri: string
  value: Record<string, unknown>
}

type ImportRef = { __import: string }

type Post = {
  slug: string
  file: string
  title: string
  description?: string
  date: string
  tags?: string[]
  coverImage?: string
  textContent: string
}

type Image = { data: Buffer; mimeType: string }

/* -------------------------------------------------------------------------- */
/* Reading posts                                                              */
/* -------------------------------------------------------------------------- */

const isImportRef = (value: unknown): value is ImportRef =>
  typeof value === 'object' && value !== null && '__import' in value

/**
 * Evaluates the literal parts of an MDX `export const metadata = {...}`.
 * Imported identifiers (e.g. images) become ImportRefs, anything else that
 * isn't a plain literal becomes undefined.
 */
const evaluate = (
  node: Expression | Pattern | null | undefined,
  imports: Map<string, string>,
): unknown => {
  if (!node) {
    return undefined
  }

  switch (node.type) {
    case 'Literal':
      return node.value
    case 'TemplateLiteral':
      return node.expressions.length === 0
        ? node.quasis.map((q) => q.value.cooked).join('')
        : undefined
    case 'ArrayExpression':
      return node.elements.map((el) =>
        el && el.type !== 'SpreadElement' ? evaluate(el, imports) : undefined,
      )
    case 'ObjectExpression':
      return Object.fromEntries(
        node.properties.flatMap((prop) => {
          if (prop.type !== 'Property' || prop.computed) {
            return []
          }

          const key =
            prop.key.type === 'Identifier'
              ? prop.key.name
              : prop.key.type === 'Literal'
                ? String(prop.key.value)
                : undefined

          return key ? [[key, evaluate(prop.value as Expression, imports)]] : []
        }),
      )
    case 'Identifier': {
      const source = imports.get(node.name)
      return source ? ({ __import: source } satisfies ImportRef) : undefined
    }
    case 'NewExpression':
      // new Date('2024-01-15')
      return node.callee.type === 'Identifier' &&
        node.callee.name === 'Date' &&
        node.arguments[0]?.type === 'Literal'
        ? node.arguments[0].value
        : undefined
    default:
      return undefined
  }
}

const readMetadata = (tree: Root) => {
  const imports = new Map<string, string>()
  let metadata: Record<string, unknown> | undefined

  for (const node of tree.children) {
    if (node.type !== 'mdxjsEsm') {
      continue
    }

    const program = node.data?.estree as Program | undefined

    for (const statement of program?.body ?? []) {
      if (statement.type === 'ImportDeclaration') {
        for (const specifier of statement.specifiers) {
          if (specifier.type === 'ImportDefaultSpecifier') {
            imports.set(specifier.local.name, String(statement.source.value))
          }
        }
      }

      if (
        statement.type === 'ExportNamedDeclaration' &&
        statement.declaration?.type === 'VariableDeclaration'
      ) {
        for (const declarator of statement.declaration.declarations) {
          if (
            declarator.id.type === 'Identifier' &&
            declarator.id.name === 'metadata'
          ) {
            metadata = evaluate(declarator.init, imports) as Record<
              string,
              unknown
            >
          }
        }
      }
    }
  }

  return metadata
}

// Nodes that carry no readable prose: ESM, JSX components, JS expressions,
// code samples and raw HTML.
const SKIP = new Set([
  'mdxjsEsm',
  'mdxJsxFlowElement',
  'mdxFlowExpression',
  'mdxTextExpression',
  'code',
  'html',
  'definition',
  'thematicBreak',
  'image',
  'imageReference',
])

const BLOCK_CONTAINERS = new Set(['list', 'listItem', 'blockquote', 'table'])

/** Plain text for textContent: no markdown, no JSX, paragraphs kept apart. */
const plainText = (node: Nodes): string => {
  if (SKIP.has(node.type)) {
    return ''
  }

  if (node.type === 'text' || node.type === 'inlineCode') {
    return node.value
  }

  if (node.type === 'break') {
    return '\n'
  }

  if (!('children' in node)) {
    return ''
  }

  const parts = (node.children as Nodes[]).map(plainText)

  if (node.type === 'root') {
    return parts.filter((p) => p.trim()).join('\n\n')
  }

  if (BLOCK_CONTAINERS.has(node.type) || node.type === 'tableRow') {
    return parts
      .filter((p) => p.trim())
      .join(node.type === 'tableRow' ? ' ' : '\n')
  }

  return parts.join('')
}

const resolveImport = (source: string, file: string) => {
  if (source.startsWith('@/')) {
    return path.join(ROOT, 'src', source.slice(2))
  }

  if (source.startsWith('.')) {
    return path.resolve(path.dirname(file), source)
  }

  return undefined
}

const readPost = async (file: string): Promise<Post> => {
  const slug = path.basename(file, '.mdx')
  const source = await readFile(file, 'utf-8')
  const tree = unified().use(remarkParse).use(remarkMdx).parse(source) as Root
  const metadata = readMetadata(tree)

  if (!metadata || typeof metadata.title !== 'string') {
    throw new Error(`${file}: couldn't read a title from metadata`)
  }

  if (typeof metadata.date !== 'string') {
    throw new Error(`${file}: couldn't read a date from metadata`)
  }

  // Prefer the dedicated social image, then fall back to the hero image
  const image = [metadata.opengraphImage, metadata.image].find(isImportRef)

  return {
    slug,
    file,
    // Titles use "_" to position the swash character (see article page)
    title: metadata.title.replace('_', ''),
    description:
      typeof metadata.description === 'string'
        ? metadata.description
        : undefined,
    date: metadata.date,
    tags: Array.isArray(metadata.tags)
      ? metadata.tags.filter((t): t is string => typeof t === 'string')
      : undefined,
    coverImage: image ? resolveImport(image.__import, file) : undefined,
    textContent: plainText({
      type: 'root',
      children: tree.children as RootContent[],
    }).trim(),
  }
}

/** Matches the content index: drafts live in content/_drafts and are skipped */
const readPosts = async () => {
  const files = (await glob(`${ROOT}/content/posts/*.mdx`)).sort()
  return Promise.all(files.map(readPost))
}

/* -------------------------------------------------------------------------- */
/* Images                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Normalises images to a JPEG/PNG under the 1MB blob limit. Output is
 * deterministic, so the byte size doubles as a cheap "has it changed" check
 * against the blob already stored on the record.
 */
const coverImage = async (file: string): Promise<Image> => ({
  data: await sharp(file, { density: 150 })
    .resize({ width: 1200, withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer(),
  mimeType: 'image/jpeg',
})

const publicationIcon = async (file: string): Promise<Image> => ({
  data: await sharp(file, { density: 300 })
    .resize(512, 512, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .png()
    .toBuffer(),
  mimeType: 'image/png',
})

/* -------------------------------------------------------------------------- */
/* atproto                                                                    */
/* -------------------------------------------------------------------------- */

const resolvePds = async () => {
  if (process.env.ATPROTO_PDS) {
    return process.env.ATPROTO_PDS
  }

  const res = await fetch(`https://plc.directory/${STANDARD_SITE_DID}`)

  if (!res.ok) {
    throw new Error(`Couldn't resolve ${STANDARD_SITE_DID}: ${res.status}`)
  }

  const doc = (await res.json()) as {
    service?: { id: string; serviceEndpoint: string }[]
  }
  const pds = doc.service?.find((s) => s.id === '#atproto_pds')

  if (!pds) {
    throw new Error(
      `No PDS listed in the DID document for ${STANDARD_SITE_DID}`,
    )
  }

  return pds.serviceEndpoint
}

const rkeyOf = (uri: string) => uri.split('/').pop() as string

/** Key-order independent JSON, for comparing records */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : v,
  )

class Publisher {
  reader?: AtpAgent
  writer?: AtpAgent
  stats = { created: 0, updated: 0, unchanged: 0, deleted: 0 }

  /**
   * Connects to the PDS. Listing records is public, so a dry run still reads
   * the live records and reports a real diff; only publishing signs in.
   */
  async connect() {
    const password = process.env.ATPROTO_APP_PASSWORD

    if (!DRY_RUN && !password) {
      throw new Error('ATPROTO_APP_PASSWORD is not set')
    }

    const service = await resolvePds()
    const agent = new AtpAgent({ service })
    this.reader = agent

    if (DRY_RUN) {
      console.log(`Dry run against ${service}: nothing will be written`)
      return
    }

    await agent.login({ identifier: STANDARD_SITE_DID, password: password! })
    this.writer = agent
    console.log(`Signed in to ${service} as ${STANDARD_SITE_DID}`)
  }

  async list(collection: string): Promise<StoredRecord[]> {
    if (!this.reader) {
      return []
    }

    const records: StoredRecord[] = []
    let cursor: string | undefined

    do {
      const { data } = await this.reader.com.atproto.repo.listRecords({
        repo: STANDARD_SITE_DID,
        collection,
        limit: 100,
        cursor,
      })

      records.push(...(data.records as StoredRecord[]))
      cursor = data.cursor
    } while (cursor)

    return records
  }

  /**
   * Reuses the blob already on the record when the image is unchanged,
   * otherwise uploads it.
   */
  async blob(image: Image, existing: unknown): Promise<JsonBlob | unknown> {
    const current = existing as JsonBlob | undefined

    if (
      current?.mimeType === image.mimeType &&
      current.size === image.data.length
    ) {
      return current
    }

    if (image.data.length > MAX_BLOB_SIZE) {
      console.warn(`  Skipping image: ${image.data.length} bytes is over 1MB`)
      return undefined
    }

    if (!this.writer) {
      return {
        $type: 'blob',
        mimeType: image.mimeType,
        size: image.data.length,
      }
    }

    const { data } = await this.writer.com.atproto.repo.uploadBlob(image.data, {
      encoding: image.mimeType,
    })

    return data.blob
  }

  async put(
    collection: string,
    rkey: string,
    record: Record<string, unknown>,
    existing?: StoredRecord,
  ) {
    const label = `${collection}/${rkey}`

    if (existing && stable(existing.value) === stable(record)) {
      this.stats.unchanged++
      console.log(`  unchanged ${label}`)
      return
    }

    if (existing) {
      this.stats.updated++
    } else {
      this.stats.created++
    }

    console.log(`  ${existing ? 'updated' : 'created'}   ${label}`)

    if (DRY_RUN) {
      console.log(JSON.stringify(record, null, 2))
      return
    }

    await this.writer!.com.atproto.repo.putRecord({
      repo: STANDARD_SITE_DID,
      collection,
      rkey,
      record,
    })
  }

  async delete(collection: string, rkey: string) {
    this.stats.deleted++
    console.log(`  deleted   ${collection}/${rkey}`)

    if (DRY_RUN) {
      return
    }

    await this.writer!.com.atproto.repo.deleteRecord({
      repo: STANDARD_SITE_DID,
      collection,
      rkey,
    })
  }
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

const withoutUndefined = (record: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(record).filter(([, v]) => v !== undefined))

const main = async () => {
  const posts = await readPosts()

  if (posts.length === 0) {
    throw new Error('No posts found, refusing to continue')
  }

  const publisher = new Publisher()

  try {
    await publisher.connect()
  } catch (error) {
    if (!DRY_RUN) {
      throw error
    }

    // Offline dry runs still validate posts and show every record
    console.warn(
      `Couldn't reach the PDS, treating all records as new: ${error}`,
    )
  }

  // Publication
  console.log(`Publication ${publicationUri()}`)

  const [existingPublication] = (
    await publisher.list(PUBLICATION_COLLECTION)
  ).filter((r) => rkeyOf(r.uri) === PUBLICATION_RKEY)

  await publisher.put(
    PUBLICATION_COLLECTION,
    PUBLICATION_RKEY,
    withoutUndefined({
      $type: PUBLICATION_COLLECTION,
      url: STANDARD_SITE_URL,
      name: PUBLICATION.name,
      description: PUBLICATION.description,
      icon: await publisher.blob(
        await publicationIcon(PUBLICATION.icon),
        existingPublication?.value.icon,
      ),
      preferences: { showInDiscover: true },
    }),
    existingPublication,
  )

  // Documents
  console.log(`Documents (${posts.length} posts)`)

  const existingDocuments = new Map(
    (await publisher.list(DOCUMENT_COLLECTION))
      .filter((r) => r.value.site === publicationUri())
      .map((r) => [rkeyOf(r.uri), r]),
  )
  const keep = new Set<string>()

  for (const post of posts) {
    const rkey = documentRkey(post.slug, post.date)
    const existing = existingDocuments.get(rkey)

    if (keep.has(rkey)) {
      throw new Error(`Record key collision for ${post.slug} (${rkey})`)
    }

    keep.add(rkey)

    await publisher.put(
      DOCUMENT_COLLECTION,
      rkey,
      withoutUndefined({
        $type: DOCUMENT_COLLECTION,
        site: publicationUri(),
        path: documentPath(post.slug),
        title: post.title,
        description: post.description,
        publishedAt: new Date(post.date).toISOString(),
        tags: post.tags?.length ? post.tags : undefined,
        coverImage: post.coverImage
          ? await publisher.blob(
              await coverImage(post.coverImage),
              existing?.value.coverImage,
            )
          : undefined,
        textContent: post.textContent || undefined,
      }),
      existing,
    )
  }

  // Remove records for posts that were deleted, renamed or re-dated
  for (const rkey of existingDocuments.keys()) {
    if (!keep.has(rkey)) {
      await publisher.delete(DOCUMENT_COLLECTION, rkey)
    }
  }

  const { created, updated, unchanged, deleted } = publisher.stats
  console.log(
    `Done: ${created} created, ${updated} updated, ${unchanged} unchanged, ${deleted} deleted`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
