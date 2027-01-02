# Coveset Daily SEO Log

Expected output ledger for the **Daily Coveset SEO Growth** automation (`daily-coveset-seo`).

## Baseline (2027-01-01)
- Domain: `https://coveset.com`
- Live core pages verified `200 OK`: `/`, `/features`, `/pricing`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`
- Search engines configured: Google Search Console + Bing Webmaster Tools
- Live monetization: Paddle Checkout + `Coveset Pro` (`$5/month`, `$48/year`), `v5.64` (includes Free-tier `Sent with Coveset` outbound email footer, automatically removed on active Pro)
- Rules:
  - Always use brand casing `Coveset`.
  - Never use em dashes (U+2014).
  - Never mention `Cloudinary` inside `public/`.
  - Maximum 1 original, genuinely useful SEO page per day (no spam, keyword stuffing, or thin duplicate pages).
  - Never alter Worker secrets, CSP hardening, Turnstile, HttpOnly vault cookie, or iframe sandbox.

## Planned White-Hat SEO Queue
1. ~~`/guides` hub + `/guides/minimalist-webmail` (Best Minimalist Webmail for Focus & Speed)~~ (Completed 2027-01-01)
2. ~~`/guides/coveset-vs-gmail` (Honest comparison: minimalist workspace vs Gmail)~~ (Completed 2027-01-01)
3. ~~`/guides/private-cloud-email-for-freelancers` (Client-ready `@coveset.com` workflow)~~ (Completed 2027-01-01)
4. ~~`/guides/email-retention-and-privacy` (60-day rolling retention, 15-day Trash, 30-day Drafts, zero tracking pixels)~~ (Completed 2027-01-02)
5. `/guides/free-email-alternatives` (Clean comparison of free browser email options)
6. Internal linking, FAQ schema, Core Web Vitals, meta CTR refresh & ready-to-share Reddit/Product Hunt/Show HN drafts (manual posting only)

## Daily Runs

### Day 1: 2027-01-01 (Manual early run before 7:00 PM Asia/Dhaka schedule)
- **Live health check (before & after):** All core pages (`/`, `/features`, `/pricing`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) returned `200 OK`, `emDash=0`, `cloudinary=0`.
- **Technical SEO defects fixed:**
  - Updated `public/llms.txt` and `public/llms-full.txt` to include `/pricing` (`Coveset Pro` `$5/mo`, `$48/yr`), `/refund`, `/guides`, `/guides/minimalist-webmail`, and all current features (rich text compose, hidden Cc/Bcc, Trash 15d, Drafts 30d, 5 MB/15 MB attachments, sandbox headers, Free footer vs Pro removal).
  - Updated `public/sitemap.xml` homepage `<lastmod>` to `2027-01-01` and added `/guides` and `/guides/minimalist-webmail`.
  - Added `X-Robots-Tag: index, follow` rules in `public/_headers` for `/pricing`, `/refund`, `/guides`, and `/guides/*`.
- **New pages published:**
  - `https://coveset.com/guides` (`public/guides.html`, `CollectionPage` JSON-LD)
  - `https://coveset.com/guides/minimalist-webmail` (`public/guides/minimalist-webmail.html`, `Article` + `BreadcrumbList` + `FAQPage` JSON-LD)
- **Internal linking updated:** Added `Guides` footer link in `public/index.html`, `public/features.html`, `public/pricing.html`, `public/about.html`, and clean Express routes in `server.js`.
- **Worker deployed:** `cart-fly` Version `8abcec51-3e7f-43fa-a8e9-276e1b837262` (all secrets preserved).
- **Next run target (7:00 PM Asia/Dhaka):** Create `/guides/coveset-vs-gmail` (honest comparison page), add it to `/guides` hub, `sitemap.xml`, `llms.txt`, `llms-full.txt`, and run full live link audit.

#### Optional Manual Founder Outreach Draft (Reddit `r/SideProject` / Indie Hackers)
> **Title:** I built a minimalist, ad-free cloud email workspace on Cloudflare Workers (Coveset)
>
> Checking a verification code or replying to a client shouldn't feel like loading a bloated dashboard full of ads and tracking pixels. So I built **Coveset** (`https://coveset.com`), a calm, monochrome webmail workspace running on Cloudflare Workers, D1, and R2.
>
> What's in it right now:
> - Free `@coveset.com` mailbox with SPF, DKIM, and strict DMARC (`p=reject`)
> - Sandboxed HTML email viewer with external tracking images blocked by default
> - Rich text compose with hidden Cc/Bcc toggles, private attachments, 15-day Trash recovery, and 30-day Drafts
> - Rolling 60-day cleanup on Free (or 1-year history + 15 MB files + footer removal on Pro, $5/mo via Paddle)
>
> Happy to hear honest feedback, especially on usability or features you'd expect from a calm daily email client. Also wrote a quick breakdown on what I look for in minimalist webmail: `https://coveset.com/guides/minimalist-webmail`

### Day 2: 2027-01-01 (Manual early run at 5:48 PM Asia/Dhaka, ahead of 7:00 PM schedule)
- **Live health check (before & after):** All 14 URLs (`/`, `/features`, `/pricing`, `/guides`, `/guides/minimalist-webmail`, `/guides/coveset-vs-gmail`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) returned `200 OK`.
- **Technical SEO defects fixed:**
  - Added missing `twitter:card`, `twitter:title`, `twitter:description`, and `twitter:image` meta tags on `public/about.html`, `public/pricing.html`, `public/privacy.html`, `public/refund.html`, and `public/terms.html`.
  - Refreshed stale `og:description` in `public/pricing.html` (`"upcoming Coveset Pro"` updated to live `$5/month or $48/year`).
  - Synced `boot.js?v=5.58` in `public/privacy.html` and `public/terms.html`.
- **New page published:**
  - `https://coveset.com/guides/coveset-vs-gmail` (`public/guides/coveset-vs-gmail.html`, `Article` + `BreadcrumbList` + `FAQPage` JSON-LD, balanced comparison table with Light/Dark responsive CSS in `public/info.css?v=5.69`).
- **Internal linking & discovery updated:**
  - Added `/guides/coveset-vs-gmail` card and JSON-LD `hasPart` entry to `public/guides.html`.
  - Added internal cross-link inside `public/guides/minimalist-webmail.html`.
  - Updated `public/sitemap.xml`, `public/llms.txt`, `public/llms-full.txt`, and `server.js` clean route list.
- **Validation:** 10/10 HTML files passed audit (`0` technical defects, `0` em dashes, `0` Cloudinary mentions, valid JSON-LD, `server.js` syntax OK).
- **Worker deployed:** `cart-fly` Version `a233d21f-3f64-4932-9ea3-6edd97c2c344` (all secrets preserved).
- **Next run target (Day 3):** Create `/guides/private-cloud-email-for-freelancers` (client-ready `@coveset.com` workflow), link from `/guides` hub, update `sitemap.xml`, `llms.txt`, `llms-full.txt`, and audit all links/meta tags.

#### Optional Manual Distribution Draft (Show HN / AlternativeTo listing note)
> **Title:** Show HN: Coveset, a minimalist ad-free webmail workspace on Cloudflare Workers
>
> Most webmail clients feel heavy for simple daily email, so I built **Coveset** (`https://coveset.com`) as a fast, monochrome browser workspace running on Cloudflare Workers, D1, and R2.
>
> Highlights:
> - Free `@coveset.com` mailbox with SPF, DKIM, and DMARC (`p=reject`)
> - Sandboxed HTML viewer with remote tracking images blocked by default
> - Rich text compose, hidden Cc/Bcc toggles, private attachments (5 MB Free / 15 MB Pro), 15-day Trash recovery, and 30-day Drafts
> - Honest comparison against Gmail (when Gmail still wins and when a calm secondary inbox helps): `https://coveset.com/guides/coveset-vs-gmail`
>
> Feedback on UX, deliverability, or anything confusing is welcome.

### Day 3: 2027-01-01 (7:00 PM Asia/Dhaka scheduled run)
- **Live health check (before & after):** All 15 URLs (`/`, `/features`, `/pricing`, `/guides`, `/guides/minimalist-webmail`, `/guides/coveset-vs-gmail`, `/guides/private-cloud-email-for-freelancers`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) returned `200 OK` after deployment (`0` technical defects, `0` em dashes, `0` Cloudinary mentions, valid JSON-LD, `server.js` syntax OK).
- **New page published:**
  - `https://coveset.com/guides/private-cloud-email-for-freelancers` (`public/guides/private-cloud-email-for-freelancers.html`, `Article` + `BreadcrumbList` + `FAQPage` JSON-LD, matching `info.css?v=5.69` and `boot.js?v=5.58`).
- **Internal linking & discovery updated:**
  - Added `/guides/private-cloud-email-for-freelancers` card and JSON-LD `hasPart` entry in `public/guides.html`.
  - Added contextual cross-link inside `public/guides/coveset-vs-gmail.html`.
  - Updated `public/sitemap.xml`, `public/llms.txt`, `public/llms-full.txt`, and clean `/guides/:slug` route list in `server.js`.
- **Git commit:** `1d6eea0` (`seo: publish /guides/private-cloud-email-for-freelancers (Day 3)`)
- **Worker deployed:** `cart-fly` Version `9965b8cb-2579-4d72-a7a7-81c7ed12cddd` (all secrets preserved).
- **Next run target (Day 4):** Create `/guides/email-retention-and-privacy` (covering 60-day rolling retention, 15-day Trash recovery, 30-day Drafts, 1-year Pro retention, sandboxed HTML viewer, and zero tracking pixels), add it to `/guides` hub, `sitemap.xml`, `llms.txt`, `llms-full.txt`, and `server.js`, and check/unify `info.css` cache-busting query versions across guide pages.

#### Optional Manual Founder Outreach Draft (Indie Hackers / `r/freelance` workflow share)
> **Title:** How I keep client emails separate from inbox clutter with a minimalist workspace
>
> As a solo builder, I kept missing client replies buried under newsletters, SaaS alerts, and promotional tabs in my main inbox. So I set up a dedicated `@coveset.com` mailbox for active client conversations on **Coveset** (`https://coveset.com`).
>
> Why this workflow feels calmer:
> - Zero inbox ads or promotional tabs
> - Outbound authentication with SPF, DKIM, and strict DMARC (`p=reject`)
> - Remote tracking images blocked by default inside a sandboxed HTML viewer
> - Auto-saved Drafts (30 days), Trash recovery (15 days), and multi-account switching in one browser
> - Free tier for getting started, or Pro ($5/mo via Paddle) to remove the `Sent with Coveset` footer and keep 1-year message history
>
> I wrote up the full 5-step setup and honest trade-offs (like when a custom `@yourdomain.com` workspace still makes more sense) here: `https://coveset.com/guides/private-cloud-email-for-freelancers`

### Day 4: 2027-01-02 (Manual run at 9:22 PM Asia/Dhaka after server restart missed 7:00 PM cron)
- **Live health check (after deploy):** All 16 URLs (`/`, `/features`, `/pricing`, `/guides`, `/guides/minimalist-webmail`, `/guides/coveset-vs-gmail`, `/guides/private-cloud-email-for-freelancers`, `/guides/email-retention-and-privacy`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) verified `200 OK` (`12` HTML files, `17` valid JSON-LD blocks, `0` em dashes, `0` Cloudinary mentions, `0` custom domain claims, `server.js` syntax OK, `worker.js` and `worker/index.js` SHA-256 identical).
- **New page published:**
  - `https://coveset.com/guides/email-retention-and-privacy` (`public/guides/email-retention-and-privacy.html`, `Article` + `BreadcrumbList` + `FAQPage` JSON-LD, responsive `compare-table` covering Free vs Pro/Business retention windows, remote pixel blocking, sandboxed HTML viewer, hardened attachment headers, Hide-My-Email aliases, DMARC `p=reject`, and honest trade-offs for multi-year compliance archives).
- **Technical SEO & internal linking updates:**
  - Unified `info.css?v=5.81` and `boot.js?v=5.58` across all 10 standalone info and guide HTML pages (`about`, `features`, `guides`, `pricing`, `privacy`, `refund`, `terms`, `minimalist-webmail`, `coveset-vs-gmail`, `private-cloud-email-for-freelancers`, plus new guide).
  - Updated `public/guides/coveset-vs-gmail.html` retention and attachment line to match live Pro/Business specs (`1 year Pro and Business`, `25 MB Business`).
  - Added `/guides/email-retention-and-privacy` card and JSON-LD `hasPart` entry in `public/guides.html`, plus contextual cross-links inside `public/guides/private-cloud-email-for-freelancers.html` and `public/guides/coveset-vs-gmail.html`.
  - Updated `public/sitemap.xml` (now 12 URLs, `lastmod: 2027-01-02`), `public/llms.txt`, `public/llms-full.txt`, and `server.js` clean `/guides/:slug` routes.
- **Worker deployed:** `cart-fly` Version `1e7cad74-2646-4e6c-ac7c-d0d6f83da4d7` (all secrets preserved).
- **Next run target (Day 5):** Create `/guides/free-email-alternatives` (honest comparison of free browser email options), link from `/guides` hub and existing guides, update `sitemap.xml`, `llms.txt`, `llms-full.txt`, `server.js`, and audit all links and JSON-LD.

#### Optional Manual Founder Outreach Draft (`r/privacy` / AlternativeTo / Indie Hackers)
> **Title:** Why I built rolling 60-day retention and default pixel blocking into my free webmail app
>
> Most free webmail services keep years of marketing receipts and auto-load 1x1 tracking pixels by default. When I built **Coveset** (`https://coveset.com`), I wanted a calm `@coveset.com` browser inbox that stays lightweight and private without manual babysitting.
>
> Defaults on Free ($0/mo):
> - Rolling 60-day inbox and sent cleanup (15-day Trash recovery, 30-day Drafts)
> - External tracking images blocked by default inside a sandboxed HTML iframe
> - Hardened attachment downloads (`nosniff` + CSP sandbox headers)
> - SPF, DKIM, and strict DMARC (`p=reject`)
> - Optional Pro ($5/mo) and Business / Ultimate ($15/mo) add Hide-My-Email aliases (10/50), custom signatures, Scheduled Send (50/100), 15/25 MB attachments, and 1-year retention.
>
> Full breakdown (including when you should keep a long-term archival inbox instead): `https://coveset.com/guides/email-retention-and-privacy`
