// Central, non-secret site configuration.

/** Where data-correction / right-of-reply requests are routed. */
export const CONTACT_EMAIL = "office@melanie-cpa.com"

/** Public source code repository. */
export const REPO_URL = "https://github.com/MelanieABC/FollowThePublicMoney"

/** Live production URL used for metadataBase, OpenGraph, robots, and sitemap. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_BASE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://follow-the-public-money.vercel.app")
