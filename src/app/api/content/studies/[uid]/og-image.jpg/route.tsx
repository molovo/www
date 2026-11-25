const getScreenshot = async (origin: string, uid: string) => {
  const puppeteer = await import('puppeteer')

  const browser = await puppeteer.launch()
  const page = await browser.newPage()
  await page.setViewport({ width: 1200, height: 630 })
  await page.goto(
    `${origin}/api/content/studies/${uid}/og-image.jpg/html`,
    {
      waitUntil: 'networkidle2',
    },
  )
  const image = await page.screenshot({ type: 'jpeg' })
  await page.close()
  await browser.close()

  return image
}

// export async function generateStaticParams() {
//   const studies = await getStudies()

//   return studies.map(({ slug }) => ({ uid: slug }))
// }

export async function GET(
  request: Request,
  { params }: { params: Promise<{ uid: string }> },
) {
  const { uid } = await params
  const screenshot = await getScreenshot(new URL(request.url).origin, uid)

  return new Response(screenshot, {
    headers: {
      'Cache-Control': 'public, max-age=15552000',
      // Cache on Netlify's CDN so puppeteer only runs once per deploy
      'Netlify-CDN-Cache-Control':
        'public, durable, max-age=86400, stale-while-revalidate=31536000',
      'Content-Type': 'image/jpeg',
    },
  })
}
