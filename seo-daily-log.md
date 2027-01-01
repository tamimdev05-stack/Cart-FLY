# Coveset Daily SEO Log

Expected output ledger for the **Daily Coveset SEO Growth** automation (`daily-coveset-seo`).

## Baseline (2027-01-01)
- Domain: `https://coveset.com`
- Live core pages verified `200 OK`: `/`, `/features`, `/pricing`, `/about`, `/privacy`, `/terms`, `/refund`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`
- Search engines configured: Google Search Console + Bing Webmaster Tools
- Live monetization: Paddle Checkout + `Coveset Pro` (`$5/month`, `$48/year`), `v5.64` (includes Free-tier `Sent with Coveset` outbound email footer, automatically removed on active Pro)
- Rules:
  - Always use brand casing `Coveset`.
  - Never use em dashes (`—`).
  - Never mention `Cloudinary` inside `public/`.
  - Maximum 1 original, genuinely useful SEO page per day (no spam, keyword stuffing, or thin duplicate pages).
  - Never alter Worker secrets, CSP hardening, Turnstile, HttpOnly vault cookie, or iframe sandbox.

## Planned White-Hat SEO Queue
1. ~~`/guides` hub + `/guides/minimalist-webmail` (Best Minimalist Webmail for Focus & Speed)~~ (Completed 2027-01-01)
2. `/guides/coveset-vs-gmail` (Honest comparison: minimalist workspace vs Gmail)
3. `/guides/private-cloud-email-for-freelancers` (Client-ready `@coveset.com` workflow)
4. `/guides/email-retention-and-privacy` (60-day rolling retention, 15-day Trash, 30-day Drafts, zero tracking pixels)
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
