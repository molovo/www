import createMDX from '@next/mdx'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,

  // Configure `pageExtensions` to include MDX files
  pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],

  experimental: {
    optimizePackageImports: ['@atproto/api'],
    turbopackRustReactCompiler: true,
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === '1',
  },

  outputFileTracingIncludes: {
    '/api/**': ['./content/**/*'],
  },

  // Optionally, add any other Next.js config below
  images: {
    // Default list minus 3840, which no layout needs
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.webmention.io',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.bsky.app',
        port: '',
        pathname: '/img/{avatar,feed_{thumbnail,fullsize}}/**',
      },
      {
        protocol: 'https',
        hostname: 'media.giphy.com',
        port: '',
        pathname: '/**',
      },
    ],
  },

  async rewrites() {
    return [
      {
        source: '/umami.js',
        destination: 'https://cloud.umami.is/script.js',
      },
    ]
  },
}

const withMDX = createMDX({
  extension: /\.mdx?$/,
  options: {
    // Plugins are referenced by module name so loader options stay
    // serializable for Turbopack (the loader resolves them at build time).
    remarkPlugins: [
      'remark-gfm',
      ['remark-smartypants', { dashes: 'oldschool' }],
    ],
    rehypePlugins: ['rehype-autolink-headings'],
  },
})

import bundleAnalyzer from '@next/bundle-analyzer'
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
})

export default withBundleAnalyzer(withMDX(nextConfig))
