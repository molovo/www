import { publicationUri } from '@/utils/standard-site'

// Verifies that the site.standard.publication record belongs to this domain.
// See https://standard.site
export const GET = () =>
  new Response(publicationUri(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  })
