// Cloudflare Worker for Mailflux
// Handles:
// 1. High-Fidelity Inbound Email Parsing via PostalMime
// 2. Multi-Domain Support (mailflux.online & freelancingaid.online)
// 3. High-Performance Instant Synchronization via KV Key Metadata & Listing
// 4. Auto-expiring storage via Cloudflare Workers KV (Zero DB maintenance)

import PostalMime from 'postal-mime';

const ALLOWED_DOMAINS = ['coveset.com', 'mailflux.online', 'freelancingaid.online']; // Legacy login & inbound mail supported
const SIGNUP_DOMAINS = ['coveset.com']; // New signups strictly on coveset.com only
const RESERVED_USERNAMES = new Set([
  'tamim', 'mahmudul', 'hasan', 'admin', 'administrator', 'root', 'info', 'support',
  'contact', 'help', 'hello', 'hi', 'hey', 'security', 'noreply', 'no-reply', 'no_reply',
  'postmaster', 'hostmaster', 'webmaster', 'abuse', 'billing', 'payments', 'payment',
  'sales', 'team', 'staff', 'owner', 'founder', 'ceo', 'cto', 'cfo', 'hr', 'press',
  'media', 'legal', 'privacy', 'terms', 'compliance', 'system', 'sysadmin', 'mail',
  'email', 'coveset', 'mailflux', 'official', 'verify', 'verification', 'auth', 'account',
  'accounts', 'service', 'services', 'api', 'dev', 'null', 'test', 'demo', 'mod',
  'moderator', 'jobs', 'careers', 'partners', 'feedback', 'alerts', 'notifications',
  'updates', 'news', 'newsletter', 'office', 'finance', 'orders', 'order', 'reply',
  'marketing', 'pr', 'trust', 'safety', 'noc', 'ops', 'cloud', 'workspace'
]);

const BLOCKED_EXACT_TOKENS = new Set([
  'sex', 'xxx', 'xxxx', 'nsfw', 'porn', 'porno', 'hentai', 'milf', 'anal', 'oral',
  'nude', 'nudes', 'boob', 'boobs', 'tits', 'tit', 'ass', 'asses', 'asshole', 'cum',
  'cums', 'cock', 'dick', 'dik', 'pussy', 'cunt', 'slut', 'whore', 'bitch', 'fuck',
  'fuk', 'fck', 'shit', 'rape', 'rapist', 'incest', 'loli', 'shota', 'pedo', 'pedophile',
  'csam', 'dildo', 'bdsm', 'fetish', 'erotic', 'escort', 'camgirl', 'onlyfans', 'blowjob',
  'handjob', 'gangbang', 'sextoy', 'gore', 'nazi', 'hitler', 'isis', 'terrorist',
  'chut', 'lund', 'lauda', 'gand', 'gandu', 'magi', 'khanki', 'bessa', 'randi', 'harami',
  'chod', 'choda', 'chudi', 'chudai', 'bokachoda', 'madarchod', 'bhenchod', 'bhosdike',
  'bc', 'mc', '18plus', 'adult', 'xvideos', 'xnxx', 'xhamster', 'pornhub', 'redtube'
]);

const BLOCKED_SUBSTRINGS = [
  'xxx', 'porn', 'pornhub', 'xvideos', 'xnxx', 'xhamster', 'redtube', 'onlyfans',
  'hentai', 'blowjob', 'handjob', 'gangbang', 'motherfuck', 'fuck', 'pussy', 'camgirl',
  'incest', 'pedophil', 'csam', 'rape', 'rapist', 'dildo', 'sextoy', 'escort',
  'erotic', 'sexy', 'hotsex', 'sexchat', 'sexvideo', 'sexmail', 'sexwork', 'sexshop',
  'nudes', 'boobs', 'asshole', 'whore', 'bitch', 'cunt', 'slut',
  'madarchod', 'bokachoda', 'bhenchod', 'bhosdike', 'khanki', 'choda', 'chudai',
  'chudi', 'lauda', 'gandu', 'bessa', 'randi'
];

const SAFE_SEX_EXCEPTIONS = ['essex', 'sussex', 'middlesex', 'unisex', 'wessex', 'sextant', 'sextet'];

function normalizeLeetspeak(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b');
}

function isBlockedUsername(rawUsername) {
  const lower = String(rawUsername || '').toLowerCase().trim();
  if (!lower) return false;

  // Token check (splits on dot, underscore, hyphen)
  const rawTokens = lower.split(/[._-]+/).filter(Boolean);
  for (const tok of rawTokens) {
    const normTok = normalizeLeetspeak(tok);
    const rawAlphaTok = tok.replace(/[0-9]+/g, '');
    const alphaTok = normTok.replace(/[0-9]+/g, '');
    if (
      BLOCKED_EXACT_TOKENS.has(tok) ||
      BLOCKED_EXACT_TOKENS.has(normTok) ||
      (rawAlphaTok.length >= 2 && BLOCKED_EXACT_TOKENS.has(rawAlphaTok)) ||
      (alphaTok.length >= 2 && BLOCKED_EXACT_TOKENS.has(alphaTok))
    ) {
      return true;
    }
    if (/(.)\1{2,}/.test(normTok) && normTok.includes('xxx')) {
      return true;
    }
  }

  // Collapsed check (catches p.o.r.n, x-x-x, p0rn123, s_3_x, tamimxxx)
  const collapsed = normalizeLeetspeak(lower.replace(/[._-]+/g, ''));
  const collapsedAlpha = collapsed.replace(/[0-9]+/g, '');

  for (const sub of BLOCKED_SUBSTRINGS) {
    if (collapsed.includes(sub) || collapsedAlpha.includes(sub)) {
      return true;
    }
  }

  // Check "sex" substring after excluding harmless real words (essex, sussex, unisex, etc.)
  let sexCheck = collapsedAlpha;
  for (const safe of SAFE_SEX_EXCEPTIONS) {
    sexCheck = sexCheck.split(safe).join('');
  }
  if (sexCheck.includes('sex')) {
    return true;
  }

  // Also block repeated explicit "xxx" surrounded by anything (e.g. a_x_x_x_b already caught above)
  if (/x{3,}/.test(collapsedAlpha)) {
    return true;
  }

  return false;
}

// Helper: D1 + KV Hybrid Smart Storage (100,000 writes/day, 5,000,000 reads/day, 100% strongly consistent)
function createSmartEnv(rawEnv) {
  if (!rawEnv || rawEnv._isSmart) return rawEnv;
  const rawKV = rawEnv.MAIL_KV;
  const db = rawEnv.MAIL_DB;
  if (!db) return rawEnv;

  const smartKV = {
    async get(key) {
      if (!key) return null;
      try {
        const row = await db.prepare('SELECT v FROM kv_store WHERE k = ?').bind(key).first();
        if (row && typeof row.v === 'string') {
          return row.v;
        }
      } catch (e) {}

      if (rawKV) {
        try {
          const val = await rawKV.get(key);
          if (val !== null && val !== undefined) {
            await db.prepare('INSERT OR IGNORE INTO kv_store (k, v, updated_at) VALUES (?, ?, ?)')
              .bind(key, val, Date.now())
              .run()
              .catch(() => {});
            return val;
          }
        } catch (e) {}
      }
      return null;
    },

    async put(key, value, options) {
      if (!key) return;
      const valStr = typeof value === 'string' ? value : JSON.stringify(value);
      try {
        await db.prepare('INSERT OR REPLACE INTO kv_store (k, v, updated_at) VALUES (?, ?, ?)')
          .bind(key, valStr, Date.now())
          .run();
      } catch (e) {}

      // Only mirror small account/config/gdrive keys to KV if quota permits (never throw on KV daily limit)
      if (rawKV && (key.startsWith('acc:') || key.startsWith('gdrive:') || key.startsWith('config:') || key.startsWith('otp:'))) {
        await rawKV.put(key, valStr, options).catch(() => {});
      }
    },

    async delete(key) {
      if (!key) return;
      try {
        await db.prepare('DELETE FROM kv_store WHERE k = ?').bind(key).run();
      } catch (e) {}
      if (rawKV) {
        await rawKV.delete(key).catch(() => {});
      }
    },

    async list(opts = {}) {
      const prefix = opts.prefix || '';
      const limit = opts.limit || 500;
      const keyMap = new Map();
      try {
        const res = await db.prepare('SELECT k FROM kv_store WHERE k LIKE ? LIMIT ?')
          .bind(`${prefix}%`, limit)
          .all();
        if (res && Array.isArray(res.results)) {
          for (const r of res.results) {
            if (r && r.k) keyMap.set(r.k, { name: r.k });
          }
        }
      } catch (e) {}

      // Only fall back to rawKV.list if D1 returned 0 keys for this prefix
      if (keyMap.size === 0 && rawKV) {
        try {
          const kvRes = await rawKV.list(opts);
          if (kvRes && Array.isArray(kvRes.keys)) {
            for (const k of kvRes.keys) {
              if (k && k.name) keyMap.set(k.name, k);
            }
          }
        } catch (e) {}
      }
      return { keys: Array.from(keyMap.values()) };
    }
  };

  return {
    ...rawEnv,
    _isSmart: true,
    RAW_KV: rawKV,
    MAIL_KV: smartKV
  };
}

async function getGoogleOAuthCredentials(env) {
  if (env && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
  }
  if (env && env.MAIL_KV) {
    try {
      const raw = await env.MAIL_KV.get('config:google_oauth');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.clientId && parsed.clientSecret) {
          return parsed;
        }
      }
    } catch (e) {}
  }
  return { clientId: '', clientSecret: '' };
}

// Helper: Exchange Google OAuth2 Authorization Code for Access + Refresh Token
async function exchangeGoogleAuthCode(code, env) {
  const { clientId, clientSecret } = await getGoogleOAuthCredentials(env);
  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: 'postmessage',
    grant_type: 'authorization_code'
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Failed to exchange Google authorization code');
  }
  return data;
}

// Helper: Refresh Google OAuth2 Access Token using Refresh Token
async function refreshGoogleAccessToken(refreshToken, env) {
  if (!refreshToken) return null;
  const { clientId, clientSecret } = await getGoogleOAuthCredentials(env);
  const params = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token'
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return (data && data.access_token) ? data : null;
}

// Helper: Fetch Google User Email from Access Token
async function fetchGoogleUserProfile(accessToken) {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;
}

// Disabled: Never expose user mailbox Drive DB files publicly with anyone/writer permissions
async function ensurePublicDrivePermission() {
  return false;
}

// Helper: Authoritative Zero-Loss Inbox Reader (D1 SQL + KV Index Merge)
async function getAuthoritativeInbox(env, address) {
  if (!address) return [];
  const cleanAddress = address.trim().toLowerCase();
  const inboxKey = `inbox:${cleanAddress}`;
  const deletedKey = `deleted:${cleanAddress}`;

  let inboxList = [];
  let deletedIds = new Set();

  try {
    const [rawInbox, rawDeleted] = await Promise.all([
      env.MAIL_KV.get(inboxKey),
      env.MAIL_KV.get(deletedKey)
    ]);

    if (rawDeleted) {
      try {
        const arr = JSON.parse(rawDeleted);
        if (Array.isArray(arr)) arr.forEach(id => deletedIds.add(id));
      } catch (e) {}
    }

    if (rawInbox) {
      try {
        const parsed = JSON.parse(rawInbox);
        if (Array.isArray(parsed)) {
          inboxList = parsed.filter(m => m && m.id && !deletedIds.has(m.id));
        }
      } catch (e) {}
    }

    const byId = new Map();
    for (const m of inboxList) {
      byId.set(m.id, m);
    }

    let mergedNew = false;

    // Query strongly-consistent D1 messages table
    if (env.MAIL_DB) {
      try {
        const d1Res = await env.MAIL_DB.prepare(
          'SELECT id, from_json, to_json, subject, intro, seen, created_at, timestamp FROM messages WHERE recipient = ? AND folder = ? ORDER BY timestamp DESC LIMIT 1000'
        ).bind(cleanAddress, 'inbox').all();

        const rows = (d1Res && Array.isArray(d1Res.results)) ? d1Res.results : [];
        for (const r of rows) {
          if (!r || !r.id || deletedIds.has(r.id)) continue;
          const meta = {
            id: r.id,
            from: JSON.parse(r.from_json || '{}'),
            to: JSON.parse(r.to_json || '[]'),
            subject: r.subject || '(No Subject)',
            intro: r.intro || '',
            seen: !!r.seen,
            createdAt: r.created_at,
            timestamp: r.timestamp
          };
          if (!byId.has(meta.id)) {
            byId.set(meta.id, meta);
            mergedNew = true;
          } else if (meta.seen && !byId.get(meta.id).seen) {
            byId.get(meta.id).seen = true;
          }
        }
      } catch (e) {}
    }

    const mergedList = Array.from(byId.values())
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 1000);

    if (mergedNew) {
      await env.MAIL_KV.put(inboxKey, JSON.stringify(mergedList)).catch(() => {});
    }

    return mergedList;
  } catch (e) {
    return inboxList;
  }
}

const TRASH_RETENTION_MS = 15 * 24 * 60 * 60 * 1000; // 15 days
const DRAFT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SENT_ATTACHMENT_RETENTION_MS = 15 * 24 * 60 * 60 * 1000; // 15 days for Sent attachments only
const MAX_EMAIL_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB total per outbound email (Free plan)
const PRO_EMAIL_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB total per outbound email (Coveset Pro)
const MAX_INBOUND_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB safety ceiling per inbound email
const MAX_EMAIL_ATTACHMENTS_COUNT = 10;

// Paddle Billing (Live) public catalog IDs
const PADDLE_PRO_PRODUCT_ID = 'pro_01mb6q6r3171zzgq80syxryywf';
const PADDLE_PRO_MONTHLY_PRICE_ID = 'pri_01mb6q7dsr751bxg4ekzprrb7a';
const PADDLE_PRO_ANNUAL_PRICE_ID = 'pri_01mb6q7rh7r3yn9xn6n14kfm5m';
const PADDLE_PRO_PRICE_IDS = new Set([PADDLE_PRO_MONTHLY_PRICE_ID, PADDLE_PRO_ANNUAL_PRICE_ID]);
// Add Paddle Business ($15/mo, $144/yr) price IDs here once created in Paddle Dashboard
const PADDLE_BUSINESS_PRICE_IDS = new Set([]);
const BUSINESS_EMAIL_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB on Business plan
const PADDLE_ACTIVE_STATUSES = new Set(['active', 'trialing']);
const PRO_RETENTION_MS = 365 * 24 * 60 * 60 * 1000; // 1 year retention for active Pro/Business mailboxes

function isPaidPlan(plan) {
  return plan === 'pro' || plan === 'business';
}

async function ensureSubscriptionsTable(env) {
  if (!env.MAIL_DB) return false;
  try {
    await env.MAIL_DB.prepare(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        user_email TEXT PRIMARY KEY,
        paddle_customer_id TEXT,
        paddle_subscription_id TEXT,
        price_id TEXT,
        plan TEXT NOT NULL DEFAULT 'free',
        status TEXT NOT NULL DEFAULT 'inactive',
        current_period_end TEXT,
        updated_at INTEGER NOT NULL
      )
    `).run();
    return true;
  } catch (e) {
    return false;
  }
}

async function ensureProToolsTables(env) {
  if (!env.MAIL_DB) return false;
  try {
    await env.MAIL_DB.prepare(`
      CREATE TABLE IF NOT EXISTS email_aliases (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        alias_address TEXT NOT NULL UNIQUE,
        label TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        received_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `).run();
    await env.MAIL_DB.prepare(`
      CREATE TABLE IF NOT EXISTS scheduled_emails (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        to_addr TEXT NOT NULL,
        cc_addr TEXT,
        bcc_addr TEXT,
        subject TEXT NOT NULL,
        text_body TEXT,
        html_body TEXT,
        attachments_json TEXT,
        send_at INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        error TEXT,
        created_at TEXT NOT NULL,
        sent_at TEXT
      )
    `).run();
    await env.MAIL_DB.prepare(`
      CREATE TABLE IF NOT EXISTS custom_domains (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        domain TEXT NOT NULL UNIQUE,
        verify_token TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        dns_txt_ok INTEGER NOT NULL DEFAULT 0,
        dns_mx_ok INTEGER NOT NULL DEFAULT 0,
        dns_spf_ok INTEGER NOT NULL DEFAULT 0,
        last_checked_at INTEGER,
        verified_at TEXT,
        created_at TEXT NOT NULL
      )
    `).run();
    return true;
  } catch (e) {
    return false;
  }
}

function buildBillingSummary(row) {
  const status = row && row.status ? String(row.status).toLowerCase() : 'inactive';
  const rawPlan = row && row.plan ? String(row.plan).toLowerCase() : 'free';
  const activePaid = Boolean(PADDLE_ACTIVE_STATUSES.has(status) && (rawPlan === 'pro' || rawPlan === 'business'));
  const plan = activePaid ? rawPlan : 'free';
  const limits = plan === 'business'
    ? { maxAttachmentBytes: BUSINESS_EMAIL_ATTACHMENT_BYTES, retentionDays: 365, maxSavedAccounts: null, maxAliases: 50, maxScheduled: 100, customSignature: true, maxCustomDomains: 3 }
    : (plan === 'pro'
      ? { maxAttachmentBytes: PRO_EMAIL_ATTACHMENT_BYTES, retentionDays: 365, maxSavedAccounts: null, maxAliases: 10, maxScheduled: 50, customSignature: true, maxCustomDomains: 0 }
      : { maxAttachmentBytes: MAX_EMAIL_ATTACHMENT_BYTES, retentionDays: 60, maxSavedAccounts: 3, maxAliases: 0, maxScheduled: 5, customSignature: false, maxCustomDomains: 0 });
  return {
    plan,
    status: activePaid ? status : (row ? status : 'free'),
    priceId: row ? (row.price_id || null) : null,
    subscriptionId: row ? (row.paddle_subscription_id || null) : null,
    currentPeriodEnd: row ? (row.current_period_end || null) : null,
    limits
  };
}

async function getAccountBilling(env, address) {
  if (!env.MAIL_DB || !address) return buildBillingSummary(null);
  try {
    await ensureSubscriptionsTable(env);
    const row = await env.MAIL_DB.prepare(
      'SELECT * FROM subscriptions WHERE user_email = ? LIMIT 1'
    ).bind(String(address).trim().toLowerCase()).first();
    return buildBillingSummary(row);
  } catch (e) {
    return buildBillingSummary(null);
  }
}

async function getActiveProEmailSet(env) {
  const proSet = new Set();
  if (!env.MAIL_DB) return proSet;
  try {
    await ensureSubscriptionsTable(env);
    const res = await env.MAIL_DB.prepare(
      "SELECT user_email FROM subscriptions WHERE plan IN ('pro', 'business') AND status IN ('active', 'trialing')"
    ).all();
    for (const r of (res?.results || [])) {
      if (r && r.user_email) proSet.add(String(r.user_email).trim().toLowerCase());
    }
  } catch (e) {}
  return proSet;
}

function escapeBasicHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function randomShortToken(len = 4) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
  return out;
}

function isValidCustomDomain(raw) {
  const d = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
  if (!d || d.length > 253) return '';
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d)) return '';
  if (ALLOWED_DOMAINS.includes(d) || d.endsWith('.coveset.com') || d.endsWith('.mailflux.online') || d.endsWith('.freelancingaid.online')) return '';
  return d;
}

async function queryDohRecords(name, type) {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, {
      headers: { Accept: 'application/dns-json' }
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data.Answer) ? data.Answer : [];
  } catch (e) {
    return [];
  }
}

async function verifyCustomDomainDns(domain, verifyToken) {
  const [txtVerify, mxAns, txtRoot] = await Promise.all([
    queryDohRecords(`_coveset-verify.${domain}`, 'TXT'),
    queryDohRecords(domain, 'MX'),
    queryDohRecords(domain, 'TXT')
  ]);
  const expected = `coveset-verify=${verifyToken}`;
  const dnsTxtOk = txtVerify.some(r => String(r.data || '').replace(/"/g, '').includes(expected));
  const dnsMxOk = mxAns.some(r => /mx\.cloudflare\.net|coveset\.com/i.test(String(r.data || '')));
  const dnsSpfOk = txtRoot.some(r => {
    const val = String(r.data || '').replace(/"/g, '').toLowerCase();
    return val.includes('v=spf1') && (val.includes('mx.cloudflare.net') || val.includes('brevo') || val.includes('coveset.com'));
  });
  return { dnsTxtOk, dnsMxOk, dnsSpfOk };
}

async function deleteScheduledAttachmentsR2(env, schedId) {
  if (!env.MAIL_R2 || !schedId) return;
  try {
    const list = await env.MAIL_R2.list({ prefix: `scheduled_atts/${schedId}/` });
    for (const obj of (list?.objects || [])) {
      await env.MAIL_R2.delete(obj.key).catch(() => {});
    }
  } catch (e) {}
}

async function resolveAuthorizedFromAddress(env, accountAddr, requestedFrom) {
  const cleanReq = String(requestedFrom || '').trim().toLowerCase();
  if (!cleanReq || cleanReq === accountAddr) return { ok: true, address: accountAddr };
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/i.test(cleanReq)) {
    return { ok: false, error: 'Invalid From email address.' };
  }
  const dom = cleanReq.split('@')[1];
  const billing = await getAccountBilling(env, accountAddr);
  if (billing.plan !== 'business' || !env.MAIL_DB) {
    return { ok: false, error: 'Sending from a custom domain requires Coveset Business.' };
  }
  await ensureProToolsTables(env);
  const row = await env.MAIL_DB.prepare(
    "SELECT id FROM custom_domains WHERE user_email = ? AND domain = ? AND status IN ('verified', 'active') LIMIT 1"
  ).bind(accountAddr, dom).first();
  if (!row) {
    return { ok: false, error: `Domain "${dom}" is not verified on your account.` };
  }
  return { ok: true, address: cleanReq };
}

async function deliverOutboundEmail(env, senderAddress, params, ctx) {
  const { parsedTo, parsedCc, parsedBcc, subject, text, html, outgoingAttachments, fromAddress = '', clientIp = 'cron', clientCountry = 'unknown' } = params;
  const senderBilling = await getAccountBilling(env, senderAddress);
  const paidSender = isPaidPlan(senderBilling.plan);

  const effectiveFrom = (fromAddress && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/i.test(fromAddress))
    ? String(fromAddress).trim().toLowerCase()
    : senderAddress;

  const cleanSubject = (typeof subject === 'string' && subject.trim()) ? subject.trim().slice(0, 200) : '(No Subject)';
  const cleanText = typeof text === 'string' ? text.slice(0, 50000) : '';
  const cleanHtml = typeof html === 'string' ? sanitizeOutboundHtml(html.slice(0, 200000)) : '';

  const senderHandle = effectiveFrom.split('@')[0] || 'User';
  const senderDisplayName = `${senderHandle} (${effectiveFrom})`;

  let bodyHtml = cleanHtml
    ? `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.6;color:#171717;">${cleanHtml}</div>`
    : (cleanText ? `<div style="font-family:sans-serif;white-space:pre-wrap;line-height:1.6;">${cleanText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>` : '<p></p>');
  let bodyText = cleanText || cleanSubject;

  // Custom Email Signature (Pro & Business only)
  if (paidSender) {
    try {
      const rawAcc = await env.MAIL_KV.get(`acc:${senderAddress}`);
      const acc = rawAcc ? JSON.parse(rawAcc) : null;
      const sig = acc && acc.signature;
      if (sig && sig.enabled) {
        const sigHtml = sig.html ? sanitizeOutboundHtml(String(sig.html).slice(0, 4000)) : '';
        const sigText = sig.text ? String(sig.text).slice(0, 1000).trim() : '';
        if (sigHtml) {
          bodyHtml = `${bodyHtml}<div style="margin-top:20px;padding-top:12px;border-top:1px solid #e5e5e3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;line-height:1.5;color:#404040;">${sigHtml}</div>`;
        } else if (sigText) {
          bodyHtml = `${bodyHtml}<div style="margin-top:20px;padding-top:12px;border-top:1px solid #e5e5e3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;line-height:1.5;color:#404040;white-space:pre-wrap;">${escapeBasicHtml(sigText)}</div>`;
        }
        if (sigText) {
          bodyText = `${bodyText}\n\n--\n${sigText}`;
        }
      }
    } catch (sigErr) {}
  }

  // Built-in growth footer for Free accounts (automatically removed on active Pro/Business)
  const outboundHtml = paidSender
    ? bodyHtml
    : `${bodyHtml}<div style="margin-top:24px;padding-top:12px;border-top:1px solid #e5e5e3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;color:#737373;">Sent with <a href="https://coveset.com/?utm_source=email_footer&amp;utm_medium=product" style="color:#171717;text-decoration:none;font-weight:600;" target="_blank" rel="noopener noreferrer">Coveset</a></div>`;
  const outboundText = paidSender
    ? bodyText
    : `${bodyText}\n\n--\nSent with Coveset (https://coveset.com/?utm_source=email_footer&utm_medium=product)`;

  const outgoingAttMeta = outgoingAttachments.map(({ id, filename, contentType, size }) => ({ id, filename, contentType, size }));
  const brevoSenderEmail = effectiveFrom.endsWith('@coveset.com')
    ? effectiveFrom
    : (env.BREVO_SENDER_EMAIL || 'noreply@coveset.com');
  const brevoPayload = {
    sender: { name: senderDisplayName, email: brevoSenderEmail },
    replyTo: { name: senderDisplayName, email: effectiveFrom },
    to: parsedTo.valid.map(email => ({ email })),
    subject: cleanSubject,
    htmlContent: outboundHtml,
    textContent: outboundText
  };
  if (parsedCc.valid.length > 0) brevoPayload.cc = parsedCc.valid.map(email => ({ email }));
  if (parsedBcc.valid.length > 0) brevoPayload.bcc = parsedBcc.valid.map(email => ({ email }));
  if (outgoingAttachments.length > 0) {
    brevoPayload.attachment = outgoingAttachments.map(a => ({ name: a.filename, content: a.base64 }));
  }

  let sentProvider = null;
  let providerMessageId = '';
  let sendErrorMsg = '';

  // 1. Primary: Native Cloudflare Email Sending binding
  if (env.EMAIL && typeof env.EMAIL.send === 'function') {
    try {
      const cfMsg = {
        from: { email: effectiveFrom.endsWith('@coveset.com') ? effectiveFrom : senderAddress, name: senderHandle },
        to: parsedTo.valid.length === 1 ? parsedTo.valid[0] : parsedTo.valid,
        replyTo: effectiveFrom,
        subject: cleanSubject,
        text: outboundText,
        html: outboundHtml
      };
      if (parsedCc.valid.length > 0) cfMsg.cc = parsedCc.valid.length === 1 ? parsedCc.valid[0] : parsedCc.valid;
      if (parsedBcc.valid.length > 0) cfMsg.bcc = parsedBcc.valid.length === 1 ? parsedBcc.valid[0] : parsedBcc.valid;
      if (outgoingAttachments.length > 0) {
        cfMsg.attachments = outgoingAttachments.map(a => ({
          content: a.base64,
          filename: a.filename,
          type: a.contentType || 'application/octet-stream',
          disposition: 'attachment'
        }));
      }
      const cfResult = await env.EMAIL.send(cfMsg);
      providerMessageId = (cfResult && cfResult.messageId) || '';
      sentProvider = 'cloudflare';
    } catch (cfErr) {
      sendErrorMsg = (cfErr && (cfErr.message || cfErr.code)) || 'Cloudflare Email Sending failed';
    }
  }

  // 2. Fallback: Brevo API
  if (!sentProvider && env.BREVO_API_KEY) {
    try {
      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': env.BREVO_API_KEY,
          'content-type': 'application/json',
          'accept': 'application/json'
        },
        body: JSON.stringify(brevoPayload)
      });
      const brevoData = await brevoRes.json().catch(() => ({}));
      if (brevoRes.ok) {
        providerMessageId = brevoData.messageId || '';
        sentProvider = 'brevo';
      } else {
        sendErrorMsg = brevoData.message || sendErrorMsg || 'Brevo failed to deliver message';
      }
    } catch (brevoErr) {
      sendErrorMsg = (brevoErr && brevoErr.message) || sendErrorMsg || 'Brevo network error';
    }
  }

  // 3. Fallback: Resend API
  if (!sentProvider && env.RESEND_API_KEY) {
    try {
      const resendFrom = effectiveFrom.endsWith('@coveset.com')
        ? `${senderDisplayName} <${effectiveFrom}>`
        : `${senderDisplayName} <${env.RESEND_SENDER_EMAIL || 'noreply@coveset.com'}>`;
      const resendPayload = {
        from: resendFrom,
        to: parsedTo.valid,
        reply_to: effectiveFrom,
        subject: cleanSubject,
        text: outboundText,
        html: outboundHtml
      };
      if (parsedCc.valid.length > 0) resendPayload.cc = parsedCc.valid;
      if (parsedBcc.valid.length > 0) resendPayload.bcc = parsedBcc.valid;
      if (outgoingAttachments.length > 0) {
        resendPayload.attachments = outgoingAttachments.map(a => ({ filename: a.filename, content: a.base64 }));
      }
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(resendPayload)
      });
      const resendData = await resendRes.json().catch(() => ({}));
      if (resendRes.ok && resendData.id) {
        providerMessageId = String(resendData.id);
        sentProvider = 'resend';
      } else {
        sendErrorMsg = resendData.message || resendData.error?.message || sendErrorMsg || 'Resend failed to deliver message';
      }
    } catch (resendErr) {
      sendErrorMsg = (resendErr && resendErr.message) || sendErrorMsg || 'Resend network error';
    }
  }

  if (!sentProvider) {
    return { ok: false, error: sendErrorMsg || 'Outbound email provider is not configured.' };
  }

  const sentTs = Date.now();
  const sentMsgId = `sent_${sentTs}_${Math.random().toString(36).substring(2, 7)}`;
  const sentAttExpiresAt = outgoingAttMeta.length > 0 ? new Date(sentTs + SENT_ATTACHMENT_RETENTION_MS).toISOString() : null;
  const sentRecord = {
    id: sentMsgId,
    to: parsedTo.valid.map(address => ({ address })),
    cc: parsedCc.valid.map(address => ({ address })),
    bcc: parsedBcc.valid.map(address => ({ address })),
    from: { address: effectiveFrom, name: senderHandle },
    subject: cleanSubject,
    intro: bodyText.substring(0, 100),
    text: bodyText,
    html: [bodyHtml],
    attachments: outgoingAttMeta,
    hasAttachments: outgoingAttMeta.length > 0,
    attachmentCount: outgoingAttMeta.length,
    attachmentsExpiresAt: sentAttExpiresAt,
    attachmentsExpired: false,
    clientIp,
    clientCountry,
    createdAt: new Date(sentTs).toISOString(),
    timestamp: sentTs,
    isSent: true,
    seen: true
  };

  try {
    let storedSentInR2 = false;
    if (env.MAIL_R2) {
      try {
        for (const att of outgoingAttachments) {
          await env.MAIL_R2.put(`attachments/${sentMsgId}/${att.id}`, att.bytes, {
            httpMetadata: { contentType: getSafeDownloadMime(att.contentType) },
            customMetadata: { filename: att.filename }
          });
        }
        await env.MAIL_R2.put(`bodies/${sentMsgId}.json`, JSON.stringify({
          text: bodyText,
          html: [bodyHtml],
          cc: sentRecord.cc,
          bcc: sentRecord.bcc,
          attachments: outgoingAttMeta,
          attachmentsExpiresAt: sentAttExpiresAt,
          attachmentsExpired: false
        }), { httpMetadata: { contentType: 'application/json' } });
        storedSentInR2 = true;
      } catch (r2Err) {}
    }

    let storedSentInD1 = false;
    if (env.MAIL_DB) {
      try {
        await env.MAIL_DB.prepare(
          'INSERT OR REPLACE INTO messages (id, recipient, folder, from_json, to_json, subject, intro, text_body, html_json, raw_mime, seen, created_at, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
        ).bind(
          sentMsgId,
          senderAddress,
          'sent',
          JSON.stringify(sentRecord.from),
          JSON.stringify(sentRecord.to),
          sentRecord.subject,
          sentRecord.intro,
          storedSentInR2 ? '' : bodyText,
          storedSentInR2 ? '[]' : JSON.stringify([bodyHtml]),
          '',
          sentRecord.createdAt,
          sentRecord.timestamp
        ).run();
        storedSentInD1 = true;
      } catch (d1Err) {}
    }

    if (!storedSentInD1 && !storedSentInR2) {
      await env.MAIL_KV.put(`body:${sentMsgId}`, JSON.stringify(sentRecord), { expirationTtl: 86400 * 60 });
    }

    const sentMeta = {
      id: sentMsgId,
      to: sentRecord.to,
      cc: sentRecord.cc,
      bcc: sentRecord.bcc,
      from: sentRecord.from,
      subject: sentRecord.subject,
      intro: sentRecord.intro,
      createdAt: sentRecord.createdAt,
      timestamp: sentRecord.timestamp,
      hasAttachments: outgoingAttMeta.length > 0,
      attachmentCount: outgoingAttMeta.length,
      attachmentsExpiresAt: sentAttExpiresAt,
      isSent: true,
      seen: true
    };
    const sentKey = `sent:${senderAddress}`;
    let currentSent = [];
    const rawSent = await env.MAIL_KV.get(sentKey);
    if (rawSent) currentSent = JSON.parse(rawSent);
    currentSent = [sentMeta, ...currentSent.filter(m => m.id !== sentMsgId)].slice(0, 100);
    await env.MAIL_KV.put(sentKey, JSON.stringify(currentSent));

    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(syncMailboxToGoogleDriveServer(env, senderAddress).catch(() => {}));
    }
  } catch (e) {
    console.warn('Failed to record sent email:', e);
  }

  return { ok: true, provider: sentProvider, messageId: providerMessageId || sentMsgId, sentRecord };
}

async function hydrateScheduledAttachments(env, schedRow) {
  let metaList = [];
  try { metaList = JSON.parse(schedRow.attachments_json || '[]'); } catch (e) {}
  if (!Array.isArray(metaList) || metaList.length === 0) return [];
  const out = [];
  for (const m of metaList) {
    if (!m || !m.id) continue;
    if (m.contentBase64) {
      const bytes = base64ToUint8(m.contentBase64);
      out.push({ id: m.id, filename: m.filename, contentType: m.contentType || 'application/octet-stream', size: bytes.byteLength, bytes, base64: uint8ToBase64(bytes) });
    } else if (env.MAIL_R2) {
      const obj = await env.MAIL_R2.get(`scheduled_atts/${schedRow.id}/${m.id}`);
      if (!obj) continue;
      const bytes = new Uint8Array(await obj.arrayBuffer());
      out.push({ id: m.id, filename: m.filename, contentType: m.contentType || 'application/octet-stream', size: bytes.byteLength, bytes, base64: uint8ToBase64(bytes) });
    }
  }
  return out;
}

async function dispatchScheduledRow(env, row, ctx) {
  const claim = await env.MAIL_DB.prepare(
    "UPDATE scheduled_emails SET status = 'sending' WHERE id = ? AND status = 'pending'"
  ).bind(row.id).run();
  if (!claim || !claim.meta || claim.meta.changes === 0) {
    return { ok: false, skipped: true };
  }
  try {
    const outgoingAttachments = await hydrateScheduledAttachments(env, row);
    const parsedTo = parseRecipientList(row.to_addr || '');
    const parsedCc = parseRecipientList(row.cc_addr || '');
    const parsedBcc = parseRecipientList(row.bcc_addr || '');
    if (parsedTo.valid.length === 0) {
      throw new Error('No valid To recipient');
    }
    const result = await deliverOutboundEmail(env, String(row.user_email || '').toLowerCase(), {
      parsedTo,
      parsedCc,
      parsedBcc,
      subject: row.subject || '(No Subject)',
      text: row.text_body || '',
      html: row.html_body || '',
      outgoingAttachments,
      clientIp: 'scheduled',
      clientCountry: 'XX'
    }, ctx);
    if (!result.ok) {
      await env.MAIL_DB.prepare(
        "UPDATE scheduled_emails SET status = 'failed', error = ? WHERE id = ?"
      ).bind(String(result.error || 'Delivery failed').slice(0, 300), row.id).run();
      return { ok: false, error: result.error };
    }
    await env.MAIL_DB.prepare(
      "UPDATE scheduled_emails SET status = 'sent', sent_at = ?, error = NULL WHERE id = ?"
    ).bind(new Date().toISOString(), row.id).run();
    await deleteScheduledAttachmentsR2(env, row.id);
    return { ok: true, provider: result.provider, messageId: result.messageId, sentRecord: result.sentRecord };
  } catch (e) {
    await env.MAIL_DB.prepare(
      "UPDATE scheduled_emails SET status = 'failed', error = ? WHERE id = ?"
    ).bind(String(e?.message || 'Scheduled send error').slice(0, 300), row.id).run();
    return { ok: false, error: e?.message || 'Scheduled send error' };
  }
}

async function processDueScheduledEmails(env, ctx) {
  if (!env.MAIL_DB) return 0;
  try {
    await ensureProToolsTables(env);
    const nowTs = Date.now();
    const res = await env.MAIL_DB.prepare(
      "SELECT * FROM scheduled_emails WHERE status = 'pending' AND send_at <= ? ORDER BY send_at ASC LIMIT 15"
    ).bind(nowTs).all();
    let sent = 0;
    for (const row of (res?.results || [])) {
      const r = await dispatchScheduledRow(env, row, ctx);
      if (r.ok) sent++;
    }
    return sent;
  } catch (e) {
    console.warn('Scheduled queue error:', e && e.message);
    return 0;
  }
}

async function verifyPaddleWebhookSignature(rawBody, sigHeader, secret) {
  if (!secret || typeof secret !== 'string') return { ok: false, reason: 'missing_secret' };
  if (!sigHeader || typeof sigHeader !== 'string') return { ok: false, reason: 'missing_header' };
  let ts = '';
  const signatures = [];
  for (const part of sigHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === 'ts') ts = v;
    if (k === 'h1' && /^[0-9a-f]{64}$/i.test(v)) signatures.push(v.toLowerCase());
  }
  if (!ts || !/^\d{9,12}$/.test(ts) || signatures.length === 0) {
    return { ok: false, reason: 'malformed_header' };
  }
  const tsSec = Number(ts);
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsSec) > 300) {
    return { ok: false, reason: 'stale_timestamp' };
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const macBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`${ts}:${rawBody}`));
  const computedHex = Array.from(new Uint8Array(macBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  for (const sig of signatures) {
    if (timingSafeEqualStr(computedHex, sig)) {
      return { ok: true };
    }
  }
  return { ok: false, reason: 'signature_mismatch' };
}
const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'psm1', 'reg', 'hta', 'jar', 'dll', 'sys', 'sh', 'php',
  'html', 'htm', 'xhtml', 'shtml', 'mhtml', 'svg', 'svgz', 'xml', 'lnk'
]);
const UNSAFE_DOWNLOAD_MIMES = new Set([
  'text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/javascript', 'application/javascript', 'application/xml', 'text/xml'
]);
const UNSAFE_DOWNLOAD_EXTS = new Set([
  'html', 'htm', 'xhtml', 'shtml', 'mhtml', 'svg', 'svgz', 'xml', 'js', 'mjs', 'cjs', 'lnk'
]);

function sanitizeAttachmentFilename(rawName) {
  const base = String(rawName || 'attachment')
    .replace(/\\/g, '/')
    .split('/')
    .pop() || 'attachment';
  const cleaned = base
    .replace(/[\r\n\t\0<>:"|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim()
    .slice(0, 120);
  return cleaned || 'attachment';
}

function getAttachmentExtension(filename) {
  const idx = String(filename || '').lastIndexOf('.');
  return idx === -1 ? '' : filename.slice(idx + 1).toLowerCase();
}

function isBlockedAttachmentExt(filename) {
  const ext = getAttachmentExtension(filename);
  return ext ? BLOCKED_ATTACHMENT_EXTENSIONS.has(ext) : false;
}

function getSafeDownloadMime(rawMime, filename = '') {
  const ext = getAttachmentExtension(filename);
  if (ext && UNSAFE_DOWNLOAD_EXTS.has(ext)) return 'application/octet-stream';
  const clean = String(rawMime || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (!clean || UNSAFE_DOWNLOAD_MIMES.has(clean)) return 'application/octet-stream';
  return clean;
}

function decodeHtmlEntitiesMinimal(str) {
  return String(str || '')
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;|&newline;/gi, '')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function sanitizeOutboundStyle(rawStyle) {
  const safeDecls = [];
  const stripped = decodeHtmlEntitiesMinimal(rawStyle).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const decl of stripped.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const value = decl.slice(colonIdx + 1).trim();
    if (!prop || !value || !/^[a-z-]+$/.test(prop)) continue;
    if (/^(?:position|z-index|behavior|-moz-binding|filter|backdrop-filter|-webkit-mask(?:-image)?|mask(?:-image)?|content|cursor|background-image|border-image(?:-source)?|list-style-image)$/.test(prop)) {
      if (prop === 'position' && /^(?:static|relative)$/i.test(value)) {
        safeDecls.push(`${prop}: ${value}`);
      }
      continue;
    }
    if (/url\s*\(|image-set\s*\(|expression\s*\(|@import|javascript:|vbscript:|data:|\\[0-9a-f]/i.test(value)) {
      continue;
    }
    if (prop === 'background' && !/^(?:#[0-9a-f]{3,8}|rgba?\(\s*[\d.,\s%]+\s*\)|hsla?\(\s*[\d.,\s%]+\s*\)|[a-z]+)$/i.test(value)) {
      continue;
    }
    safeDecls.push(`${prop}: ${value}`);
  }
  return safeDecls.join('; ');
}

const FORBID_OUTBOUND_ATTR_RE = /^(?:on[a-z0-9_-]*|srcdoc|id|class|src|srcset|imagesrcset|formaction|action|xlink:href|poster|background|ping|data|codebase|dynsrc|lowsrc|usemap|longdesc|manifest|autofocus|xmlns(?::[a-z0-9_-]+)?|[a-z0-9_-]+:href)$/i;

function sanitizeOpeningTag(fullMatch, tagName, rawAttrs) {
  if (!rawAttrs) return fullMatch;
  const isAnchor = String(tagName || '').toLowerCase() === 'a';
  const kept = [];
  const attrRe = /[\s/]+([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = attrRe.exec(rawAttrs)) !== null) {
    const name = m[1].toLowerCase();
    const hasVal = m[2] !== undefined || m[3] !== undefined || m[4] !== undefined;
    const rawVal = hasVal ? String(m[2] ?? m[3] ?? m[4] ?? '') : '';

    if (FORBID_OUTBOUND_ATTR_RE.test(name)) continue;

    if (name === 'href') {
      if (!isAnchor || !hasVal) continue;
      const decoded = decodeHtmlEntitiesMinimal(rawVal.trim());
      const compact = decoded.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
      if (/^(javascript:|vbscript:|data:text\/html|data:image\/svg)/i.test(compact) || !/^(https?:|mailto:|tel:|#)/i.test(compact)) {
        kept.push('href="#"');
      } else {
        kept.push(`href="${rawVal.trim().replace(/"/g, '&quot;')}"`);
      }
      continue;
    }

    if (name === 'style') {
      if (!hasVal) continue;
      const styleVal = sanitizeOutboundStyle(rawVal);
      if (styleVal) kept.push(`style="${styleVal.replace(/"/g, '&quot;')}"`);
      continue;
    }

    if (isAnchor && (name === 'target' || name === 'rel')) continue;

    if (hasVal) {
      kept.push(`${name}="${rawVal.replace(/"/g, '&quot;')}"`);
    } else {
      kept.push(name);
    }
  }
  if (isAnchor) {
    kept.push('target="_blank"');
    kept.push('rel="noopener noreferrer"');
  }
  const trailingSlash = /\/\s*$/.test(rawAttrs) && /^(br|hr|wbr)$/i.test(tagName) ? ' /' : '';
  return `<${tagName}${kept.length ? ' ' + kept.join(' ') : ''}${trailingSlash}>`;
}

function sanitizeOutboundHtml(rawHtml) {
  let html = String(rawHtml || '').slice(0, 200000);
  if (!html) return '';
  // Remove high-risk elements including their inner contents (repeat to defeat nested tag tricks)
  let prev = '';
  for (let i = 0; i < 4 && html !== prev; i++) {
    prev = html;
    html = html.replace(/<\s*(script|style|iframe|object|embed|form|svg|math|noscript|template|head|title|picture|video|audio|canvas|applet|xml|marquee|frameset)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
    html = html.replace(/<\s*\/?\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base|svg|math|noscript|template|frame|frameset|img|picture|source|video|audio|track|canvas|applet|area|map|portal|head|title|xml|marquee)\b[^>]*>/gi, '');
  }
  // Remove stray unclosed high-risk opening tag at end of input
  html = html.replace(/<\s*(script|style|iframe|object|embed|form|svg|math|img|picture|video|audio|canvas|applet)\b[^>]*$/i, '');
  // Sanitize attributes strictly inside HTML opening tags (never mutating email body text)
  html = html.replace(/<([a-z][a-z0-9:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi, sanitizeOpeningTag);
  return html;
}

function parseRecipientList(raw) {
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let parts = [];
  if (Array.isArray(raw)) {
    parts = raw.flatMap(item => String(item || '').split(/[,;\n]+/));
  } else if (typeof raw === 'string') {
    parts = raw.split(/[,;\n]+/);
  }
  const seen = new Set();
  const valid = [];
  const invalid = [];
  for (const p of parts) {
    const clean = String(p || '').trim().toLowerCase();
    if (!clean) continue;
    if (!emailRe.test(clean)) {
      invalid.push(clean);
      continue;
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      valid.push(clean);
    }
  }
  return { valid, invalid };
}

function uint8ToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8(b64) {
  const clean = String(b64 || '').replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deleteMessageAttachmentsR2(env, id) {
  if (!env || !env.MAIL_R2 || !id) return;
  try {
    const prefix = `attachments/${id}/`;
    const listed = await env.MAIL_R2.list({ prefix });
    const keys = (listed && Array.isArray(listed.objects)) ? listed.objects.map(o => o.key) : [];
    for (const key of keys) {
      await env.MAIL_R2.delete(key).catch(() => {});
    }
  } catch (e) {}
}

async function verifyMessageOwnership(env, address, id) {
  const cleanAddress = String(address || '').trim().toLowerCase();
  if (!cleanAddress || !id) return false;
  if (env.MAIL_DB) {
    try {
      const row = await env.MAIL_DB.prepare('SELECT recipient FROM messages WHERE id = ? LIMIT 1').bind(id).first();
      if (row && row.recipient) {
        return row.recipient.toLowerCase() === cleanAddress;
      }
    } catch (e) {}
  }
  // Fallback for legacy KV-only messages
  for (const key of [`inbox:${cleanAddress}`, `sent:${cleanAddress}`, `trash:${cleanAddress}`]) {
    try {
      const raw = await env.MAIL_KV.get(key);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.some(m => m && m.id === id)) return true;
      }
    } catch (e) {}
  }
  return false;
}

async function getAuthoritativeDrafts(env, address) {
  if (!address) return [];
  const cleanAddress = address.trim().toLowerCase();
  const draftKey = `drafts:${cleanAddress}`;
  const cutoffTs = Date.now() - DRAFT_RETENTION_MS;
  let drafts = [];
  try {
    const rawDrafts = await env.MAIL_KV.get(draftKey);
    if (rawDrafts) {
      const parsed = JSON.parse(rawDrafts);
      if (Array.isArray(parsed)) drafts = parsed.filter(d => d && d.id);
    }
  } catch (e) {}

  const active = [];
  let purged = false;
  for (const d of drafts) {
    const uTs = Number(d.updatedTs) || (d.updatedAt ? new Date(d.updatedAt).getTime() : Date.now());
    if (uTs <= cutoffTs) {
      purged = true;
    } else {
      active.push({
        ...d,
        updatedTs: uTs,
        updatedAt: d.updatedAt || new Date(uTs).toISOString(),
        expiresAt: d.expiresAt || new Date(uTs + DRAFT_RETENTION_MS).toISOString()
      });
    }
  }

  if (purged) {
    await env.MAIL_KV.put(draftKey, JSON.stringify(active)).catch(() => {});
  }
  active.sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
  return active;
}

async function addToDeletedSet(env, cleanAddress, ids) {
  if (!cleanAddress || !ids || ids.length === 0) return;
  const deletedKey = `deleted:${cleanAddress}`;
  try {
    const rawDel = await env.MAIL_KV.get(deletedKey);
    let delArr = rawDel ? JSON.parse(rawDel) : [];
    if (!Array.isArray(delArr)) delArr = [];
    const merged = [...ids, ...delArr.filter(existing => !ids.includes(existing))].slice(0, 1000);
    await env.MAIL_KV.put(deletedKey, JSON.stringify(merged));
  } catch (e) {}
}

async function removeFromDeletedSet(env, cleanAddress, ids) {
  if (!cleanAddress || !ids || ids.length === 0) return;
  const deletedKey = `deleted:${cleanAddress}`;
  try {
    const rawDel = await env.MAIL_KV.get(deletedKey);
    if (!rawDel) return;
    const delArr = JSON.parse(rawDel);
    if (!Array.isArray(delArr)) return;
    const removeSet = new Set(ids);
    const filtered = delArr.filter(existing => !removeSet.has(existing));
    if (filtered.length !== delArr.length) {
      await env.MAIL_KV.put(deletedKey, JSON.stringify(filtered));
    }
  } catch (e) {}
}

async function deleteMessageArtifacts(env, cleanAddress, id) {
  if (!id) return;
  if (env.MAIL_DB && cleanAddress) {
    try {
      await env.MAIL_DB.prepare('DELETE FROM messages WHERE id = ? AND recipient = ?')
        .bind(id, cleanAddress)
        .run();
    } catch (e) {}
  }
  if (env.MAIL_R2) {
    await env.MAIL_R2.delete(`bodies/${id}.json`).catch(() => {});
    await deleteMessageAttachmentsR2(env, id);
  }
  try {
    await env.MAIL_KV.delete(`body:${id}`);
  } catch (e) {}
}

async function getAuthoritativeTrash(env, address) {
  if (!address) return [];
  const cleanAddress = address.trim().toLowerCase();
  const trashKey = `trash:${cleanAddress}`;
  const cutoffTs = Date.now() - TRASH_RETENTION_MS;
  let trashList = [];

  try {
    const rawTrash = await env.MAIL_KV.get(trashKey);
    if (rawTrash) {
      const parsed = JSON.parse(rawTrash);
      if (Array.isArray(parsed)) trashList = parsed.filter(m => m && m.id);
    }
  } catch (e) {}

  const active = [];
  const expired = [];
  for (const item of trashList) {
    const tTs = Number(item.trashedTs) || (item.trashedAt ? new Date(item.trashedAt).getTime() : Date.now());
    if (tTs <= cutoffTs) {
      expired.push(item);
    } else {
      active.push({
        ...item,
        trashedTs: tTs,
        trashedAt: item.trashedAt || new Date(tTs).toISOString(),
        expiresAt: item.expiresAt || new Date(tTs + TRASH_RETENTION_MS).toISOString()
      });
    }
  }

  if (expired.length > 0) {
    const expiredIds = expired.map(m => m.id);
    for (const oldId of expiredIds) {
      await deleteMessageArtifacts(env, cleanAddress, oldId);
    }
    await addToDeletedSet(env, cleanAddress, expiredIds);
    await env.MAIL_KV.put(trashKey, JSON.stringify(active)).catch(() => {});
  }

  active.sort((a, b) => (b.trashedTs || 0) - (a.trashedTs || 0));
  return active;
}

async function moveMessageToTrash(env, address, id) {
  const cleanAddress = address.trim().toLowerCase();
  const inboxKey = `inbox:${cleanAddress}`;
  const sentKey = `sent:${cleanAddress}`;
  const trashKey = `trash:${cleanAddress}`;

  const trashList = await getAuthoritativeTrash(env, cleanAddress);
  const existingInTrash = trashList.find(m => m.id === id);
  if (existingInTrash) {
    return { found: true, alreadyInTrash: true, item: existingInTrash };
  }

  let targetMeta = null;
  let originalFolder = 'inbox';

  const inboxList = await getAuthoritativeInbox(env, cleanAddress);
  const inboxIdx = inboxList.findIndex(m => m.id === id);
  if (inboxIdx !== -1) {
    targetMeta = inboxList[inboxIdx];
    originalFolder = 'inbox';
  }

  let sentList = [];
  try {
    const rawSent = await env.MAIL_KV.get(sentKey);
    if (rawSent) {
      const parsed = JSON.parse(rawSent);
      if (Array.isArray(parsed)) sentList = parsed;
    }
  } catch (e) {}

  if (!targetMeta) {
    const sentIdx = sentList.findIndex(m => m.id === id);
    if (sentIdx !== -1) {
      targetMeta = sentList[sentIdx];
      originalFolder = 'sent';
    }
  }

  // D1 fallback if message wasn't yet reflected in KV list
  if (!targetMeta && env.MAIL_DB) {
    try {
      const row = await env.MAIL_DB.prepare(
        'SELECT id, folder, from_json, to_json, subject, intro, seen, created_at, timestamp FROM messages WHERE id = ? AND recipient = ? LIMIT 1'
      ).bind(id, cleanAddress).first();
      if (row && row.id) {
        originalFolder = row.folder === 'sent' ? 'sent' : 'inbox';
        targetMeta = {
          id: row.id,
          from: JSON.parse(row.from_json || '{}'),
          to: JSON.parse(row.to_json || '[]'),
          subject: row.subject || '(No Subject)',
          intro: row.intro || '',
          seen: !!row.seen,
          createdAt: row.created_at,
          timestamp: row.timestamp,
          isSent: originalFolder === 'sent'
        };
      }
    } catch (e) {}
  }

  if (!targetMeta) {
    return { found: false };
  }

  const nowTs = Date.now();
  const trashedItem = {
    ...targetMeta,
    id,
    originalFolder,
    isSent: originalFolder === 'sent' || !!targetMeta.isSent,
    trashedTs: nowTs,
    trashedAt: new Date(nowTs).toISOString(),
    expiresAt: new Date(nowTs + TRASH_RETENTION_MS).toISOString()
  };

  if (env.MAIL_DB) {
    try {
      await env.MAIL_DB.prepare('UPDATE messages SET folder = ? WHERE id = ? AND recipient = ?')
        .bind('trash', id, cleanAddress)
        .run();
    } catch (e) {}
  }

  await addToDeletedSet(env, cleanAddress, [id]);

  if (inboxIdx !== -1) {
    await env.MAIL_KV.put(inboxKey, JSON.stringify(inboxList.filter(m => m.id !== id))).catch(() => {});
  }
  if (sentList.some(m => m.id === id)) {
    await env.MAIL_KV.put(sentKey, JSON.stringify(sentList.filter(m => m.id !== id))).catch(() => {});
  }

  const nextTrash = [trashedItem, ...trashList.filter(m => m.id !== id)].slice(0, 1000);
  await env.MAIL_KV.put(trashKey, JSON.stringify(nextTrash));

  return { found: true, alreadyInTrash: false, item: trashedItem, originalFolder };
}

async function restoreMessageFromTrash(env, address, id) {
  const cleanAddress = address.trim().toLowerCase();
  const inboxKey = `inbox:${cleanAddress}`;
  const sentKey = `sent:${cleanAddress}`;
  const trashKey = `trash:${cleanAddress}`;

  const trashList = await getAuthoritativeTrash(env, cleanAddress);
  const target = trashList.find(m => m.id === id);
  if (!target) {
    return { found: false };
  }

  const originalFolder = target.originalFolder === 'sent' || target.isSent ? 'sent' : 'inbox';
  const restored = { ...target };
  delete restored.trashedAt;
  delete restored.trashedTs;
  delete restored.expiresAt;
  delete restored.originalFolder;

  await removeFromDeletedSet(env, cleanAddress, [id]);

  if (env.MAIL_DB) {
    try {
      await env.MAIL_DB.prepare('UPDATE messages SET folder = ? WHERE id = ? AND recipient = ?')
        .bind(originalFolder, id, cleanAddress)
        .run();
    } catch (e) {}
  }

  if (originalFolder === 'sent') {
    let sentList = [];
    try {
      const rawSent = await env.MAIL_KV.get(sentKey);
      if (rawSent) {
        const parsed = JSON.parse(rawSent);
        if (Array.isArray(parsed)) sentList = parsed;
      }
    } catch (e) {}
    restored.isSent = true;
    const nextSent = [restored, ...sentList.filter(m => m.id !== id)]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 500);
    await env.MAIL_KV.put(sentKey, JSON.stringify(nextSent));
  } else {
    const inboxList = await getAuthoritativeInbox(env, cleanAddress);
    const nextInbox = [restored, ...inboxList.filter(m => m.id !== id)]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 1000);
    await env.MAIL_KV.put(inboxKey, JSON.stringify(nextInbox));
  }

  const nextTrash = trashList.filter(m => m.id !== id);
  await env.MAIL_KV.put(trashKey, JSON.stringify(nextTrash));

  return { found: true, restoredTo: originalFolder, message: restored };
}

async function permanentlyDeleteMessage(env, address, id) {
  const cleanAddress = address.trim().toLowerCase();
  const inboxKey = `inbox:${cleanAddress}`;
  const sentKey = `sent:${cleanAddress}`;
  const trashKey = `trash:${cleanAddress}`;

  await deleteMessageArtifacts(env, cleanAddress, id);
  await addToDeletedSet(env, cleanAddress, [id]);

  try {
    const currentInbox = await getAuthoritativeInbox(env, cleanAddress);
    const nextInbox = currentInbox.filter(m => m.id !== id);
    if (nextInbox.length !== currentInbox.length) {
      await env.MAIL_KV.put(inboxKey, JSON.stringify(nextInbox));
    }
  } catch (e) {}

  try {
    const rawSent = await env.MAIL_KV.get(sentKey);
    if (rawSent) {
      const parsed = JSON.parse(rawSent);
      if (Array.isArray(parsed)) {
        const nextSent = parsed.filter(m => m.id !== id);
        if (nextSent.length !== parsed.length) {
          await env.MAIL_KV.put(sentKey, JSON.stringify(nextSent));
        }
      }
    }
  } catch (e) {}

  try {
    const rawTrash = await env.MAIL_KV.get(trashKey);
    if (rawTrash) {
      const parsed = JSON.parse(rawTrash);
      if (Array.isArray(parsed)) {
        const nextTrash = parsed.filter(m => m.id !== id);
        if (nextTrash.length !== parsed.length) {
          await env.MAIL_KV.put(trashKey, JSON.stringify(nextTrash));
        }
      }
    }
  } catch (e) {}
}

// Helper: Server-Side Automatic Google Drive Database Sync Engine
async function syncMailboxToGoogleDriveServer(rawEnv, address, authOptions = {}) {
  const env = createSmartEnv(rawEnv);
  if (!address) return { synced: false, reason: 'missing_address' };
  const cleanAddress = address.trim().toLowerCase();
  const gdriveKey = `gdrive:${cleanAddress}`;

  let rawGdrive = await env.MAIL_KV.get(gdriveKey);
  let gdriveData = rawGdrive ? JSON.parse(rawGdrive) : null;

  if (!gdriveData && !authOptions.code && !authOptions.accessToken && !authOptions.fileId) {
    return { synced: false, reason: 'not_linked' };
  }

  if (!gdriveData) {
    gdriveData = {
      address: cleanAddress,
      driveEmail: authOptions.driveEmail || `${cleanAddress.split('@')[0]}@gmail.com`,
      fileId: authOptions.fileId || null,
      webViewLink: authOptions.webViewLink || 'https://drive.google.com',
      linkedAt: new Date().toISOString(),
      status: 'active',
      storageLimitBytes: 60 * 1024 * 1024
    };
  }

  if (authOptions.driveEmail && authOptions.driveEmail !== 'Google Account') {
    gdriveData.driveEmail = authOptions.driveEmail;
  }
  if (authOptions.fileId && !authOptions.fileId.startsWith('gdrive_db_')) {
    gdriveData.fileId = authOptions.fileId;
  }
  if (authOptions.webViewLink && authOptions.webViewLink.includes('/file/d/')) {
    gdriveData.webViewLink = authOptions.webViewLink;
  }

  let accessToken = null;

  // 1. Exchange authorization code if provided
  if (authOptions.code) {
    try {
      const tokenData = await exchangeGoogleAuthCode(authOptions.code, env);
      if (tokenData && tokenData.access_token) {
        accessToken = tokenData.access_token;
        gdriveData.accessToken = accessToken;
        gdriveData.tokenExpiry = Date.now() + ((tokenData.expires_in || 3500) - 120) * 1000;
      }
      if (tokenData && tokenData.refresh_token) {
        gdriveData.refreshToken = tokenData.refresh_token;
      }
    } catch (codeErr) {
      console.warn('Auth code exchange warning:', codeErr.message);
    }
  }

  // 2. Or use direct accessToken if provided by client
  if (!accessToken && authOptions.accessToken) {
    accessToken = authOptions.accessToken;
    gdriveData.accessToken = accessToken;
    gdriveData.tokenExpiry = Date.now() + ((authOptions.expiresIn || 3500) - 120) * 1000;
    if (authOptions.refreshToken) {
      gdriveData.refreshToken = authOptions.refreshToken;
    }
  }

  // Fetch Google user profile if we just got a fresh token
  if (accessToken && (authOptions.code || authOptions.accessToken)) {
    const profile = await fetchGoogleUserProfile(accessToken);
    if (profile && profile.email) {
      gdriveData.driveEmail = profile.email.toLowerCase();
    }
    // Persist shared token under driveEmail & master_tokens for cross-mailbox background auto-sync
    if (gdriveData.driveEmail) {
      const sharedTokenKey = `gdrive_token:${gdriveData.driveEmail.toLowerCase()}`;
      const existingSharedRaw = await env.MAIL_KV.get(sharedTokenKey);
      const existingShared = existingSharedRaw ? JSON.parse(existingSharedRaw) : {};
      const updatedShared = {
        driveEmail: gdriveData.driveEmail.toLowerCase(),
        accessToken: gdriveData.accessToken,
        tokenExpiry: gdriveData.tokenExpiry,
        refreshToken: gdriveData.refreshToken || existingShared.refreshToken || null,
        updatedAt: new Date().toISOString()
      };
      if (updatedShared.refreshToken && !gdriveData.refreshToken) {
        gdriveData.refreshToken = updatedShared.refreshToken;
      }
      await env.MAIL_KV.put(sharedTokenKey, JSON.stringify(updatedShared));
    }

    // Also save into global master_tokens pool so public Drive files can sync even without per-mailbox token
    if (gdriveData.refreshToken || gdriveData.accessToken) {
      try {
        const masterRaw = await env.MAIL_KV.get('gdrive:master_tokens');
        let masterList = masterRaw ? JSON.parse(masterRaw) : [];
        if (!Array.isArray(masterList)) masterList = [];
        const emailKey = (gdriveData.driveEmail || 'default').toLowerCase();
        const existingEntry = masterList.find(item => item.driveEmail === emailKey) || {};
        const newEntry = {
          driveEmail: emailKey,
          accessToken: gdriveData.accessToken || existingEntry.accessToken || null,
          tokenExpiry: gdriveData.tokenExpiry || existingEntry.tokenExpiry || 0,
          refreshToken: gdriveData.refreshToken || existingEntry.refreshToken || null,
          updatedAt: new Date().toISOString()
        };
        masterList = [newEntry, ...masterList.filter(item => item.driveEmail !== emailKey)].slice(0, 20);
        await env.MAIL_KV.put('gdrive:master_tokens', JSON.stringify(masterList));
      } catch (e) {}
    }
  }

  // 3. If no active token passed in request, resolve from stored KV tokens
  if (!accessToken) {
    if (gdriveData.accessToken && gdriveData.tokenExpiry && Date.now() < gdriveData.tokenExpiry) {
      accessToken = gdriveData.accessToken;
    } else if (gdriveData.refreshToken) {
      const refreshed = await refreshGoogleAccessToken(gdriveData.refreshToken, env);
      if (refreshed && refreshed.access_token) {
        accessToken = refreshed.access_token;
        gdriveData.accessToken = accessToken;
        gdriveData.tokenExpiry = Date.now() + ((refreshed.expires_in || 3500) - 120) * 1000;
        if (refreshed.refresh_token) gdriveData.refreshToken = refreshed.refresh_token;
      }
    }
  }

  // 4. Check shared token by linked Google email (e.g., if user authorized another mailbox with same Gmail)
  if (!accessToken && gdriveData.driveEmail) {
    const sharedTokenKey = `gdrive_token:${gdriveData.driveEmail.toLowerCase()}`;
    const sharedRaw = await env.MAIL_KV.get(sharedTokenKey);
    if (sharedRaw) {
      try {
        const shared = JSON.parse(sharedRaw);
        if (shared.refreshToken) {
          gdriveData.refreshToken = shared.refreshToken;
        }
        if (shared.accessToken && shared.tokenExpiry && Date.now() < shared.tokenExpiry) {
          accessToken = shared.accessToken;
          gdriveData.accessToken = accessToken;
          gdriveData.tokenExpiry = shared.tokenExpiry;
        } else if (shared.refreshToken) {
          const refreshed = await refreshGoogleAccessToken(shared.refreshToken, env);
          if (refreshed && refreshed.access_token) {
            accessToken = refreshed.access_token;
            gdriveData.accessToken = accessToken;
            gdriveData.tokenExpiry = Date.now() + ((refreshed.expires_in || 3500) - 120) * 1000;
            shared.accessToken = accessToken;
            shared.tokenExpiry = gdriveData.tokenExpiry;
            await env.MAIL_KV.put(sharedTokenKey, JSON.stringify(shared));
          }
        }
      } catch (e) {}
    }
  }

  // 5. Fallback to global master_tokens pool (for public Google Drive files when Gmail is not logged in)
  let usingFallbackMasterToken = false;
  if (!accessToken) {
    try {
      const masterRaw = await env.MAIL_KV.get('gdrive:master_tokens');
      const masterList = masterRaw ? JSON.parse(masterRaw) : [];
      if (Array.isArray(masterList) && masterList.length > 0) {
        for (let i = 0; i < masterList.length; i++) {
          const item = masterList[i];
          if (item.accessToken && item.tokenExpiry && Date.now() < item.tokenExpiry) {
            accessToken = item.accessToken;
            usingFallbackMasterToken = true;
            break;
          } else if (item.refreshToken) {
            const refreshed = await refreshGoogleAccessToken(item.refreshToken, env);
            if (refreshed && refreshed.access_token) {
              accessToken = refreshed.access_token;
              item.accessToken = accessToken;
              item.tokenExpiry = Date.now() + ((refreshed.expires_in || 3500) - 120) * 1000;
              await env.MAIL_KV.put('gdrive:master_tokens', JSON.stringify(masterList));
              usingFallbackMasterToken = true;
              break;
            }
          }
        }
      }
    } catch (e) {}
  }

  // Read current mailbox messages from KV (Authoritative Zero-Loss Merge)
  const inbox = await getAuthoritativeInbox(env, cleanAddress);
  const rawSent = await env.MAIL_KV.get(`sent:${cleanAddress}`);
  const sent = rawSent ? JSON.parse(rawSent) : [];
  const totalCount = inbox.length + sent.length;

  // If no valid accessToken could be resolved on the server
  if (!accessToken) {
    if (authOptions.driveEmail || authOptions.fileId || authOptions.webViewLink || authOptions.code || authOptions.accessToken) {
      await env.MAIL_KV.put(gdriveKey, JSON.stringify(gdriveData));
    }
    return {
      synced: false,
      needsAuth: true,
      hasServerToken: false,
      gdrive: {
        address: gdriveData.address,
        driveEmail: gdriveData.driveEmail,
        fileId: gdriveData.fileId,
        webViewLink: gdriveData.webViewLink,
        linkedAt: gdriveData.linkedAt,
        status: gdriveData.status
      }
    };
  }

  // Build full JSON database payload
  const dbPayload = {
    mailbox: cleanAddress,
    lastUpdated: new Date().toISOString(),
    linkedGoogleAccount: gdriveData.driveEmail || 'Google Account',
    storageLimitMb: 60,
    messagesCount: inbox.length,
    totalEmails: totalCount,
    inboxCount: inbox.length,
    sentCount: sent.length,
    messages: inbox.map(m => ({
      id: m.id,
      from: m.from,
      to: m.to,
      subject: m.subject,
      intro: m.intro,
      seen: m.seen,
      createdAt: m.createdAt,
      timestamp: m.timestamp
    })),
    inbox: inbox.map(m => ({
      id: m.id,
      from: m.from,
      to: m.to,
      subject: m.subject,
      intro: m.intro,
      seen: m.seen,
      createdAt: m.createdAt,
      timestamp: m.timestamp
    })),
    sent: sent.map(s => ({
      id: s.id,
      from: s.from,
      to: s.to,
      subject: s.subject,
      intro: s.intro,
      seen: s.seen,
      createdAt: s.createdAt,
      timestamp: s.timestamp
    }))
  };

  let fileId = gdriveData.fileId;
  let needsCreate = !fileId || fileId.startsWith('gdrive_db_');
  let syncOk = false;

  if (!needsCreate) {
    let patchRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&supportsAllDrives=true`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(dbPayload, null, 2)
    });

    // If token was revoked or expired early (401), refresh using refreshToken and retry once
    if (patchRes.status === 401 && gdriveData.refreshToken) {
      const refreshed = await refreshGoogleAccessToken(gdriveData.refreshToken, env);
      if (refreshed && refreshed.access_token) {
        accessToken = refreshed.access_token;
        gdriveData.accessToken = accessToken;
        gdriveData.tokenExpiry = Date.now() + ((refreshed.expires_in || 3500) - 120) * 1000;
        patchRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&supportsAllDrives=true`, {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(dbPayload, null, 2)
        });
      }
    }

    if (patchRes.ok) {
      syncOk = true;
      if (!gdriveData.publicPermissionSet) {
        const permOk = await ensurePublicDrivePermission(fileId, accessToken);
        if (permOk) gdriveData.publicPermissionSet = true;
      }
    } else if ((patchRes.status === 404 || patchRes.status === 403) && !usingFallbackMasterToken && (authOptions.code || authOptions.accessToken)) {
      needsCreate = true;
    } else if (patchRes.status === 401) {
      gdriveData.accessToken = null;
      gdriveData.tokenExpiry = 0;
      await env.MAIL_KV.put(gdriveKey, JSON.stringify(gdriveData));
      return {
        synced: false,
        needsAuth: true,
        hasServerToken: false,
        gdrive: gdriveData
      };
    }
  }

  if (needsCreate) {
    const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: `mailflux_${cleanAddress.replace(/[@.]/g, '_')}_db.json`,
        mimeType: 'application/json',
        description: `MailFlux 60 MB Persistent Mailbox Database for ${cleanAddress}`
      })
    });

    if (createRes.ok) {
      const fileData = await createRes.json().catch(() => null);
      if (fileData && fileData.id) {
        fileId = fileData.id;
        gdriveData.fileId = fileId;
        gdriveData.webViewLink = `https://drive.google.com/file/d/${fileId}/view`;

        // Automatically set public permission so anyone with the link can view/edit
        const permOk = await ensurePublicDrivePermission(fileId, accessToken);
        if (permOk) gdriveData.publicPermissionSet = true;

        const patchNewRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&supportsAllDrives=true`, {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(dbPayload, null, 2)
        });
        syncOk = patchNewRes.ok;
      }
    }
  }

  if (syncOk) {
    gdriveData.lastSyncedCount = totalCount;
    gdriveData.lastSyncedAt = new Date().toISOString();
  }

  await env.MAIL_KV.put(gdriveKey, JSON.stringify(gdriveData));

  return {
    synced: syncOk,
    needsAuth: !syncOk && !gdriveData.refreshToken,
    hasServerToken: !!(gdriveData.refreshToken || (gdriveData.accessToken && gdriveData.tokenExpiry > Date.now())),
    totalEmails: totalCount,
    gdrive: {
      address: gdriveData.address,
      driveEmail: gdriveData.driveEmail,
      fileId: gdriveData.fileId,
      webViewLink: gdriveData.webViewLink,
      linkedAt: gdriveData.linkedAt,
      lastSyncedAt: gdriveData.lastSyncedAt,
      lastSyncedCount: gdriveData.lastSyncedCount,
      status: gdriveData.status
    }
  };
}

// Helper: Decode Quoted-Printable MIME encoded strings
function decodeQuotedPrintable(input) {
  if (typeof input !== 'string') return input;
  const normalized = input.replace(/=(?:\r\n|\r|\n)/g, '');
  try {
    const percentEncoded = normalized
      .replace(/%/g, '%25')
      .replace(/=([0-9A-Fa-f]{2})/g, '%$1');
    return decodeURIComponent(percentEncoded);
  } catch (e) {
    return normalized.replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    });
  }
}

// Helper: Hash password with SHA-256
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + ':mailflux_salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function isAllowedAddress(address) {
  if (!address || typeof address !== 'string') return false;
  const parts = address.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  return ALLOWED_DOMAINS.includes(parts[1]);
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function checkRateLimit(kv, key, maxHits, windowMs) {
  try {
    const now = Date.now();
    const raw = await kv.get(key);
    let data = raw ? JSON.parse(raw) : { count: 0, resetAt: now + windowMs };
    if (!data.resetAt || now > data.resetAt) {
      data = { count: 0, resetAt: now + windowMs };
    }
    if (data.count >= maxHits) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((data.resetAt - now) / 1000)) };
    }
    data.count += 1;
    await kv.put(key, JSON.stringify(data));
    return { allowed: true };
  } catch (e) {
    return { allowed: true };
  }
}

// Strict CORS allowlist (blocks arbitrary third-party cross-origin API access)
const ALLOWED_CORS_ORIGINS = new Set([
  'https://coveset.com',
  'https://www.coveset.com',
  'https://mailflux.online',
  'https://www.mailflux.online',
  'https://freelancingaid.online',
  'http://localhost:3000',
  'http://localhost:3001'
]);

const TURNSTILE_EXPECTED_HOSTNAMES = new Set(['coveset.com', 'www.coveset.com']);
const VAULT_COOKIE_NAME = '__Host-coveset_vault';
const SESSION_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const SESSION_MAX_ACCOUNTS = 3;

function corsHeaders(requestOrigin = '') {
  const origin = requestOrigin && ALLOWED_CORS_ORIGINS.has(requestOrigin) ? requestOrigin : 'https://coveset.com';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Authorization',
    'Access-Control-Allow-Credentials': 'true',
    'Vary': 'Origin',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
  };
}

let _currentRequestOrigin = '';

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      ...corsHeaders(_currentRequestOrigin),
      ...extraHeaders
    }
  });
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

function readVaultCookie(request) {
  try {
    const cookies = parseCookies(request.headers.get('cookie') || '');
    const raw = cookies[VAULT_COOKIE_NAME];
    if (!raw) return { a: '', s: {} };
    const decoded = atob(raw.replace(/-/g, '+').replace(/_/g, '/'));
    const obj = JSON.parse(decoded);
    const s = (obj && typeof obj.s === 'object' && obj.s) ? obj.s : {};
    const a = (obj && typeof obj.a === 'string') ? obj.a.toLowerCase() : '';
    return { a, s };
  } catch (e) {
    return { a: '', s: {} };
  }
}

function buildVaultCookieHeader(vault) {
  const entries = Object.entries((vault && vault.s) || {}).slice(0, SESSION_MAX_ACCOUNTS);
  if (entries.length === 0) {
    return `${VAULT_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  }
  const cleanS = {};
  for (const [addr, sid] of entries) {
    if (addr && sid) cleanS[addr.toLowerCase()] = String(sid);
  }
  const active = (vault.a && cleanS[vault.a.toLowerCase()]) ? vault.a.toLowerCase() : Object.keys(cleanS)[0];
  const json = JSON.stringify({ a: active, s: cleanS });
  const b64url = btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${VAULT_COOKIE_NAME}=${b64url}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}`;
}

async function createServerSession(env, address) {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const sid = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  const now = Date.now();
  const payload = {
    address: address.toLowerCase(),
    createdAt: now,
    exp: now + SESSION_TTL_SEC * 1000
  };
  await env.MAIL_KV.put(`sess:${sid}`, JSON.stringify(payload), { expirationTtl: SESSION_TTL_SEC });
  return sid;
}

async function resolveSessionById(env, sid) {
  if (!sid || typeof sid !== 'string' || !/^[a-f0-9]{64}$/.test(sid)) return null;
  try {
    const raw = await env.MAIL_KV.get(`sess:${sid}`);
    if (!raw) return null;
    const sess = JSON.parse(raw);
    if (!sess || !sess.address || !sess.exp || sess.exp < Date.now()) {
      await env.MAIL_KV.delete(`sess:${sid}`).catch(() => {});
      return null;
    }
    const addr = String(sess.address).toLowerCase();
    if (!isAllowedAddress(addr)) return null;
    const accRaw = await env.MAIL_KV.get(`acc:${addr}`);
    if (!accRaw) return null;
    const acc = JSON.parse(accRaw);
    if (!acc || acc.disabled) return null;
    if (acc.passwordChangedAt && sess.createdAt < acc.passwordChangedAt) {
      await env.MAIL_KV.delete(`sess:${sid}`).catch(() => {});
      return null;
    }
    return { address: addr, acc, sess };
  } catch (e) {
    return null;
  }
}

function addSessionToVault(vault, address, sid) {
  const cleanAddr = address.toLowerCase();
  const nextS = {};
  nextS[cleanAddr] = sid;
  for (const [k, v] of Object.entries((vault && vault.s) || {})) {
    if (k.toLowerCase() === cleanAddr) continue;
    if (Object.keys(nextS).length >= SESSION_MAX_ACCOUNTS) break;
    nextS[k.toLowerCase()] = v;
  }
  return { a: cleanAddr, s: nextS };
}

function buildPublicAccount(address, acc, gdriveData = null) {
  return {
    id: address,
    mailboxId: acc ? (acc.mailboxId || null) : null,
    address,
    fullName: acc ? (acc.fullName || null) : null,
    avatarUrl: acc ? (acc.avatarUrl || null) : null,
    recoveryEmail: acc ? (acc.recoveryEmail || null) : null,
    gdriveLinked: Boolean(gdriveData),
    driveEmail: gdriveData ? gdriveData.driveEmail : null,
    driveFileId: gdriveData ? gdriveData.fileId : null,
    webViewLink: gdriveData ? gdriveData.webViewLink : null,
    createdAt: acc ? (acc.createdAt || new Date().toISOString()) : new Date().toISOString()
  };
}

async function verifyTurnstileToken(env, token, expectedAction, clientIp) {
  if (!env.TURNSTILE_SECRET) {
    return { ok: true, skipped: true };
  }
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
    return { ok: false, error: 'Security verification required. Please complete the check and try again.' };
  }
  try {
    const form = new URLSearchParams({
      secret: env.TURNSTILE_SECRET,
      response: token
    });
    if (clientIp && clientIp !== 'unknown') form.set('remoteip', clientIp);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10000),
      body: form
    });
    if (!res.ok) return { ok: false, error: 'Security verification unavailable. Please try again.' };
    const result = await res.json();
    if (!result || result.success !== true) {
      return { ok: false, error: 'Security verification failed. Please retry.' };
    }
    if (expectedAction && result.action !== expectedAction) {
      return { ok: false, error: 'Security verification action mismatch.' };
    }
    if (!TURNSTILE_EXPECTED_HOSTNAMES.has(String(result.hostname || '').toLowerCase())) {
      return { ok: false, error: 'Security verification domain mismatch.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: 'Security verification error. Please try again.' };
  }
}

export default {
  // -------------------------------------------------------------
  // 1. CLOUDFLARE EMAIL ROUTING WORKER HANDLER
  // -------------------------------------------------------------
  async email(message, rawEnv, ctx) {
    const env = createSmartEnv(rawEnv);
    try {
      function extractCleanEmail(str) {
        if (!str || typeof str !== 'string') return '';
        const m = str.match(/<?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>?/);
        return m ? m[1].toLowerCase().trim() : str.replace(/[<>"]/g, '').toLowerCase().trim();
      }

      function extractAllDomainEmails(str) {
        if (!str || typeof str !== 'string') return [];
        const matches = str.match(/[a-zA-Z0-9._%+-]+@(?:coveset\.com|mailflux\.online|freelancingaid\.online)/gi) || [];
        return matches.map(e => e.toLowerCase().trim());
      }

      const rawBuffer = await new Response(message.raw).arrayBuffer();
      const rawText = new TextDecoder('utf-8', { fatal: false }).decode(rawBuffer);

      // High-Fidelity RFC 822 / MIME Email Parser
      let parsedEmail = {};
      try {
        const parser = new PostalMime();
        parsedEmail = await parser.parse(rawBuffer);
      } catch (parseErr) {
        console.warn('PostalMime fallback parsing:', parseErr);
        parsedEmail = {};
      }

      const timestamp = Date.now();
      const msgId = 'msg_' + timestamp + '_' + Math.random().toString(36).substring(2, 8);

      const subject = parsedEmail.subject || message.headers.get('subject') || '(No Subject)';
      const headerFrom = message.headers.get('from') || message.headers.get('sender') || message.from || '';
      const fromObj = parsedEmail.from || {
        name: headerFrom.replace(/<[^>]+>/g, '').replace(/"/g, '').trim() || extractCleanEmail(headerFrom) || 'Unknown',
        address: extractCleanEmail(headerFrom) || message.from || ''
      };
      const envelopeTo = extractCleanEmail(message.to);
      const toArr = parsedEmail.to && parsedEmail.to.length > 0 ? parsedEmail.to : [{ address: envelopeTo }];
      let textBody = parsedEmail.text || '';
      let htmlBody = parsedEmail.html || '';

      // Fallback 1: Check attachments if inline text/html or text/plain was placed in attachments
      if (!textBody && !htmlBody && Array.isArray(parsedEmail.attachments)) {
        for (const att of parsedEmail.attachments) {
          if (att && att.content) {
            const mime = (att.mimeType || '').toLowerCase();
            if (mime.includes('text/html') || mime.includes('text/plain') || mime.includes('text/calendar') || mime.includes('message/')) {
              const decodedAtt = typeof att.content === 'string'
                ? att.content
                : new TextDecoder('utf-8', { fatal: false }).decode(att.content);
              if (mime.includes('text/html')) {
                htmlBody = decodedAtt;
              } else {
                textBody = decodedAtt;
              }
            }
          }
        }
      }

      // Fallback 2: Extract raw body after RFC822 header separator if both textBody and htmlBody are still empty
      if (!textBody && !htmlBody && rawText) {
        const sepMatch = rawText.match(/\r?\n\r?\n/);
        if (sepMatch && typeof sepMatch.index === 'number') {
          let rawBodyContent = rawText.slice(sepMatch.index + sepMatch[0].length).trim();
          if (/(?:=09|=3D|=\r?\n|=E2=80=8B)/i.test(rawBodyContent)) {
            rawBodyContent = decodeQuotedPrintable(rawBodyContent);
          }
          if (/<html|<body|<div|<table|<p|<a\s/i.test(rawBodyContent)) {
            htmlBody = rawBodyContent;
          } else {
            textBody = rawBodyContent;
          }
        }
      }

      const intro = (textBody || htmlBody.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().substring(0, 120);

      const hasParsedBody = !!(htmlBody || textBody);
      // Extract real file attachments (ignore inline text/html parts already used as body without a filename)
      const inboundAttachments = [];
      if (Array.isArray(parsedEmail.attachments)) {
        let totalInBytes = 0;
        for (const att of parsedEmail.attachments) {
          if (!att || !att.content) continue;
          if (inboundAttachments.length >= MAX_EMAIL_ATTACHMENTS_COUNT) break;
          const mime = String(att.mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
          const hasName = typeof att.filename === 'string' && att.filename.trim().length > 0;
          if (!hasName && (mime === 'text/plain' || mime === 'text/html')) continue;
          let bytes = null;
          if (att.content instanceof Uint8Array) {
            bytes = att.content;
          } else if (att.content instanceof ArrayBuffer) {
            bytes = new Uint8Array(att.content);
          } else if (typeof att.content === 'string') {
            bytes = new TextEncoder().encode(att.content);
          }
          if (!bytes || bytes.byteLength === 0) continue;
          if (totalInBytes + bytes.byteLength > MAX_INBOUND_ATTACHMENT_BYTES) continue;
          totalInBytes += bytes.byteLength;
          const attId = `att_${inboundAttachments.length + 1}_${Math.random().toString(36).slice(2, 8)}`;
          const safeName = sanitizeAttachmentFilename(att.filename || `attachment_${inboundAttachments.length + 1}`);
          inboundAttachments.push({
            id: attId,
            filename: safeName,
            contentType: mime || 'application/octet-stream',
            size: bytes.byteLength,
            bytes
          });
        }
      }
      const inboundAttMeta = inboundAttachments.map(({ id, filename, contentType, size }) => ({ id, filename, contentType, size }));

      const parsed = {
        id: msgId,
        subject,
        from: {
          name: fromObj.name || fromObj.address || 'Unknown',
          address: fromObj.address || fromObj.name || ''
        },
        to: toArr,
        cc: Array.isArray(parsedEmail.cc) ? parsedEmail.cc.filter(c => c && c.address).map(c => ({ name: c.name || '', address: c.address })) : [],
        createdAt: new Date().toISOString(),
        timestamp,
        intro: intro || '',
        text: textBody,
        html: htmlBody ? [htmlBody] : [],
        attachments: inboundAttMeta,
        hasAttachments: inboundAttMeta.length > 0,
        attachmentCount: inboundAttMeta.length,
        seen: false,
        raw: hasParsedBody ? '' : (rawText.length > 32000 ? rawText.slice(0, 32000) : rawText)
      };

      const metadata = {
        id: parsed.id,
        from: parsed.from,
        to: parsed.to,
        subject: parsed.subject.substring(0, 100),
        intro: parsed.intro.substring(0, 120),
        seen: false,
        hasAttachments: inboundAttMeta.length > 0,
        attachmentCount: inboundAttMeta.length,
        createdAt: parsed.createdAt,
        timestamp
      };

      // 1. Identify all recipient mailboxes for this email (To, CC, BCC, Envelope, Forwarded headers, Plus-Addressing, Aliases, Custom Domains)
      const targetRecipients = new Set();
      const customDomainCandidates = [];
      const addRecipientCandidate = (addr) => {
        const cl = extractCleanEmail(addr);
        if (!cl) return;
        if (cl.endsWith('@coveset.com') || cl.endsWith('@mailflux.online') || cl.endsWith('@freelancingaid.online')) {
          targetRecipients.add(cl);
          // Also resolve plus-addressing (e.g. user+tag@domain.com -> user@domain.com)
          const [localPart, domainPart] = cl.split('@');
          if (localPart && localPart.includes('+')) {
            const baseLocal = localPart.split('+')[0];
            if (baseLocal) targetRecipients.add(`${baseLocal}@${domainPart}`);
          }
        } else if (cl.includes('@')) {
          customDomainCandidates.push(cl);
        }
      };

      if (envelopeTo) addRecipientCandidate(envelopeTo);
      for (const list of [parsedEmail.to, parsedEmail.cc, parsedEmail.bcc]) {
        if (Array.isArray(list)) {
          list.forEach(t => addRecipientCandidate((t && (t.address || t.name)) || ''));
        }
      }
      for (const hdrName of ['to', 'cc', 'bcc', 'delivered-to', 'x-original-to', 'envelope-to', 'x-forwarded-to', 'resent-to']) {
        const hdrVal = message.headers.get(hdrName);
        if (hdrVal) {
          extractAllDomainEmails(hdrVal).forEach(addRecipientCandidate);
          const customMatches = hdrVal.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}/g) || [];
          customMatches.forEach(e => addRecipientCandidate(e));
        }
      }

      // 2. Verify recipient accounts exist (supports Hide-My-Email aliases & verified Business custom domains)
      const validRecipients = [];
      const aliasViaMap = new Map();
      const seenOwnerSet = new Set();
      const resolvedCandidates = [];

      if (env.MAIL_DB && customDomainCandidates.length > 0) {
        try {
          await ensureProToolsTables(env);
          const uniqueCustomDoms = Array.from(new Set(customDomainCandidates.map(e => e.split('@')[1]).filter(Boolean))).slice(0, 10);
          for (const cDom of uniqueCustomDoms) {
            const dRow = await env.MAIL_DB.prepare(
              "SELECT user_email FROM custom_domains WHERE domain = ? AND status IN ('verified', 'active') LIMIT 1"
            ).bind(cDom).first();
            if (dRow && dRow.user_email) {
              const matchedAddr = customDomainCandidates.find(e => e.endsWith(`@${cDom}`)) || cDom;
              resolvedCandidates.push({ owner: String(dRow.user_email).toLowerCase(), viaAlias: matchedAddr });
            }
          }
        } catch (cdErr) {}
      }

      for (const rcpt of targetRecipients) {
        resolvedCandidates.push({ owner: rcpt, viaAlias: null });
      }

      for (const cand of resolvedCandidates) {
        let rcpt = cand.owner;
        let viaAlias = cand.viaAlias;
        let accRaw = null;
        try {
          accRaw = await env.MAIL_KV.get(`acc:${rcpt}`);
        } catch (accErr) {}

        // If no direct mailbox matches, check Hide-My-Email email_aliases table
        if (!accRaw && env.MAIL_DB && !viaAlias) {
          try {
            await ensureProToolsTables(env);
            const aliasRow = await env.MAIL_DB.prepare(
              'SELECT id, user_email, enabled FROM email_aliases WHERE alias_address = ? LIMIT 1'
            ).bind(rcpt).first();
            if (aliasRow) {
              if (!aliasRow.enabled) {
                console.log(`⛔ Rejected inbound email for paused alias: ${rcpt}`);
                continue;
              }
              viaAlias = rcpt;
              rcpt = String(aliasRow.user_email || '').trim().toLowerCase();
              accRaw = await env.MAIL_KV.get(`acc:${rcpt}`);
              if (accRaw) {
                env.MAIL_DB.prepare('UPDATE email_aliases SET received_count = received_count + 1, updated_at = ? WHERE id = ?')
                  .bind(Date.now(), aliasRow.id).run().catch(() => {});
              }
            }
          } catch (alErr) {}
        }

        if (!accRaw) {
          console.log(`⛔ Rejected inbound email for nonexistent mailbox: ${cand.owner}`);
          continue;
        }
        try {
          const accObj = JSON.parse(accRaw);
          if (!accObj || accObj.disabled) {
            console.log(`⛔ Rejected inbound email for disabled mailbox: ${rcpt}`);
            continue;
          }
        } catch (parseAccErr) {
          continue;
        }
        if (seenOwnerSet.has(rcpt)) continue;

        // Check recipient's Sender Blocklist before accepting mail
        try {
          const blRaw = await env.MAIL_KV.get(`blocklist:${rcpt}`);
          if (blRaw) {
            const bl = JSON.parse(blRaw);
            const senderAddr = (parsed.from?.address || '').toLowerCase().trim();
            const senderDomain = senderAddr.includes('@') ? senderAddr.split('@')[1] : '';
            if (Array.isArray(bl) && senderAddr) {
              const isBlocked = bl.some(item => {
                const rule = String(item || '').toLowerCase().trim();
                if (!rule) return false;
                if (rule.startsWith('@')) {
                  return senderDomain === rule.slice(1);
                }
                if (rule.includes('@')) {
                  return senderAddr === rule;
                }
                return senderDomain === rule;
              });
              if (isBlocked) {
                console.log(`⛔ Blocked inbound email for ${rcpt} from ${senderAddr}`);
                continue;
              }
            }
          }
        } catch (blErr) {}

        seenOwnerSet.add(rcpt);
        if (viaAlias) aliasViaMap.set(rcpt, viaAlias);
        validRecipients.push(rcpt);
      }

      // If no active recipient mailbox matched, reject at SMTP layer and store nothing
      if (validRecipients.length === 0) {
        console.log(`⛔ Dropped inbound email (no valid recipient among: ${Array.from(targetRecipients).join(', ') || 'none'})`);
        try {
          if (typeof message.setReject === 'function') {
            message.setReject('Recipient address does not exist.');
          }
        } catch (rejErr) {}
        return;
      }

      // 3. Store email body and private attachments in R2 (10GB free tier when MAIL_R2 is bound) or D1 SQL messages table
      let storedBodyInR2 = false;
      if (env.MAIL_R2) {
        try {
          for (const att of inboundAttachments) {
            await env.MAIL_R2.put(`attachments/${msgId}/${att.id}`, att.bytes, {
              httpMetadata: { contentType: getSafeDownloadMime(att.contentType) },
              customMetadata: { filename: att.filename }
            });
          }
          await env.MAIL_R2.put(`bodies/${msgId}.json`, JSON.stringify({
            text: parsed.text || '',
            html: parsed.html || [],
            cc: parsed.cc || [],
            attachments: inboundAttMeta
          }), { httpMetadata: { contentType: 'application/json' } });
          storedBodyInR2 = true;
        } catch (r2Err) {
          console.warn('R2 body/attachment put notice:', r2Err);
        }
      }

      let storedInD1 = false;
      for (const rcpt of validRecipients) {

        if (env.MAIL_DB) {
          try {
            await env.MAIL_DB.prepare(
              'INSERT OR REPLACE INTO messages (id, recipient, folder, from_json, to_json, subject, intro, text_body, html_json, raw_mime, seen, created_at, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
            ).bind(
              msgId,
              rcpt,
              'inbox',
              JSON.stringify(parsed.from),
              JSON.stringify(parsed.to),
              metadata.subject,
              metadata.intro,
              storedBodyInR2 ? '' : (parsed.text || ''),
              storedBodyInR2 ? '[]' : JSON.stringify(parsed.html || []),
              parsed.raw || '',
              parsed.createdAt,
              timestamp
            ).run();
            storedInD1 = true;
          } catch (d1Err) {
            console.warn('D1 message insert notice:', d1Err);
          }
        }

        // Only write fallback body:* to KV if D1 insert failed or D1 is unavailable
        if (!storedInD1 && !storedBodyInR2) {
          try {
            await env.MAIL_KV.put(`body:${msgId}`, JSON.stringify({ ...parsed, raw: '' }), { expirationTtl: 86400 * 60 });
          } catch (bodyErr) {}
        }

        // Merge with authoritative inbox
        const inboxKey = `inbox:${rcpt}`;
        const currentInbox = await getAuthoritativeInbox(env, rcpt);
        const rcptMeta = aliasViaMap.has(rcpt) ? { ...metadata, viaAlias: aliasViaMap.get(rcpt) } : metadata;
        const updatedInbox = [rcptMeta, ...currentInbox.filter(m => m.id !== msgId)]
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, 1000);
        await env.MAIL_KV.put(inboxKey, JSON.stringify(updatedInbox));
        console.log(`✅ Stored message for ${rcpt}: "${parsed.subject}" (ID: ${msgId})`);

        // Automatically sync updated inbox to Google Drive in background
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(syncMailboxToGoogleDriveServer(env, rcpt).catch(e => console.warn('Inbound Drive sync notice:', e)));
        } else {
          await syncMailboxToGoogleDriveServer(env, rcpt).catch(() => {});
        }
      }

    } catch(err) {
      console.error('❌ Error processing inbound email:', err.message);
    }
  },

  // -------------------------------------------------------------
  // 2. HTTP REST API HANDLER
  // -------------------------------------------------------------
  async fetch(request, rawEnv, ctx) {
    const env = createSmartEnv(rawEnv);
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    _currentRequestOrigin = request.headers.get('origin') || '';

    // CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(_currentRequestOrigin) });
    }

    // Redirect legacy web host (mailflux.online) & www.coveset.com -> coveset.com (301)
    // Keep /api/* unredirected so existing API clients/CORS calls never break
    const reqHost = (url.hostname || '').toLowerCase();
    const isApiRequest = url.pathname.startsWith('/api/') || url.pathname === '/api';
    if (
      !isApiRequest &&
      (method === 'GET' || method === 'HEAD') &&
      (reqHost === 'mailflux.online' || reqHost === 'www.mailflux.online' || reqHost === 'www.coveset.com')
    ) {
      return Response.redirect(`https://coveset.com${url.pathname}${url.search}`, 301);
    }

    // Serve SPA index.html for clean frontend routes (/u/<id>/inbox, /signin, /create, etc.)
    if (
      rawEnv.ASSETS &&
      method === 'GET' &&
      !url.pathname.startsWith('/api/') &&
      url.pathname !== '/api' &&
      /^\/(?:u\/[a-z0-9_-]+(?:\/(?:inbox|sent|drafts|trash|settings)(?:\/[a-z0-9_-]+)?)?|signin|login|create|signup)\/?$/i.test(url.pathname)
    ) {
      return rawEnv.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers }));
    }

    let pathname = url.pathname;
    if (pathname.startsWith('/api/')) {
      pathname = pathname.substring(4);
    } else if (pathname === '/api') {
      pathname = '/';
    }

    try {
      // Health / Status
      if (pathname === '/' || pathname === '/health') {
        return jsonResponse({
          success: true,
          status: 'Coveset Multi-Domain Edge Mail Service Active',
          domains: ALLOWED_DOMAINS
        });
      }

      // 0. Paddle Billing Webhook (HMAC-SHA256 verified, server-to-server)
      if (pathname === '/webhooks/paddle' && method === 'POST') {
        const secret = env.PADDLE_WEBHOOK_SECRET || '';
        if (!secret) {
          return jsonResponse({ success: false, error: 'Webhook secret not configured.' }, 503);
        }
        const rawBody = await request.text();
        const sigHeader = request.headers.get('paddle-signature') || request.headers.get('Paddle-Signature') || '';
        const sigCheck = await verifyPaddleWebhookSignature(rawBody, sigHeader, secret);
        if (!sigCheck.ok) {
          return jsonResponse({ success: false, error: 'Invalid webhook signature.' }, 401);
        }
        let evt = null;
        try { evt = JSON.parse(rawBody); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid webhook JSON.' }, 400);
        }
        const eventType = String(evt?.event_type || '');
        const data = evt?.data || {};
        if (!env.MAIL_DB) {
          return jsonResponse({ success: false, error: 'Database unavailable.' }, 500);
        }
        await ensureSubscriptionsTable(env);

        const subId = eventType.startsWith('subscription.')
          ? String(data.id || '')
          : String(data.subscription_id || '');
        const custId = data.customer_id ? String(data.customer_id) : null;
        const firstItem = Array.isArray(data.items) && data.items[0] ? data.items[0] : null;
        const priceId = firstItem?.price?.id ? String(firstItem.price.id) : (firstItem?.price_id ? String(firstItem.price_id) : null);
        const rawCustomEmail = data?.custom_data?.accountEmail || data?.custom_data?.email || '';
        let userEmail = String(rawCustomEmail || '').trim().toLowerCase();

        // Fallback lookup by subscription_id or customer_id on renewal/update/cancel events
        if (!userEmail && (subId || custId)) {
          try {
            const existing = subId
              ? await env.MAIL_DB.prepare('SELECT user_email FROM subscriptions WHERE paddle_subscription_id = ? LIMIT 1').bind(subId).first()
              : await env.MAIL_DB.prepare('SELECT user_email FROM subscriptions WHERE paddle_customer_id = ? LIMIT 1').bind(custId).first();
            if (existing && existing.user_email) userEmail = String(existing.user_email).trim().toLowerCase();
          } catch (e) {}
        }

        if (userEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail) && isAllowedAddress(userEmail)) {
          // Verify target mailbox actually exists in KV and is not disabled
          let accountExists = false;
          try {
            const rawAcc = await env.MAIL_KV.get(`acc:${userEmail}`);
            if (rawAcc) {
              const parsedAcc = JSON.parse(rawAcc);
              accountExists = Boolean(parsedAcc && !parsedAcc.disabled);
            }
          } catch (e) {}

          if (accountExists) {
            const periodEnd = data?.current_billing_period?.ends_at || null;
            const hasValidBizPrice = Boolean(priceId && PADDLE_BUSINESS_PRICE_IDS.has(priceId));
            const hasValidProPrice = Boolean(priceId && PADDLE_PRO_PRICE_IDS.has(priceId));
            const matchedPlan = hasValidBizPrice ? 'business' : (hasValidProPrice ? 'pro' : null);
            let status = null;
            let plan = null;
            if (eventType === 'subscription.created' || eventType === 'subscription.activated' || eventType === 'subscription.updated' || eventType === 'subscription.resumed') {
              status = String(data.status || '').toLowerCase();
              if (status) {
                plan = (PADDLE_ACTIVE_STATUSES.has(status) && matchedPlan) ? matchedPlan : 'free';
              }
            } else if (eventType === 'subscription.paused') {
              status = 'paused';
              plan = 'free';
            } else if (eventType === 'subscription.canceled') {
              status = 'canceled';
              plan = 'free';
            } else if (eventType === 'transaction.completed') {
              const txStatus = String(data.status || '').toLowerCase();
              if ((txStatus === 'completed' || txStatus === 'paid') && matchedPlan && subId) {
                status = 'active';
                plan = matchedPlan;
              }
            }
            if (status && plan) {
              // Prevent a different Paddle customer from hijacking or canceling an active Pro/Business account
              let allowWrite = true;
              try {
                const currentRow = await env.MAIL_DB.prepare(
                  'SELECT paddle_customer_id, plan, status FROM subscriptions WHERE user_email = ? LIMIT 1'
                ).bind(userEmail).first();
                if (
                  currentRow &&
                  isPaidPlan(String(currentRow.plan || '').toLowerCase()) &&
                  PADDLE_ACTIVE_STATUSES.has(String(currentRow.status || '').toLowerCase()) &&
                  currentRow.paddle_customer_id &&
                  custId &&
                  String(currentRow.paddle_customer_id) !== custId
                ) {
                  allowWrite = false;
                  console.warn('Blocked cross-customer subscription overwrite attempt', { userEmail, eventType });
                }
              } catch (e) {}

              if (allowWrite) {
                await env.MAIL_DB.prepare(`
                  INSERT INTO subscriptions (user_email, paddle_customer_id, paddle_subscription_id, price_id, plan, status, current_period_end, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(user_email) DO UPDATE SET
                    paddle_customer_id = COALESCE(excluded.paddle_customer_id, subscriptions.paddle_customer_id),
                    paddle_subscription_id = COALESCE(NULLIF(excluded.paddle_subscription_id, ''), subscriptions.paddle_subscription_id),
                    price_id = COALESCE(excluded.price_id, subscriptions.price_id),
                    plan = excluded.plan,
                    status = excluded.status,
                    current_period_end = COALESCE(excluded.current_period_end, subscriptions.current_period_end),
                    updated_at = excluded.updated_at
                `).bind(userEmail, custId, subId || null, priceId, plan, status, periodEnd, Date.now()).run();
              }
            }
          }
        }
        return jsonResponse({ success: true, received: true, eventType });
      }

      // 1. Domains endpoint (new accounts strictly on coveset.com; legacy mailflux.online & freelancingaid.online still log in)
      if (pathname === '/domains' && method === 'GET') {
        return jsonResponse({
          success: true,
          domains: [
            {
              id: 'domain_1',
              domain: 'coveset.com',
              isActive: true,
              isPrivate: false,
              createdAt: '2026-12-30T00:00:00Z'
            }
          ],
          activeDomain: 'coveset.com',
          lastUpdated: new Date().toISOString()
        });
      }

      // 2. Create Account
      if (pathname === '/create-account' && method === 'POST') {
        const clientIp = request.headers.get('cf-connecting-ip') || 'unknown';
        const signupLimit = await checkRateLimit(env.MAIL_KV, `rl:signup:ip:${clientIp}`, 10, 60 * 60 * 1000);
        if (!signupLimit.allowed) {
          return jsonResponse({ success: false, error: `Too many account creations. Please try again in ${signupLimit.retryAfterSec}s.` }, 429);
        }

        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request body' }, 400);
        }

        // Silent honeypot check for automated bots
        if (body.website && typeof body.website === 'string' && body.website.trim().length > 0) {
          return jsonResponse({ success: false, error: 'Request rejected.' }, 400);
        }

        // Cloudflare Turnstile server-side verification
        const tsCheck = await verifyTurnstileToken(env, body['cf-turnstile-response'] || body.turnstileToken || '', 'signup', clientIp);
        if (!tsCheck.ok) {
          return jsonResponse({ success: false, error: tsCheck.error }, 403);
        }

        const { username, domain, password, confirmPassword, recoveryEmail, fullName } = body;
        if (!username || typeof username !== 'string' || !username.trim()) {
          return jsonResponse({ success: false, error: 'Username is required. Random email creation is disabled.' }, 400);
        }

        if (!password || typeof password !== 'string' || !password.trim()) {
          return jsonResponse({ success: false, error: 'Password is required. Password ছাড়া একাউন্ট তৈরি করা যাবে না।' }, 400);
        }

        if (confirmPassword !== undefined && password.trim() !== String(confirmPassword).trim()) {
          return jsonResponse({ success: false, error: 'Passwords do not match. Please enter the same password twice.' }, 400);
        }

        const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        if (cleanUsername.length < 3) {
          return jsonResponse({ success: false, error: 'Username must be at least 3 characters long.' }, 400);
        }

        if (RESERVED_USERNAMES.has(cleanUsername)) {
          return jsonResponse({
            success: false,
            error: 'This username is reserved and cannot be registered. Please choose a different username.'
          }, 403);
        }

        if (isBlockedUsername(cleanUsername)) {
          return jsonResponse({
            success: false,
            error: 'This username is not allowed. Please choose a different username.'
          }, 403);
        }

        if (password.length < 8) {
          return jsonResponse({ success: false, error: 'Password must be at least 8 characters long.' }, 400);
        }

        // Validate domain against SIGNUP_DOMAINS (new accounts strictly on coveset.com)
        let chosenDomain = (domain || '').trim().toLowerCase();
        if (!chosenDomain) {
          chosenDomain = SIGNUP_DOMAINS[0];
        } else if (!SIGNUP_DOMAINS.includes(chosenDomain)) {
          return jsonResponse({
            success: false,
            error: 'New accounts can only be created on @coveset.com. Existing @mailflux.online and @freelancingaid.online accounts can still sign in.'
          }, 403);
        }

        let cleanRecovery = null;
        if (recoveryEmail && typeof recoveryEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail.trim())) {
          cleanRecovery = recoveryEmail.trim().toLowerCase();
        }

        const address = `${cleanUsername}@${chosenDomain}`.toLowerCase();
        const accountKey = `acc:${address}`;
        const existing = await env.MAIL_KV.get(accountKey);

        // Strictly reject duplicate registration on coveset.com (legacy mailflux.online/freelancingaid.online usernames are free to reuse on coveset.com)
        if (existing) {
          return jsonResponse({
            success: false,
            error: 'An account with this username already exists on @coveset.com. Please use Sign in instead.'
          }, 409);
        }

        const passHash = await hashPassword(password.trim());

        let cleanFullName = null;
        if (fullName && typeof fullName === 'string') {
          const trimmedName = fullName.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
          if (trimmedName) cleanFullName = trimmedName;
        }

        function generateMailboxId() {
          const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
          const bytes = new Uint8Array(10);
          crypto.getRandomValues(bytes);
          let out = '';
          for (let i = 0; i < bytes.length; i++) out += chars[bytes[i] % chars.length];
          return out;
        }

        const accountRecord = {
          id: address,
          mailboxId: generateMailboxId(),
          address,
          fullName: cleanFullName,
          passwordHash: passHash,
          recoveryEmail: cleanRecovery || null,
          createdIp: request.headers.get('cf-connecting-ip') || 'unknown',
          createdCountry: (request.cf && request.cf.country) || 'unknown',
          createdAt: new Date().toISOString()
        };
        await env.MAIL_KV.put(accountKey, JSON.stringify(accountRecord));

        // Defense-in-depth: wipe any stale orphaned inbox/sent/message rows from before this account existed
        try {
          await Promise.all([
            env.MAIL_KV.delete(`inbox:${address}`),
            env.MAIL_KV.delete(`sent:${address}`),
            env.MAIL_KV.delete(`trash:${address}`),
            env.MAIL_KV.delete(`drafts:${address}`),
            env.MAIL_KV.delete(`deleted:${address}`)
          ]);
          if (env.MAIL_DB) {
            await env.MAIL_DB.prepare('DELETE FROM messages WHERE recipient = ?').bind(address).run();
          }
        } catch (cleanErr) {
          console.warn('New account pre-existing cleanup notice:', cleanErr);
        }

        const sid = await createServerSession(env, address);
        const vault = addSessionToVault(readVaultCookie(request), address, sid);
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${address}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;

        return jsonResponse({
          success: true,
          account: buildPublicAccount(address, accountRecord, gdriveData)
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(vault) });
      }

      // 3. Login
      if (pathname === '/login' && method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request body' }, 400);
        }

        const { address, password } = body;
        if (!address || !address.trim() || !password || !password.trim()) {
          return jsonResponse({ success: false, error: 'Email and password are required.' }, 400);
        }

        const cleanAddress = address.trim().toLowerCase();
        if (!isAllowedAddress(cleanAddress)) {
          return jsonResponse({ success: false, error: 'Unsupported email domain. Please use an official MailFlux domain.' }, 403);
        }

        const accountKey = `acc:${cleanAddress}`;
        const existing = await env.MAIL_KV.get(accountKey);

        if (!existing) {
          return jsonResponse({ success: false, error: 'Invalid email or password. Account not found.' }, 401);
        }

        const passHash = await hashPassword(password.trim());
        const acc = JSON.parse(existing);
        if (!timingSafeEqualStr(acc.passwordHash, passHash)) {
          return jsonResponse({ success: false, error: 'Invalid email or password. Password সঠিক নয় অথবা একাউন্টটি পাওয়া যায়নি।' }, 401);
        }

        const sid = await createServerSession(env, cleanAddress);
        const vault = addSessionToVault(readVaultCookie(request), cleanAddress, sid);
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${cleanAddress}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;
        const currentAcc = existing ? JSON.parse(existing) : null;
        if (currentAcc && !currentAcc.mailboxId) {
          const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
          const bytes = new Uint8Array(10);
          crypto.getRandomValues(bytes);
          let genId = '';
          for (let i = 0; i < bytes.length; i++) genId += chars[bytes[i] % chars.length];
          currentAcc.mailboxId = genId;
          await env.MAIL_KV.put(accountKey, JSON.stringify(currentAcc));
        }

        return jsonResponse({
          success: true,
          account: buildPublicAccount(cleanAddress, currentAcc, gdriveData)
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(vault) });
      }

      // Helper to mask email (e.g. tamim.hasan2005@gmail.com -> t***5@gmail.com)
      function maskEmail(email) {
        if (!email || !email.includes('@')) return 'Linked Account';
        const [user, domain] = email.split('@');
        if (user.length <= 2) return `${user[0]}***@${domain}`;
        return `${user[0]}***${user[user.length - 1]}@${domain}`;
      }

      // 3A. Password Recovery - Check Recovery Info
      if (pathname === '/auth/recovery-info' && method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const { address } = body;
        if (!address || !address.trim()) {
          return jsonResponse({ success: false, error: 'Mailbox address is required.' }, 400);
        }

        const otpTs = await verifyTurnstileToken(env, body['cf-turnstile-response'] || body.turnstileToken || '', 'recovery_otp', otpIp);
        if (!otpTs.ok) {
          return jsonResponse({ success: false, error: otpTs.error }, 403);
        }

        const cleanAddress = address.trim().toLowerCase();
        const accountKey = `acc:${cleanAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);

        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Mailbox not found. এই নামে কোনো মেইলবক্স নেই।' }, 404);
        }

        // Find linked recovery email (from Google Drive link or account record)
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${cleanAddress}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;
        const accData = JSON.parse(accRaw);

        const recoveryEmail = (accData && accData.recoveryEmail) ? accData.recoveryEmail : ((gdriveData && gdriveData.driveEmail) ? gdriveData.driveEmail : null);

        if (!recoveryEmail) {
          return jsonResponse({
            success: false,
            error: 'এই মেইলবক্সের সাথে কোনো Google Account বা Recovery Email লিংক করা নেই।'
          }, 400);
        }

        return jsonResponse({
          success: true,
          address: cleanAddress,
          maskedEmail: maskEmail(recoveryEmail),
          hasGoogleLink: !!(gdriveData && gdriveData.driveEmail)
        });
      }

      // 3B. Password Recovery - Send 6-Digit OTP via Brevo
      if (pathname === '/auth/send-recovery-otp' && method === 'POST') {
        const otpIp = request.headers.get('cf-connecting-ip') || 'unknown';
        const otpLimit = await checkRateLimit(env.MAIL_KV, `rl:otp:ip:${otpIp}`, 5, 15 * 60 * 1000);
        if (!otpLimit.allowed) {
          return jsonResponse({ success: false, error: `Too many OTP requests. Please try again in ${otpLimit.retryAfterSec}s.` }, 429);
        }

        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const { address } = body;
        if (!address || !address.trim()) {
          return jsonResponse({ success: false, error: 'Mailbox address is required.' }, 400);
        }

        const otpTs = await verifyTurnstileToken(env, body['cf-turnstile-response'] || body.turnstileToken || '', 'recovery_otp', otpIp);
        if (!otpTs.ok) {
          return jsonResponse({ success: false, error: otpTs.error }, 403);
        }

        const cleanAddress = address.trim().toLowerCase();
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${cleanAddress}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;
        const accRaw = await env.MAIL_KV.get(`acc:${cleanAddress}`);
        const accData = accRaw ? JSON.parse(accRaw) : null;

        const recoveryEmail = (accData && accData.recoveryEmail) ? accData.recoveryEmail : ((gdriveData && gdriveData.driveEmail) ? gdriveData.driveEmail : null);

        if (!recoveryEmail) {
          return jsonResponse({ success: false, error: 'No recovery email found for this mailbox.' }, 400);
        }

        // Generate 6-digit OTP code (expires in 10 minutes)
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        await env.MAIL_KV.put(`otp:${cleanAddress}`, otpCode, { expirationTtl: 600 });

        // Send OTP via native Cloudflare Email Sending (fallback to Brevo)
        try {
          const emailHtml = `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #0b0f19; color: #ffffff; border-radius: 16px; border: 1px solid rgba(255,255,255,0.1);">
              <div style="text-align: center; margin-bottom: 24px;">
                <h1 style="font-size: 24px; font-weight: 800; margin: 0; color: #60a5fa;">Coveset</h1>
                <p style="font-size: 13px; color: #94a3b8; margin-top: 4px;">Password Recovery Request</p>
              </div>
              <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                <p style="font-size: 14px; color: #cbd5e1; margin-top: 0;">Use the verification code below to reset your password for <strong>${cleanAddress}</strong>:</p>
                <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #60a5fa; margin: 18px 0; font-family: monospace;">${otpCode}</div>
                <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">This code will expire in 10 minutes. If you did not request this, please ignore this email.</p>
              </div>
              <p style="font-size: 12px; color: #475569; text-align: center; margin: 0;">Coveset Cloud Mailbox &bull; Security Center</p>
            </div>
          `;

          let otpSent = false;
          if (env.EMAIL && typeof env.EMAIL.send === 'function') {
            try {
              await env.EMAIL.send({
                from: { email: 'security@coveset.com', name: 'Coveset Security' },
                to: recoveryEmail.trim(),
                subject: `Coveset Reset Code: ${otpCode}`,
                text: `Your Coveset password reset code for ${cleanAddress} is: ${otpCode}\n\nThis code expires in 10 minutes.`,
                html: emailHtml
              });
              otpSent = true;
            } catch (cfOtpErr) {
              console.warn('CF Email OTP failed, trying Brevo:', cfOtpErr && cfOtpErr.message);
            }
          }

          if (!otpSent && env.BREVO_API_KEY) {
            const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
              method: 'POST',
              headers: {
                'api-key': env.BREVO_API_KEY,
                'content-type': 'application/json',
                'accept': 'application/json'
              },
              body: JSON.stringify({
                sender: { name: 'Coveset Security', email: env.BREVO_SENDER_EMAIL || 'noreply@coveset.com' },
                to: [{ email: recoveryEmail.trim() }],
                subject: `Coveset Reset Code: ${otpCode}`,
                htmlContent: emailHtml
              })
            });

            if (!brevoRes.ok) {
              console.warn('Brevo OTP send failed:', await brevoRes.text());
            }
          }
        } catch(mailErr) {
          console.error('Failed to send OTP email:', mailErr);
        }

        return jsonResponse({
          success: true,
          message: `Verification code sent to ${maskEmail(recoveryEmail)}`,
          maskedEmail: maskEmail(recoveryEmail)
        });
      }

      // 3C. Password Recovery - Verify & Reset Password
      if (pathname === '/auth/reset-password' && method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const { address, newPassword, method: resetMethod, otp, googleToken } = body;
        if (!address || !address.trim() || !newPassword || newPassword.trim().length < 8) {
          return jsonResponse({ success: false, error: 'Valid mailbox address and new password (min 8 characters) are required.' }, 400);
        }

        const cleanAddress = address.trim().toLowerCase();
        const accountKey = `acc:${cleanAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Mailbox not found.' }, 404);
        }

        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${cleanAddress}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;
        const accData = JSON.parse(accRaw);
        const recoveryEmail = (accData && accData.recoveryEmail) ? accData.recoveryEmail : ((gdriveData && gdriveData.driveEmail) ? gdriveData.driveEmail : '');

        let isVerified = false;

        // Method 1: Google OAuth Token Verification
        if (resetMethod === 'google' && googleToken) {
          try {
            const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { 'Authorization': `Bearer ${googleToken}` }
            });
            if (userRes.ok) {
              const uProfile = await userRes.json();
              if (uProfile && uProfile.email) {
                const googleEmail = uProfile.email.toLowerCase();
                if ((recoveryEmail && googleEmail === recoveryEmail.toLowerCase()) ||
                    (gdriveData && gdriveData.driveEmail && googleEmail === gdriveData.driveEmail.toLowerCase())) {
                  isVerified = true;
                }
              }
            }
          } catch(e) {
            console.warn('Google verify error:', e);
          }
        }

        // Method 2: OTP Verification
        if (resetMethod === 'otp' && otp) {
          const storedOtp = await env.MAIL_KV.get(`otp:${cleanAddress}`);
          if (storedOtp && storedOtp.trim() === otp.trim()) {
            isVerified = true;
            await env.MAIL_KV.delete(`otp:${cleanAddress}`);
          }
        }

        if (!isVerified) {
          return jsonResponse({ success: false, error: 'Verification failed. OTP সঠিক নয় অথবা Google Account টি মেলেনি।' }, 401);
        }

        // Verification successful: Update password hash & revoke all previous sessions
        const newPassHash = await hashPassword(newPassword.trim());
        accData.passwordHash = newPassHash;
        accData.passwordChangedAt = Date.now();
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));

        const sid = await createServerSession(env, cleanAddress);
        const vault = addSessionToVault(readVaultCookie(request), cleanAddress, sid);

        return jsonResponse({
          success: true,
          message: 'Password successfully changed! আপনার পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।',
          account: buildPublicAccount(cleanAddress, accData, gdriveData)
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(vault) });
      }

      // Authenticate via HttpOnly __Host-coveset_vault cookie first (CSRF-checked), fallback to legacy Bearer token
      const vaultState = readVaultCookie(request);
      let authenticatedAddress = '';
      let activeSessionId = '';
      let authenticatedViaCookie = false;

      if (vaultState.a && vaultState.s && vaultState.s[vaultState.a]) {
        const candidateSid = vaultState.s[vaultState.a];
        const resolved = await resolveSessionById(env, candidateSid);
        if (resolved) {
          authenticatedAddress = resolved.address;
          activeSessionId = candidateSid;
          authenticatedViaCookie = true;
        }
      }

      if (!authenticatedAddress) {
        const authHeader = request.headers.get('authorization') || '';
        if (authHeader.startsWith('Bearer ')) {
          try {
            const decodedToken = atob(authHeader.replace('Bearer ', '').trim());
            const parts = decodedToken.split(':');
            const candidateAddr = parts[0] ? parts[0].trim().toLowerCase() : '';
            const candidateHash = parts[1] ? parts[1].trim() : '';
            if (candidateAddr && candidateHash && isAllowedAddress(candidateAddr)) {
              const rawAcc = await env.MAIL_KV.get(`acc:${candidateAddr}`);
              if (rawAcc) {
                const accObj = JSON.parse(rawAcc);
                if (accObj && accObj.passwordHash && !accObj.disabled && timingSafeEqualStr(accObj.passwordHash, candidateHash)) {
                  authenticatedAddress = candidateAddr;
                }
              }
            }
          } catch(e) {}
        }
      }

      // CSRF Origin guard for cookie-authenticated state-changing requests
      const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
      if (authenticatedViaCookie && isMutating) {
        const reqOrigin = request.headers.get('origin') || '';
        if (reqOrigin && !ALLOWED_CORS_ORIGINS.has(reqOrigin)) {
          return jsonResponse({ success: false, error: 'Cross-origin request denied.' }, 403);
        }
      }

      // 3D. Auth Session Inspection (+ seamless one-time Bearer -> HttpOnly Cookie migration)
      if (pathname === '/auth/me' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: true, authenticated: false, account: null, savedAccounts: [] });
        }
        let nextVault = { a: vaultState.a, s: { ...vaultState.s } };
        let setCookieHdr = {};
        if (!authenticatedViaCookie) {
          const newSid = await createServerSession(env, authenticatedAddress);
          nextVault = addSessionToVault(nextVault, authenticatedAddress, newSid);
          setCookieHdr = { 'Set-Cookie': buildVaultCookieHeader(nextVault) };
        }
        const rawActiveAcc = await env.MAIL_KV.get(`acc:${authenticatedAddress}`);
        const activeAcc = rawActiveAcc ? JSON.parse(rawActiveAcc) : null;
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${authenticatedAddress}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;

        const savedAccounts = [];
        for (const [addr, sid] of Object.entries(nextVault.s || {})) {
          const r = await resolveSessionById(env, sid);
          if (r) {
            savedAccounts.push({
              address: r.address,
              mailboxId: r.acc.mailboxId || null,
              fullName: r.acc.fullName || null,
              avatarUrl: r.acc.avatarUrl || null,
              recoveryEmail: r.acc.recoveryEmail || null
            });
          }
        }
        const billing = await getAccountBilling(env, authenticatedAddress);
        const pubAcc = buildPublicAccount(authenticatedAddress, activeAcc, gdriveData);
        pubAcc.plan = billing.plan;
        pubAcc.billing = billing;
        return jsonResponse({
          success: true,
          authenticated: true,
          account: pubAcc,
          savedAccounts
        }, 200, setCookieHdr);
      }

      // 3D-2. Billing Status (authenticated)
      if (pathname === '/billing/status' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        }
        const billing = await getAccountBilling(env, authenticatedAddress);
        return jsonResponse({ success: true, billing });
      }

      // 3E. Logout (revokes server session & removes from HttpOnly vault cookie)
      if (pathname === '/auth/logout' && method === 'POST') {
        const nextS = { ...vaultState.s };
        if (activeSessionId) {
          await env.MAIL_KV.delete(`sess:${activeSessionId}`).catch(() => {});
        }
        if (authenticatedAddress && nextS[authenticatedAddress]) {
          await env.MAIL_KV.delete(`sess:${nextS[authenticatedAddress]}`).catch(() => {});
          delete nextS[authenticatedAddress];
        }
        if (vaultState.a && nextS[vaultState.a]) {
          await env.MAIL_KV.delete(`sess:${nextS[vaultState.a]}`).catch(() => {});
          delete nextS[vaultState.a];
        }
        const remainingKeys = Object.keys(nextS);
        const nextVault = { a: remainingKeys[0] || '', s: nextS };
        return jsonResponse({ success: true, message: 'Signed out.' }, 200, {
          'Set-Cookie': buildVaultCookieHeader(nextVault)
        });
      }

      // 3F. Switch active mailbox inside HttpOnly session vault (zero JS tokens!)
      if (pathname === '/auth/switch' && method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }
        const targetAddr = String(body.address || '').trim().toLowerCase();
        const targetSid = vaultState.s && vaultState.s[targetAddr];
        const resolved = await resolveSessionById(env, targetSid);
        if (!resolved) {
          return jsonResponse({ success: false, error: 'Session expired. Please enter your password to switch.' }, 401);
        }
        const nextVault = { a: resolved.address, s: { ...vaultState.s } };
        const gdriveRaw = await env.MAIL_KV.get(`gdrive:${resolved.address}`);
        const gdriveData = gdriveRaw ? JSON.parse(gdriveRaw) : null;
        return jsonResponse({
          success: true,
          account: buildPublicAccount(resolved.address, resolved.acc, gdriveData)
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(nextVault) });
      }

      // 3G. Remove a saved account from HttpOnly session vault & revoke its session
      if (pathname === '/auth/remove-saved' && method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }
        const targetAddr = String(body.address || '').trim().toLowerCase();
        const nextS = { ...vaultState.s };
        if (nextS[targetAddr]) {
          await env.MAIL_KV.delete(`sess:${nextS[targetAddr]}`).catch(() => {});
          delete nextS[targetAddr];
        }
        const remainingKeys = Object.keys(nextS);
        const nextActive = (vaultState.a && nextS[vaultState.a]) ? vaultState.a : (remainingKeys[0] || '');
        const nextVault = { a: nextActive, s: nextS };
        return jsonResponse({ success: true }, 200, {
          'Set-Cookie': buildVaultCookieHeader(nextVault)
        });
      }

      // 4. Messages (List) - Authoritative Zero-Loss Index + Atomic Per-Message Merge
      if (pathname === '/messages' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please login.' }, 401);
        }

        const messages = await getAuthoritativeInbox(env, authenticatedAddress);

        // Background auto-sync to Google Drive if message count changed
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil((async () => {
            try {
              const rawGd = await env.MAIL_KV.get(`gdrive:${authenticatedAddress}`);
              if (rawGd) {
                const gd = JSON.parse(rawGd);
                if (gd.lastSyncedCount !== messages.length) {
                  await syncMailboxToGoogleDriveServer(env, authenticatedAddress);
                }
              }
            } catch (e) {}
          })());
        }

        return jsonResponse({
          success: true,
          messages,
          total: messages.length
        });
      }

      // 5. Message by ID (GET / PATCH / DELETE) - Direct key lookup
      const msgMatch = pathname.match(/^\/messages\/([^/?]+)$/);
      if (msgMatch) {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        const id = msgMatch[1];
        const bodyKey = `body:${id}`;

        if (method === 'GET') {
          let message = null;
          if (env.MAIL_DB) {
            try {
              const row = await env.MAIL_DB.prepare('SELECT * FROM messages WHERE id = ? LIMIT 1').bind(id).first();
              if (row && row.id) {
                if (row.recipient && row.recipient.toLowerCase() !== authenticatedAddress) {
                  return jsonResponse({ success: false, error: 'Message content not found' }, 404);
                }
                message = {
                  id: row.id,
                  subject: row.subject || '(No Subject)',
                  from: JSON.parse(row.from_json || '{}'),
                  to: JSON.parse(row.to_json || '[]'),
                  createdAt: row.created_at,
                  timestamp: row.timestamp,
                  intro: row.intro || '',
                  text: row.text_body || '',
                  html: JSON.parse(row.html_json || '[]'),
                  seen: !!row.seen,
                  raw: row.raw_mime || ''
                };
              }
            } catch (e) {}
          }
          if (!message) {
            const rawMsg = await env.MAIL_KV.get(bodyKey);
            if (!rawMsg) return jsonResponse({ success: false, error: 'Message content not found' }, 404);
            message = JSON.parse(rawMsg);
          }

          // Hydrate body & attachment metadata from R2 (10GB private storage) if MAIL_R2 is bound
          if (env.MAIL_R2) {
            try {
              const r2Obj = await env.MAIL_R2.get(`bodies/${id}.json`);
              if (r2Obj) {
                const r2Body = await r2Obj.json();
                if ((!message.html || message.html.length === 0) && r2Body.html) message.html = r2Body.html;
                if (!message.text && r2Body.text) message.text = r2Body.text;
                if (Array.isArray(r2Body.cc) && r2Body.cc.length > 0) message.cc = r2Body.cc;
                if (Array.isArray(r2Body.bcc) && r2Body.bcc.length > 0) message.bcc = r2Body.bcc;
                if (Array.isArray(r2Body.attachments) && r2Body.attachments.length > 0) {
                  const isSentMsg = String(id).startsWith('sent_') || message.isSent;
                  const msgTs = Number(message.timestamp) || (message.createdAt ? new Date(message.createdAt).getTime() : Date.now());
                  const expMs = r2Body.attachmentsExpiresAt ? new Date(r2Body.attachmentsExpiresAt).getTime() : (msgTs + SENT_ATTACHMENT_RETENTION_MS);
                  if (isSentMsg && Date.now() >= expMs) {
                    await deleteMessageAttachmentsR2(env, id);
                    await env.MAIL_R2.put(`bodies/${id}.json`, JSON.stringify({
                      ...r2Body,
                      attachments: [],
                      attachmentsExpired: true
                    }), { httpMetadata: { contentType: 'application/json' } }).catch(() => {});
                    message.attachments = [];
                    message.hasAttachments = false;
                    message.attachmentCount = 0;
                    message.attachmentsExpired = true;
                  } else {
                    message.attachments = r2Body.attachments;
                    message.hasAttachments = true;
                    message.attachmentCount = r2Body.attachments.length;
                    if (isSentMsg) {
                      message.attachmentsExpiresAt = new Date(expMs).toISOString();
                    }
                  }
                } else if (r2Body.attachmentsExpired) {
                  message.attachments = [];
                  message.hasAttachments = false;
                  message.attachmentCount = 0;
                  message.attachmentsExpired = true;
                }
              }
            } catch (r2ReadErr) {}
          }
          if (!Array.isArray(message.attachments)) message.attachments = [];

          // On-the-fly PostalMime fallback for emails previously stored as raw/unparsed text
          if ((!message.html || message.html.length === 0 || (message.html[0] && message.html[0].includes('=09'))) && message.raw) {
            try {
              const parser = new PostalMime();
              const fresh = await parser.parse(message.raw);
              if (fresh.html) {
                message.html = [fresh.html];
              }
              if (fresh.text) {
                message.text = fresh.text;
              }
              if (fresh.subject && fresh.subject !== '(No Subject)') {
                message.subject = fresh.subject;
              }
            } catch(e) {}
          }

          // Clean up legacy Quoted-Printable encoded artifacts if present
          if (message.html && message.html.length > 0 && typeof message.html[0] === 'string') {
            if (/(?:=09|=3D|=\r?\n|=E2=80=8B)/i.test(message.html[0])) {
              message.html[0] = decodeQuotedPrintable(message.html[0]);
            }
          }
          if (message.text && typeof message.text === 'string' && /(?:=09|=3D|=\r?\n|=E2=80=8B)/i.test(message.text)) {
            message.text = decodeQuotedPrintable(message.text);
          }

          return jsonResponse({ success: true, message });
        }

        if (method === 'PATCH') {
          if (env.MAIL_DB) {
            try {
              await env.MAIL_DB.prepare('UPDATE messages SET seen = 1 WHERE id = ?').bind(id).run();
            } catch (e) {}
          }

          // Mark as seen in user's authoritative inbox list without overwriting newly arrived emails
          const inboxKey = `inbox:${authenticatedAddress}`;
          try {
            const list = await getAuthoritativeInbox(env, authenticatedAddress);
            const target = list.find(m => m.id === id);
            if (target) {
              target.seen = true;
              await env.MAIL_KV.put(inboxKey, JSON.stringify(list));
            }
          } catch(e) {}

          // Also mark seen in message body
          try {
            const rawMsg = await env.MAIL_KV.get(bodyKey);
            if (rawMsg) {
              const msg = JSON.parse(rawMsg);
              msg.seen = true;
              await env.MAIL_KV.put(bodyKey, JSON.stringify(msg));
            }
          } catch(e) {}

          return jsonResponse({ success: true, message: { id, seen: true } });
        }

        if (method === 'DELETE') {
          const isPermanent = url.searchParams.get('permanent') === '1' || url.searchParams.get('permanent') === 'true';
          if (isPermanent) {
            await permanentlyDeleteMessage(env, authenticatedAddress, id);
            if (ctx && typeof ctx.waitUntil === 'function') {
              ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
            }
            return jsonResponse({ success: true, deleted: true, message: 'Message permanently deleted' });
          }

          const moved = await moveMessageToTrash(env, authenticatedAddress, id);
          if (!moved.found) {
            return jsonResponse({ success: false, error: 'Message not found' }, 404);
          }

          if (ctx && typeof ctx.waitUntil === 'function') {
            ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
          }

          return jsonResponse({
            success: true,
            trashed: true,
            alreadyInTrash: !!moved.alreadyInTrash,
            originalFolder: moved.originalFolder || moved.item?.originalFolder || 'inbox',
            retentionDays: 15,
            item: moved.item,
            message: 'Moved to Trash. Auto-deletes after 15 days.'
          });
        }
      }

      // 5B. Restore Message from Trash (POST /api/messages/:id/restore or /api/trash/:id/restore)
      const restoreMatch = pathname.match(/^\/(?:messages|trash)\/([^/?]+)\/restore$/);
      if (restoreMatch && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const id = restoreMatch[1];
        const result = await restoreMessageFromTrash(env, authenticatedAddress, id);
        if (!result.found) {
          return jsonResponse({ success: false, error: 'Message not found in Trash.' }, 404);
        }
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
        }
        return jsonResponse({
          success: true,
          restoredTo: result.restoredTo,
          message: result.message
        });
      }

      // 5C. Trash List (GET /api/trash) & Empty Trash (POST /api/trash/empty or DELETE /api/trash)
      if (pathname === '/trash' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const messages = await getAuthoritativeTrash(env, authenticatedAddress);
        return jsonResponse({
          success: true,
          messages,
          total: messages.length,
          retentionDays: 15
        });
      }

      if ((pathname === '/trash/empty' && method === 'POST') || (pathname === '/trash' && method === 'DELETE')) {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const trashList = await getAuthoritativeTrash(env, authenticatedAddress);
        const ids = trashList.map(m => m.id);
        for (const tid of ids) {
          await deleteMessageArtifacts(env, authenticatedAddress, tid);
        }
        if (env.MAIL_DB) {
          try {
            const orphanRows = await env.MAIL_DB.prepare(
              'SELECT id FROM messages WHERE recipient = ? AND folder = ?'
            ).bind(authenticatedAddress, 'trash').all();
            const orphanIds = (orphanRows && Array.isArray(orphanRows.results)) ? orphanRows.results.map(r => r.id) : [];
            for (const oid of orphanIds) {
              await deleteMessageArtifacts(env, authenticatedAddress, oid);
              if (!ids.includes(oid)) ids.push(oid);
            }
          } catch (e) {}
        }
        await addToDeletedSet(env, authenticatedAddress, ids);
        await env.MAIL_KV.delete(`trash:${authenticatedAddress}`).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
        }
        return jsonResponse({
          success: true,
          deletedCount: ids.length,
          message: 'Trash emptied'
        });
      }

      // 5D. Delete Single Message Permanently from Trash (DELETE /api/trash/:id)
      const trashItemMatch = pathname.match(/^\/trash\/([^/?]+)$/);
      if (trashItemMatch && method === 'DELETE') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const id = trashItemMatch[1];
        await permanentlyDeleteMessage(env, authenticatedAddress, id);
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
        }
        return jsonResponse({
          success: true,
          deleted: true,
          message: 'Message permanently deleted'
        });
      }

      // 5E. Drafts (GET / POST / DELETE /api/drafts) — 30-day auto-retention
      if (pathname === '/drafts' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const drafts = await getAuthoritativeDrafts(env, authenticatedAddress);
        return jsonResponse({ success: true, drafts, total: drafts.length, retentionDays: 30 });
      }

      if (pathname === '/drafts' && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }
        const to = String(body.to || '').trim().slice(0, 500);
        const cc = String(body.cc || '').trim().slice(0, 500);
        const bcc = String(body.bcc || '').trim().slice(0, 500);
        const subject = String(body.subject || '').trim().slice(0, 250);
        const text = String(body.text || '').slice(0, 100000);
        const html = body.html ? sanitizeOutboundHtml(String(body.html || '')) : '';
        const rawId = typeof body.id === 'string' ? body.id.trim() : '';
        const draftKey = `drafts:${authenticatedAddress}`;
        const drafts = await getAuthoritativeDrafts(env, authenticatedAddress);

        if (!to && !cc && !bcc && !subject && !text.trim() && !html.replace(/<[^>]*>/g, '').trim()) {
          if (rawId) {
            const next = drafts.filter(d => d.id !== rawId);
            if (next.length !== drafts.length) {
              await env.MAIL_KV.put(draftKey, JSON.stringify(next));
            }
          }
          return jsonResponse({ success: true, skipped: true, draft: null });
        }

        let draftId = /^draft_[a-f0-9]{12,32}$/.test(rawId) ? rawId : '';
        if (!draftId) {
          const bytes = new Uint8Array(8);
          crypto.getRandomValues(bytes);
          draftId = 'draft_' + Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
        }
        const nowTs = Date.now();
        const draft = {
          id: draftId,
          to,
          cc,
          bcc,
          subject,
          text,
          html,
          updatedTs: nowTs,
          updatedAt: new Date(nowTs).toISOString(),
          expiresAt: new Date(nowTs + DRAFT_RETENTION_MS).toISOString()
        };
        const nextDrafts = [draft, ...drafts.filter(d => d.id !== draftId)].slice(0, 100);
        await env.MAIL_KV.put(draftKey, JSON.stringify(nextDrafts));
        return jsonResponse({ success: true, draft, retentionDays: 30 });
      }

      const draftItemMatch = pathname.match(/^\/drafts\/([^/?]+)$/);
      if (draftItemMatch && method === 'DELETE') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const id = draftItemMatch[1];
        const draftKey = `drafts:${authenticatedAddress}`;
        let drafts = [];
        try {
          const rawDrafts = await env.MAIL_KV.get(draftKey);
          if (rawDrafts) {
            const parsed = JSON.parse(rawDrafts);
            if (Array.isArray(parsed)) drafts = parsed.filter(d => d && d.id);
          }
        } catch (e) {}
        const nextDrafts = drafts.filter(d => d.id !== id);
        await env.MAIL_KV.put(draftKey, JSON.stringify(nextDrafts));
        return jsonResponse({ success: true, deleted: true });
      }

      // 6. Private Attachment Download (GET /api/messages/:id/attachments/:attId)
      const attMatch = pathname.match(/^\/messages\/([^/?]+)\/attachments\/([^/?]+)$/);
      if (attMatch && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }
        const msgId = attMatch[1];
        const attId = attMatch[2];
        if (!/^[a-zA-Z0-9_-]{4,80}$/.test(msgId) || !/^[a-zA-Z0-9_-]{4,80}$/.test(attId)) {
          return jsonResponse({ success: false, error: 'Invalid attachment reference.' }, 400);
        }
        const ownsMsg = await verifyMessageOwnership(env, authenticatedAddress, msgId);
        if (!ownsMsg) {
          return jsonResponse({ success: false, error: 'Attachment not found.' }, 404);
        }
        if (!env.MAIL_R2) {
          return jsonResponse({ success: false, error: 'Attachment storage unavailable.' }, 503);
        }
        if (String(msgId).startsWith('sent_')) {
          const tsPart = Number(String(msgId).split('_')[1]);
          if (tsPart && Date.now() >= tsPart + SENT_ATTACHMENT_RETENTION_MS) {
            await deleteMessageAttachmentsR2(env, msgId);
            return jsonResponse({ success: false, error: 'Sent attachment expired and was removed after 15 days.' }, 410);
          }
        }
        const obj = await env.MAIL_R2.get(`attachments/${msgId}/${attId}`);
        if (!obj) {
          return jsonResponse({ success: false, error: 'Attachment not found.' }, 404);
        }
        const rawFilename = (obj.customMetadata && obj.customMetadata.filename) || 'attachment';
        const safeName = sanitizeAttachmentFilename(rawFilename);
        const safeAscii = safeName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
        const safeMime = getSafeDownloadMime(obj.httpMetadata && obj.httpMetadata.contentType, safeName);
        return new Response(obj.body, {
          status: 200,
          headers: {
            ...corsHeaders(_currentRequestOrigin),
            'Content-Type': safeMime,
            'Content-Disposition': `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
            'Content-Security-Policy': "sandbox; default-src 'none'",
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'Cache-Control': 'private, no-store'
          }
        });
      }

      // 6B. Source by ID
      const srcMatch = pathname.match(/^\/sources\/([^/?]+)$/);
      if (srcMatch && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        const id = srcMatch[1];
        const bodyKey = `body:${id}`;
        const rawMsg = await env.MAIL_KV.get(bodyKey);
        if (!rawMsg) return jsonResponse({ success: false, error: 'Source not found' }, 404);

        const parsed = JSON.parse(rawMsg);
        return jsonResponse({ success: true, source: { data: parsed.raw || '' } });
      }

      // 7. Send Outbound Email (Powered by Brevo)
      if (pathname === '/send-email' && method === 'POST') {
        if (!authenticatedAddress || !isAllowedAddress(authenticatedAddress)) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        const clientIp = request.headers.get('cf-connecting-ip') || 'unknown';
        const clientCountry = (request.cf && request.cf.country) || 'unknown';

        // Per-account and per-IP rate limiting (5 emails / 10 min)
        const accLimit = await checkRateLimit(env.MAIL_KV, `rl:send:acc:${authenticatedAddress}`, 5, 10 * 60 * 1000);
        if (!accLimit.allowed) {
          return jsonResponse({ success: false, error: `Rate limit exceeded. Try again in ${accLimit.retryAfterSec}s.` }, 429);
        }
        const ipLimit = await checkRateLimit(env.MAIL_KV, `rl:send:ip:${clientIp}`, 10, 10 * 60 * 1000);
        if (!ipLimit.allowed) {
          return jsonResponse({ success: false, error: `Too many requests from your IP. Try again in ${ipLimit.retryAfterSec}s.` }, 429);
        }

        const reqContentType = (request.headers.get('content-type') || '').toLowerCase();
        let to = '';
        let cc = '';
        let bcc = '';
        let fromAddress = '';
        let subject = '';
        let text = '';
        let html = '';
        const outgoingAttachments = []; // { id, filename, contentType, size, bytes, base64 }
        const senderBilling = await getAccountBilling(env, authenticatedAddress);
        const maxAttBytes = (senderBilling.limits && senderBilling.limits.maxAttachmentBytes) || MAX_EMAIL_ATTACHMENT_BYTES;
        const maxAttMb = Math.round(maxAttBytes / (1024 * 1024));

        if (reqContentType.includes('multipart/form-data')) {
          let formData = null;
          try {
            formData = await request.formData();
          } catch (e) {
            return jsonResponse({ success: false, error: 'Invalid multipart upload.' }, 400);
          }
          to = String(formData.get('to') || '');
          cc = String(formData.get('cc') || '');
          bcc = String(formData.get('bcc') || '');
          subject = String(formData.get('subject') || '');
          text = String(formData.get('text') || '');
          html = String(formData.get('html') || '');
          fromAddress = String(formData.get('fromAddress') || '');
          const rawFiles = formData.getAll('attachments');
          let totalBytes = 0;
          for (const entry of rawFiles) {
            if (!entry || typeof entry === 'string' || typeof entry.arrayBuffer !== 'function') continue;
            if (outgoingAttachments.length >= MAX_EMAIL_ATTACHMENTS_COUNT) {
              return jsonResponse({ success: false, error: `Maximum ${MAX_EMAIL_ATTACHMENTS_COUNT} attachments allowed per email.` }, 400);
            }
            const safeName = sanitizeAttachmentFilename(entry.name || 'attachment');
            if (isBlockedAttachmentExt(safeName)) {
              return jsonResponse({ success: false, error: `File type not allowed for security: ${safeName}` }, 400);
            }
            const size = Number(entry.size) || 0;
            if (size <= 0) continue;
            if (totalBytes + size > maxAttBytes) {
              return jsonResponse({ success: false, error: `Total attachment size cannot exceed ${maxAttMb} MB per email on your current plan.` }, 413);
            }
            const bytes = new Uint8Array(await entry.arrayBuffer());
            if (totalBytes + bytes.byteLength > maxAttBytes) {
              return jsonResponse({ success: false, error: `Total attachment size cannot exceed ${maxAttMb} MB per email on your current plan.` }, 413);
            }
            totalBytes += bytes.byteLength;
            const attId = `att_${outgoingAttachments.length + 1}_${Math.random().toString(36).slice(2, 8)}`;
            outgoingAttachments.push({
              id: attId,
              filename: safeName,
              contentType: String(entry.type || 'application/octet-stream').split(';')[0].trim().toLowerCase() || 'application/octet-stream',
              size: bytes.byteLength,
              bytes,
              base64: uint8ToBase64(bytes)
            });
          }
        } else {
          let body = {};
          try { body = await request.json(); } catch(e) {
            return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
          }
          to = body.to;
          cc = body.cc || '';
          bcc = body.bcc || '';
          fromAddress = body.fromAddress || '';
          subject = body.subject;
          text = body.text;
          html = body.html;
          if (Array.isArray(body.attachments) && body.attachments.length > 0) {
            let totalBytes = 0;
            for (const att of body.attachments) {
              if (!att || !att.contentBase64) continue;
              if (outgoingAttachments.length >= MAX_EMAIL_ATTACHMENTS_COUNT) {
                return jsonResponse({ success: false, error: `Maximum ${MAX_EMAIL_ATTACHMENTS_COUNT} attachments allowed per email.` }, 400);
              }
              const safeName = sanitizeAttachmentFilename(att.filename || 'attachment');
              if (isBlockedAttachmentExt(safeName)) {
                return jsonResponse({ success: false, error: `File type not allowed for security: ${safeName}` }, 400);
              }
              let bytes;
              try { bytes = base64ToUint8(att.contentBase64); } catch (e) {
                return jsonResponse({ success: false, error: `Invalid attachment encoding: ${safeName}` }, 400);
              }
              if (bytes.byteLength === 0) continue;
              if (totalBytes + bytes.byteLength > maxAttBytes) {
                return jsonResponse({ success: false, error: `Total attachment size cannot exceed ${maxAttMb} MB per email on your current plan.` }, 413);
              }
              totalBytes += bytes.byteLength;
              const attId = `att_${outgoingAttachments.length + 1}_${Math.random().toString(36).slice(2, 8)}`;
              outgoingAttachments.push({
                id: attId,
                filename: safeName,
                contentType: String(att.contentType || 'application/octet-stream').split(';')[0].trim().toLowerCase() || 'application/octet-stream',
                size: bytes.byteLength,
                bytes,
                base64: uint8ToBase64(bytes)
              });
            }
          }
        }
        const outgoingAttMeta = outgoingAttachments.map(({ id, filename, contentType, size }) => ({ id, filename, contentType, size }));
        const parsedTo = parseRecipientList(to);
        const parsedCc = parseRecipientList(cc);
        const parsedBcc = parseRecipientList(bcc);

        if (parsedTo.invalid.length > 0) {
          return jsonResponse({ success: false, error: `Invalid To email address: ${parsedTo.invalid[0]}` }, 400);
        }
        if (parsedCc.invalid.length > 0) {
          return jsonResponse({ success: false, error: `Invalid Cc email address: ${parsedCc.invalid[0]}` }, 400);
        }
        if (parsedBcc.invalid.length > 0) {
          return jsonResponse({ success: false, error: `Invalid Bcc email address: ${parsedBcc.invalid[0]}` }, 400);
        }
        if (parsedTo.valid.length === 0) {
          return jsonResponse({ success: false, error: 'Valid recipient email (To) is required.' }, 400);
        }
        const totalRecipients = parsedTo.valid.length + parsedCc.valid.length + parsedBcc.valid.length;
        if (totalRecipients > 50) {
          return jsonResponse({ success: false, error: 'Maximum 50 total recipients (To, Cc, Bcc) allowed per email.' }, 400);
        }

        const allRecipients = Array.from(new Set([...parsedTo.valid, ...parsedCc.valid, ...parsedBcc.valid]));
        const cleanTo = parsedTo.valid[0];
        const ownerMailboxes = (env.OWNER_MAILBOXES || 'tamim@coveset.com,admin@coveset.com,info@coveset.com,support@coveset.com,security@coveset.com,tamim@mailflux.online,tamim1@mailflux.online,tamim.hasan2005@mailflux.online')
          .split(',')
          .map(s => s.trim().toLowerCase())
          .filter(Boolean);
        const blockedList = (env.BLOCKED_RECIPIENTS || 'tamim.hasan2005@gmail.com,tamim.hasan2005@12721263.brevosend.com')
          .split(',')
          .map(s => s.trim().toLowerCase())
          .filter(Boolean);

        // Validate every recipient in To, Cc, and Bcc
        for (const rcpt of allRecipients) {
          if (isAllowedAddress(rcpt)) {
            const rcptAccRaw = await env.MAIL_KV.get(`acc:${rcpt}`);
            if (!rcptAccRaw) {
              return jsonResponse({ success: false, error: `Recipient mailbox "${rcpt}" does not exist.` }, 404);
            }
            try {
              const rcptAccObj = JSON.parse(rcptAccRaw);
              if (!rcptAccObj || rcptAccObj.disabled) {
                return jsonResponse({ success: false, error: `Recipient mailbox "${rcpt}" is unavailable.` }, 404);
              }
            } catch (e) {
              return jsonResponse({ success: false, error: `Recipient mailbox "${rcpt}" does not exist.` }, 404);
            }
          }
          if (blockedList.includes(rcpt) && !ownerMailboxes.includes(authenticatedAddress)) {
            console.warn('Blocked outbound email attempt', { from: authenticatedAddress, to: rcpt, ip: clientIp, country: clientCountry });
            return jsonResponse({ success: false, error: 'Sending to this recipient is not allowed.' }, 403);
          }
        }

        const authFrom = await resolveAuthorizedFromAddress(env, authenticatedAddress, fromAddress);
        if (!authFrom.ok) {
          return jsonResponse({ success: false, error: authFrom.error }, 403);
        }

        console.log('Outbound email request', { from: authFrom.address, account: authenticatedAddress, to: parsedTo.valid, ccCount: parsedCc.valid.length, bccCount: parsedBcc.valid.length, attachments: outgoingAttachments.length, ip: clientIp, country: clientCountry });

        const delivered = await deliverOutboundEmail(env, authenticatedAddress, {
          parsedTo,
          parsedCc,
          parsedBcc,
          subject,
          text,
          html,
          fromAddress: authFrom.address,
          outgoingAttachments,
          clientIp,
          clientCountry
        }, ctx);

        if (!delivered.ok) {
          return jsonResponse({
            success: false,
            error: delivered.error || 'Outbound email provider is not configured.'
          }, 502);
        }

        return jsonResponse({
          success: true,
          provider: delivered.provider,
          messageId: delivered.messageId,
          message: 'Email delivered successfully!',
          sentRecord: delivered.sentRecord
        });
      }

      // 7B. Email Aliases (Hide-My-Email, Pro & Business)
      if (pathname === '/aliases' && method === 'GET') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxAliases) || 0;
        let aliases = [];
        if (env.MAIL_DB) {
          const res = await env.MAIL_DB.prepare(
            'SELECT id, alias_address, label, enabled, received_count, created_at FROM email_aliases WHERE user_email = ? ORDER BY updated_at DESC'
          ).bind(authenticatedAddress).all();
          aliases = (res?.results || []).map(r => ({
            id: r.id,
            address: r.alias_address,
            label: r.label || '',
            enabled: Boolean(r.enabled),
            receivedCount: Number(r.received_count || 0),
            createdAt: r.created_at
          }));
        }
        return jsonResponse({ success: true, aliases, limit, plan: billing.plan });
      }

      if (pathname === '/aliases' && method === 'POST') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxAliases) || 0;
        if (!isPaidPlan(billing.plan) || limit <= 0) {
          return jsonResponse({ success: false, error: 'Hide-My-Email aliases require Coveset Pro or Business.' }, 403);
        }
        const cntRow = await env.MAIL_DB.prepare('SELECT COUNT(*) AS cnt FROM email_aliases WHERE user_email = ?').bind(authenticatedAddress).first();
        if (Number(cntRow?.cnt || 0) >= limit) {
          return jsonResponse({ success: false, error: `Alias limit reached (${limit}) for your current plan.` }, 400);
        }
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const label = String(body.label || '').trim().slice(0, 60);
        const rawPrefix = String(body.prefix || label || 'alias').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 18) || 'mail';
        let aliasAddress = '';
        for (let attempt = 0; attempt < 6; attempt++) {
          const local = `${rawPrefix}.${randomShortToken(4)}`;
          if (RESERVED_USERNAMES.has(local) || isBlockedUsername(local)) continue;
          const candidate = `${local}@coveset.com`;
          const accExists = await env.MAIL_KV.get(`acc:${candidate}`);
          if (accExists) continue;
          const alExists = await env.MAIL_DB.prepare('SELECT id FROM email_aliases WHERE alias_address = ? LIMIT 1').bind(candidate).first();
          if (!alExists) { aliasAddress = candidate; break; }
        }
        if (!aliasAddress) return jsonResponse({ success: false, error: 'Could not generate a unique alias. Try a different label.' }, 409);
        const aliasId = `al_${Date.now()}_${randomShortToken(6)}`;
        const nowIso = new Date().toISOString();
        const nowMs = Date.now();
        await env.MAIL_DB.prepare(
          'INSERT INTO email_aliases (id, user_email, alias_address, label, enabled, received_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 0, ?, ?)'
        ).bind(aliasId, authenticatedAddress, aliasAddress, label, nowIso, nowMs).run();
        return jsonResponse({
          success: true,
          alias: { id: aliasId, address: aliasAddress, label, enabled: true, receivedCount: 0, createdAt: nowIso }
        });
      }

      const aliasIdMatch = pathname.match(/^\/aliases\/([^/?]+)$/);
      if (aliasIdMatch && (method === 'PATCH' || method === 'DELETE')) {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const aliasId = aliasIdMatch[1];
        const row = await env.MAIL_DB.prepare('SELECT id, user_email, alias_address, label, enabled, received_count, created_at FROM email_aliases WHERE id = ? LIMIT 1').bind(aliasId).first();
        if (!row || String(row.user_email).toLowerCase() !== authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Alias not found.' }, 404);
        }
        if (method === 'DELETE') {
          await env.MAIL_DB.prepare('DELETE FROM email_aliases WHERE id = ? AND user_email = ?').bind(aliasId, authenticatedAddress).run();
          return jsonResponse({ success: true, deleted: true });
        }
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const nextEnabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : Number(row.enabled ? 1 : 0);
        const nextLabel = body.label !== undefined ? String(body.label || '').trim().slice(0, 60) : (row.label || '');
        await env.MAIL_DB.prepare('UPDATE email_aliases SET enabled = ?, label = ?, updated_at = ? WHERE id = ? AND user_email = ?')
          .bind(nextEnabled, nextLabel, Date.now(), aliasId, authenticatedAddress).run();
        return jsonResponse({
          success: true,
          alias: { id: row.id, address: row.alias_address, label: nextLabel, enabled: Boolean(nextEnabled), receivedCount: Number(row.received_count || 0), createdAt: row.created_at }
        });
      }

      // 7C. Custom Email Signature (Pro & Business)
      if (pathname === '/signature' && method === 'GET') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const rawAcc = await env.MAIL_KV.get(`acc:${authenticatedAddress}`);
        const acc = rawAcc ? JSON.parse(rawAcc) : {};
        const sig = acc && acc.signature ? acc.signature : { enabled: false, text: '', html: '' };
        return jsonResponse({
          success: true,
          allowed: isPaidPlan(billing.plan),
          plan: billing.plan,
          signature: { enabled: Boolean(sig.enabled), text: String(sig.text || ''), html: String(sig.html || '') }
        });
      }

      if (pathname === '/signature' && method === 'PUT') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        const billing = await getAccountBilling(env, authenticatedAddress);
        if (!isPaidPlan(billing.plan)) {
          return jsonResponse({ success: false, error: 'Custom email signature requires Coveset Pro or Business.' }, 403);
        }
        let body = {};
        try { body = await request.json(); } catch (e) { return jsonResponse({ success: false, error: 'Invalid JSON request.' }, 400); }
        const rawAcc = await env.MAIL_KV.get(`acc:${authenticatedAddress}`);
        if (!rawAcc) return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        const acc = JSON.parse(rawAcc);
        const nextSig = {
          enabled: Boolean(body.enabled),
          text: String(body.text || '').slice(0, 1000).trim(),
          html: body.html ? sanitizeOutboundHtml(String(body.html).slice(0, 4000)) : ''
        };
        acc.signature = nextSig;
        await env.MAIL_KV.put(`acc:${authenticatedAddress}`, JSON.stringify(acc));
        return jsonResponse({ success: true, signature: nextSig });
      }

      // 7D. Scheduled Send (Send Later, D1 queue + */5 cron)
      if (pathname === '/scheduled' && method === 'GET') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxScheduled) || 5;
        let items = [];
        if (env.MAIL_DB) {
          const res = await env.MAIL_DB.prepare(
            "SELECT id, to_addr, cc_addr, bcc_addr, subject, attachments_json, send_at, status, error, created_at, sent_at FROM scheduled_emails WHERE user_email = ? AND status != 'canceled' ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'sending' THEN 1 ELSE 2 END, send_at ASC LIMIT 60"
          ).bind(authenticatedAddress).all();
          items = (res?.results || []).map(r => {
            let atts = [];
            try { atts = JSON.parse(r.attachments_json || '[]'); } catch (e) {}
            return {
              id: r.id,
              to: r.to_addr,
              cc: r.cc_addr || '',
              bcc: r.bcc_addr || '',
              subject: r.subject,
              sendAt: Number(r.send_at),
              sendAtIso: new Date(Number(r.send_at)).toISOString(),
              status: r.status,
              error: r.error || null,
              hasAttachments: Array.isArray(atts) && atts.length > 0,
              attachmentCount: Array.isArray(atts) ? atts.length : 0,
              createdAt: r.created_at,
              sentAt: r.sent_at || null
            };
          });
        }
        return jsonResponse({ success: true, scheduled: items, limit, plan: billing.plan });
      }

      if (pathname === '/scheduled' && method === 'POST') {
        if (!authenticatedAddress || !isAllowedAddress(authenticatedAddress)) {
          return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        }
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxScheduled) || 5;
        const maxAttBytes = (billing.limits && billing.limits.maxAttachmentBytes) || MAX_EMAIL_ATTACHMENT_BYTES;
        const maxAttMb = Math.round(maxAttBytes / (1024 * 1024));
        const pendingCnt = await env.MAIL_DB.prepare("SELECT COUNT(*) AS cnt FROM scheduled_emails WHERE user_email = ? AND status = 'pending'").bind(authenticatedAddress).first();
        if (Number(pendingCnt?.cnt || 0) >= limit) {
          return jsonResponse({ success: false, error: `Scheduled email limit reached (${limit} pending) on your current plan.` }, 400);
        }
        const reqCt = (request.headers.get('content-type') || '').toLowerCase();
        let to = '', cc = '', bcc = '', subject = '', text = '', html = '', sendAtRaw = '';
        const outgoingAttachments = [];
        if (reqCt.includes('multipart/form-data')) {
          const formData = await request.formData().catch(() => null);
          if (!formData) return jsonResponse({ success: false, error: 'Invalid multipart request.' }, 400);
          to = String(formData.get('to') || '');
          cc = String(formData.get('cc') || '');
          bcc = String(formData.get('bcc') || '');
          subject = String(formData.get('subject') || '');
          text = String(formData.get('text') || '');
          html = String(formData.get('html') || '');
          sendAtRaw = String(formData.get('sendAt') || '');
          let totalBytes = 0;
          for (const entry of formData.getAll('attachments')) {
            if (!entry || typeof entry === 'string' || typeof entry.arrayBuffer !== 'function') continue;
            if (outgoingAttachments.length >= MAX_EMAIL_ATTACHMENTS_COUNT) return jsonResponse({ success: false, error: `Maximum ${MAX_EMAIL_ATTACHMENTS_COUNT} attachments allowed.` }, 400);
            const safeName = sanitizeAttachmentFilename(entry.name || 'attachment');
            if (isBlockedAttachmentExt(safeName)) return jsonResponse({ success: false, error: `File type not allowed: ${safeName}` }, 400);
            const bytes = new Uint8Array(await entry.arrayBuffer());
            if (bytes.byteLength === 0) continue;
            if (totalBytes + bytes.byteLength > maxAttBytes) return jsonResponse({ success: false, error: `Total attachment size cannot exceed ${maxAttMb} MB.` }, 413);
            totalBytes += bytes.byteLength;
            outgoingAttachments.push({
              id: `att_${outgoingAttachments.length + 1}_${randomShortToken(6)}`,
              filename: safeName,
              contentType: String(entry.type || 'application/octet-stream').split(';')[0].trim().toLowerCase() || 'application/octet-stream',
              size: bytes.byteLength,
              bytes
            });
          }
        } else {
          let body = {};
          try { body = await request.json(); } catch (e) { return jsonResponse({ success: false, error: 'Invalid JSON request.' }, 400); }
          to = body.to || '';
          cc = body.cc || '';
          bcc = body.bcc || '';
          subject = body.subject || '';
          text = body.text || '';
          html = body.html || '';
          sendAtRaw = body.sendAt || '';
        }
        const sendAtMs = /^d+$/.test(String(sendAtRaw).trim()) ? Number(sendAtRaw) : new Date(String(sendAtRaw)).getTime();
        const nowMs = Date.now();
        if (!Number.isFinite(sendAtMs) || sendAtMs < nowMs + 60 * 1000) {
          return jsonResponse({ success: false, error: 'Please pick a schedule time at least 1 minute in the future.' }, 400);
        }
        if (sendAtMs > nowMs + 365 * 24 * 60 * 60 * 1000) {
          return jsonResponse({ success: false, error: 'Emails can only be scheduled up to 1 year ahead.' }, 400);
        }
        const parsedTo = parseRecipientList(to);
        const parsedCc = parseRecipientList(cc);
        const parsedBcc = parseRecipientList(bcc);
        if (parsedTo.invalid.length > 0 || parsedTo.valid.length === 0) return jsonResponse({ success: false, error: 'Valid recipient email (To) is required.' }, 400);
        if (parsedCc.invalid.length > 0) return jsonResponse({ success: false, error: `Invalid Cc email: ${parsedCc.invalid[0]}` }, 400);
        if (parsedBcc.invalid.length > 0) return jsonResponse({ success: false, error: `Invalid Bcc email: ${parsedBcc.invalid[0]}` }, 400);
        const allRcpts = Array.from(new Set([...parsedTo.valid, ...parsedCc.valid, ...parsedBcc.valid]));
        const ownerMailboxes = (env.OWNER_MAILBOXES || 'tamim@coveset.com,admin@coveset.com,info@coveset.com,support@coveset.com,security@coveset.com,tamim@mailflux.online,tamim1@mailflux.online,tamim.hasan2005@mailflux.online').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        const blockedList = (env.BLOCKED_RECIPIENTS || 'tamim.hasan2005@gmail.com,tamim.hasan2005@12721263.brevosend.com').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        for (const rcpt of allRcpts) {
          if (blockedList.includes(rcpt) && !ownerMailboxes.includes(authenticatedAddress)) {
            return jsonResponse({ success: false, error: 'Sending to this recipient is not allowed.' }, 403);
          }
        }
        const schedId = `sched_${nowMs}_${randomShortToken(6)}`;
        const attMeta = [];
        for (const att of outgoingAttachments) {
          if (env.MAIL_R2) {
            await env.MAIL_R2.put(`scheduled_atts/${schedId}/${att.id}`, att.bytes, {
              httpMetadata: { contentType: getSafeDownloadMime(att.contentType, att.filename) },
              customMetadata: { filename: att.filename }
            });
            attMeta.push({ id: att.id, filename: att.filename, contentType: att.contentType, size: att.size });
          } else {
            attMeta.push({ id: att.id, filename: att.filename, contentType: att.contentType, size: att.size, contentBase64: uint8ToBase64(att.bytes) });
          }
        }
        const cleanSubject = String(subject || '').trim().slice(0, 200) || '(No Subject)';
        const cleanText = String(text || '').slice(0, 50000);
        const cleanHtml = html ? sanitizeOutboundHtml(String(html).slice(0, 200000)) : '';
        const nowIso = new Date(nowMs).toISOString();
        await env.MAIL_DB.prepare(
          'INSERT INTO scheduled_emails (id, user_email, to_addr, cc_addr, bcc_addr, subject, text_body, html_body, attachments_json, send_at, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(schedId, authenticatedAddress, parsedTo.valid.join(', '), parsedCc.valid.join(', '), parsedBcc.valid.join(', '), cleanSubject, cleanText, cleanHtml, JSON.stringify(attMeta), sendAtMs, 'pending', nowIso).run();
        return jsonResponse({
          success: true,
          scheduled: {
            id: schedId, to: parsedTo.valid.join(', '), subject: cleanSubject,
            sendAt: sendAtMs, sendAtIso: new Date(sendAtMs).toISOString(), status: 'pending',
            hasAttachments: attMeta.length > 0, attachmentCount: attMeta.length, createdAt: nowIso
          }
        });
      }

      const schedSendNowMatch = pathname.match(/^\/scheduled\/([^/?]+)\/send-now$/);
      if (schedSendNowMatch && method === 'POST') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const schedId = schedSendNowMatch[1];
        const row = await env.MAIL_DB.prepare('SELECT * FROM scheduled_emails WHERE id = ? LIMIT 1').bind(schedId).first();
        if (!row || String(row.user_email).toLowerCase() !== authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Scheduled email not found.' }, 404);
        }
        if (row.status !== 'pending') {
          return jsonResponse({ success: false, error: `Cannot send email with status: ${row.status}` }, 400);
        }
        const dispatched = await dispatchScheduledRow(env, row, ctx);
        if (!dispatched.ok) {
          return jsonResponse({ success: false, error: dispatched.error || 'Delivery failed.' }, 502);
        }
        return jsonResponse({ success: true, provider: dispatched.provider, messageId: dispatched.messageId, sentRecord: dispatched.sentRecord });
      }

      const schedIdMatch = pathname.match(/^\/scheduled\/([^/?]+)$/);
      if (schedIdMatch && method === 'DELETE') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const schedId = schedIdMatch[1];
        const row = await env.MAIL_DB.prepare('SELECT id, user_email, status FROM scheduled_emails WHERE id = ? LIMIT 1').bind(schedId).first();
        if (!row || String(row.user_email).toLowerCase() !== authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Scheduled email not found.' }, 404);
        }
        await env.MAIL_DB.prepare("UPDATE scheduled_emails SET status = 'canceled' WHERE id = ? AND user_email = ?").bind(schedId, authenticatedAddress).run();
        await deleteScheduledAttachmentsR2(env, schedId);
        return jsonResponse({ success: true, canceled: true });
      }

      // 7E. Custom Domains (Business $15/mo plan, DNS-over-HTTPS verification)
      if (pathname === '/custom-domains' && method === 'GET') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxCustomDomains) || 0;
        let domains = [];
        if (env.MAIL_DB) {
          const res = await env.MAIL_DB.prepare(
            'SELECT id, domain, verify_token, status, dns_txt_ok, dns_mx_ok, dns_spf_ok, last_checked_at, verified_at, created_at FROM custom_domains WHERE user_email = ? ORDER BY created_at DESC'
          ).bind(authenticatedAddress).all();
          domains = (res?.results || []).map(r => ({
            id: r.id,
            domain: r.domain,
            verifyToken: r.verify_token,
            status: r.status,
            dnsTxtOk: Boolean(r.dns_txt_ok),
            dnsMxOk: Boolean(r.dns_mx_ok),
            dnsSpfOk: Boolean(r.dns_spf_ok),
            lastCheckedAt: r.last_checked_at ? Number(r.last_checked_at) : null,
            verifiedAt: r.verified_at || null,
            createdAt: r.created_at,
            records: [
              { type: 'TXT', host: `_coveset-verify.${r.domain}`, value: `coveset-verify=${r.verify_token}` },
              { type: 'MX', host: '@', value: 'route1.mx.cloudflare.net (priority 41)' },
              { type: 'MX', host: '@', value: 'route2.mx.cloudflare.net (priority 55)' },
              { type: 'TXT', host: '@', value: 'v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all' }
            ]
          }));
        }
        return jsonResponse({ success: true, domains, limit, plan: billing.plan });
      }

      if (pathname === '/custom-domains' && method === 'POST') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const billing = await getAccountBilling(env, authenticatedAddress);
        const limit = (billing.limits && billing.limits.maxCustomDomains) || 0;
        if (billing.plan !== 'business' || limit <= 0) {
          return jsonResponse({ success: false, error: 'Custom domains require the Coveset Business ($15/mo) plan.' }, 403);
        }
        const cntRow = await env.MAIL_DB.prepare('SELECT COUNT(*) AS cnt FROM custom_domains WHERE user_email = ?').bind(authenticatedAddress).first();
        if (Number(cntRow?.cnt || 0) >= limit) {
          return jsonResponse({ success: false, error: `Custom domain limit reached (${limit}) on Business plan.` }, 400);
        }
        let body = {};
        try { body = await request.json(); } catch (e) { return jsonResponse({ success: false, error: 'Invalid JSON request.' }, 400); }
        const domain = isValidCustomDomain(body.domain);
        if (!domain) return jsonResponse({ success: false, error: 'Please enter a valid bare domain (e.g. yourbrand.com).' }, 400);
        const exists = await env.MAIL_DB.prepare('SELECT id FROM custom_domains WHERE domain = ? LIMIT 1').bind(domain).first();
        if (exists) return jsonResponse({ success: false, error: 'This domain is already registered on Coveset.' }, 409);
        const id = `dom_${Date.now()}_${randomShortToken(6)}`;
        const verifyToken = `cv_${randomShortToken(8)}${randomShortToken(8)}`;
        const nowIso = new Date().toISOString();
        await env.MAIL_DB.prepare(
          'INSERT INTO custom_domains (id, user_email, domain, verify_token, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).bind(id, authenticatedAddress, domain, verifyToken, 'pending', nowIso).run();
        return jsonResponse({
          success: true,
          domain: {
            id, domain, verifyToken, status: 'pending', dnsTxtOk: false, dnsMxOk: false, dnsSpfOk: false, createdAt: nowIso,
            records: [
              { type: 'TXT', host: `_coveset-verify.${domain}`, value: `coveset-verify=${verifyToken}` },
              { type: 'MX', host: '@', value: 'route1.mx.cloudflare.net (priority 41)' },
              { type: 'MX', host: '@', value: 'route2.mx.cloudflare.net (priority 55)' },
              { type: 'TXT', host: '@', value: 'v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all' }
            ]
          }
        });
      }

      const domVerifyMatch = pathname.match(/^\/custom-domains\/([^/?]+)\/verify$/);
      if (domVerifyMatch && method === 'POST') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const domId = domVerifyMatch[1];
        const row = await env.MAIL_DB.prepare('SELECT * FROM custom_domains WHERE id = ? LIMIT 1').bind(domId).first();
        if (!row || String(row.user_email).toLowerCase() !== authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Domain not found.' }, 404);
        }
        const check = await verifyCustomDomainDns(row.domain, row.verify_token);
        const nextStatus = (check.dnsTxtOk && check.dnsMxOk) ? 'active' : (check.dnsTxtOk ? 'verified' : 'pending');
        const checkedAt = Date.now();
        const verifiedAt = check.dnsTxtOk ? (row.verified_at || new Date(checkedAt).toISOString()) : null;
        await env.MAIL_DB.prepare(
          'UPDATE custom_domains SET status = ?, dns_txt_ok = ?, dns_mx_ok = ?, dns_spf_ok = ?, last_checked_at = ?, verified_at = ? WHERE id = ?'
        ).bind(nextStatus, check.dnsTxtOk ? 1 : 0, check.dnsMxOk ? 1 : 0, check.dnsSpfOk ? 1 : 0, checkedAt, verifiedAt, domId).run();
        return jsonResponse({
          success: true,
          status: nextStatus,
          dnsTxtOk: check.dnsTxtOk,
          dnsMxOk: check.dnsMxOk,
          dnsSpfOk: check.dnsSpfOk,
          lastCheckedAt: checkedAt,
          verifiedAt
        });
      }

      const domIdMatch = pathname.match(/^\/custom-domains\/([^/?]+)$/);
      if (domIdMatch && method === 'DELETE') {
        if (!authenticatedAddress) return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        await ensureProToolsTables(env);
        const domId = domIdMatch[1];
        const row = await env.MAIL_DB.prepare('SELECT id, user_email FROM custom_domains WHERE id = ? LIMIT 1').bind(domId).first();
        if (!row || String(row.user_email).toLowerCase() !== authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Domain not found.' }, 404);
        }
        await env.MAIL_DB.prepare('DELETE FROM custom_domains WHERE id = ? AND user_email = ?').bind(domId, authenticatedAddress).run();
        return jsonResponse({ success: true, deleted: true });
      }

            // 8. Sent Messages (List)
      if (pathname === '/sent' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        const sentKey = `sent:${authenticatedAddress}`;
        let messages = [];
        try {
          const rawSent = await env.MAIL_KV.get(sentKey);
          if (rawSent) {
            messages = JSON.parse(rawSent);
          }
        } catch(e) {}

        return jsonResponse({
          success: true,
          messages,
          total: messages.length
        });
      }

      // 9. Google Drive Status & 60 MB Storage Quota
      if (pathname === '/gdrive/status' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        const gdriveKey = `gdrive:${authenticatedAddress}`;
        const rawGdrive = await env.MAIL_KV.get(gdriveKey);
        const isLinked = !!rawGdrive;
        let gdriveInfo = isLinked ? JSON.parse(rawGdrive) : null;

        // Calculate storage used across Inbox and Sent
        const inboxKey = `inbox:${authenticatedAddress}`;
        const sentKey = `sent:${authenticatedAddress}`;
        const rawInbox = (await env.MAIL_KV.get(inboxKey)) || '[]';
        const rawSent = (await env.MAIL_KV.get(sentKey)) || '[]';

        const usedBytes = rawInbox.length + rawSent.length + (rawGdrive ? rawGdrive.length : 0);
        const limitBytes = 60 * 1024 * 1024; // 60 MB Limit
        const usedMb = (usedBytes / (1024 * 1024)).toFixed(3);
        const percent = Math.min(100, Math.round((usedBytes / limitBytes) * 100));

        // Check if server has a valid refreshToken or shared token for this driveEmail
        let hasServerToken = false;
        if (gdriveInfo) {
          if (gdriveInfo.refreshToken || (gdriveInfo.accessToken && gdriveInfo.tokenExpiry && Date.now() < gdriveInfo.tokenExpiry)) {
            hasServerToken = true;
          } else if (gdriveInfo.driveEmail) {
            const sharedRaw = await env.MAIL_KV.get(`gdrive_token:${gdriveInfo.driveEmail.toLowerCase()}`);
            if (sharedRaw) {
              try {
                const sh = JSON.parse(sharedRaw);
                if (sh.refreshToken || (sh.accessToken && sh.tokenExpiry && Date.now() < sh.tokenExpiry)) {
                  hasServerToken = true;
                }
              } catch (e) {}
            }
          }
        }

        if (isLinked && hasServerToken && ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(syncMailboxToGoogleDriveServer(env, authenticatedAddress).catch(() => {}));
        }

        return jsonResponse({
          success: true,
          linked: isLinked,
          hasServerToken,
          gdrive: gdriveInfo ? {
            address: gdriveInfo.address,
            driveEmail: gdriveInfo.driveEmail,
            fileId: gdriveInfo.fileId,
            webViewLink: gdriveInfo.webViewLink,
            linkedAt: gdriveInfo.linkedAt,
            lastSyncedAt: gdriveInfo.lastSyncedAt || null,
            lastSyncedCount: typeof gdriveInfo.lastSyncedCount === 'number' ? gdriveInfo.lastSyncedCount : null,
            status: gdriveInfo.status
          } : null,
          storage: {
            usedBytes,
            limitBytes,
            usedMb,
            limitMb: 60,
            percent: Math.max(1, percent),
            isFull: usedBytes >= limitBytes
          }
        });
      }

      // 10. Link or Sync Google Drive to Mailbox (Mandatory 60MB Database Activation & Permanent Auto-Sync)
      if ((pathname === '/gdrive/link' || pathname === '/gdrive/sync') && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        let body = {};
        try { body = await request.json(); } catch(e) {
          body = {};
        }

        const { code, accessToken, expiresIn, refreshToken, driveEmail, fileId, webViewLink } = body;
        const syncResult = await syncMailboxToGoogleDriveServer(env, authenticatedAddress, {
          code,
          accessToken,
          expiresIn,
          refreshToken,
          driveEmail,
          fileId,
          webViewLink
        });

        return jsonResponse({
          success: true,
          synced: !!syncResult.synced,
          needsAuth: !!syncResult.needsAuth,
          hasServerToken: !!syncResult.hasServerToken,
          totalEmails: syncResult.totalEmails || 0,
          message: syncResult.synced
            ? 'Google Drive database automatically synced!'
            : 'Google Drive linked to mailbox (60 MB storage activated)',
          gdrive: syncResult.gdrive
        });
      }

      // 10A-1. Background Auto-Sync Queue (Requires internal SYNC_SECRET header)
      if (pathname === '/gdrive/sync-queue' && method === 'GET') {
        const providedSecret = request.headers.get('x-sync-secret') || '';
        if (!env.SYNC_SECRET || !timingSafeEqualStr(providedSecret, env.SYNC_SECRET)) {
          return jsonResponse({ success: false, error: 'Forbidden' }, 403);
        }
        const forceAll = url.searchParams.get('all') === '1';
        let listRes = await env.MAIL_KV.list({ prefix: 'gdrive:' });
        let keys = (listRes && Array.isArray(listRes.keys)) ? listRes.keys : [];
        if (keys.length === 0) {
          const seedAddresses = [
            'shadeprotexas@freelancingaid.online',
            'maofacialplastics@mailflux.online',
            'nashvillebarbike@mailflux.online',
            'mainstreetfinance@freelancingaid.online',
            'tamim1@mailflux.online',
            'tamim@freelancingaid.online',
            'freelancingaid@mailflux.online',
            'getprestigeclean@freelancingaid.online',
            'motplumbingservices@mailflux.online',
            'orthoatlantaevans@mailflux.online',
            'nyneurologistsny@mailflux.online'
          ];
          for (const sa of seedAddresses) {
            const v = await env.MAIL_KV.get(`gdrive:${sa}`);
            if (v) keys.push({ name: `gdrive:${sa}` });
          }
        }
        const queue = [];

        for (const k of keys) {
          if (!k.name || k.name === 'gdrive:master_tokens') continue;
          const address = k.name.replace(/^gdrive:/, '').trim().toLowerCase();
          if (!address) continue;

          try {
            const rawGd = await env.MAIL_KV.get(k.name);
            if (!rawGd) continue;
            const gdriveData = JSON.parse(rawGd);
            if (!gdriveData || !gdriveData.fileId) continue;

            const inboxList = await getAuthoritativeInbox(env, address);
            const rawSent = await env.MAIL_KV.get(`sent:${address}`);
            const sentList = rawSent ? JSON.parse(rawSent) : [];
            const totalCount = inboxList.length + sentList.length;

            if (!forceAll && gdriveData.lastSyncedCount === totalCount) {
              continue;
            }

            // Try server-side token sync first
            const srvSync = await syncMailboxToGoogleDriveServer(env, address);
            if (srvSync && srvSync.synced && !forceAll) {
              continue;
            }

            // Fetch bodies in 1 single D1 query (avoids Cloudflare 50-subrequest limit)
            const bodyMap = new Map();
            if (env.MAIL_DB) {
              try {
                const d1Bodies = await env.MAIL_DB.prepare(
                  'SELECT id, text_body, html_json FROM messages WHERE recipient = ? AND folder = ? LIMIT 200'
                ).bind(address, 'inbox').all();
                for (const row of (d1Bodies.results || [])) {
                  bodyMap.set(row.id, {
                    text: row.text_body || '',
                    html: JSON.parse(row.html_json || '[]')
                  });
                }
              } catch (e) {}
            }

            const detailedInbox = inboxList.slice(0, 200).map((msg) => {
              const b = bodyMap.get(msg.id);
              return {
                id: msg.id,
                from: msg.from,
                to: msg.to,
                subject: msg.subject,
                intro: msg.intro,
                text: b ? b.text : (msg.text || ''),
                html: b ? b.html : (msg.html || []),
                seen: msg.seen,
                createdAt: msg.createdAt,
                timestamp: msg.timestamp
              };
            });

            const dbPayload = {
              mailbox: address,
              lastUpdated: new Date().toISOString(),
              linkedGoogleAccount: gdriveData.driveEmail || 'Linked Google Account',
              storageLimitMb: 60,
              messagesCount: detailedInbox.length,
              totalEmails: totalCount,
              inboxCount: detailedInbox.length,
              sentCount: sentList.length,
              messages: detailedInbox,
              inbox: detailedInbox,
              sent: sentList
            };

            queue.push({
              address,
              fileId: gdriveData.fileId,
              driveEmail: gdriveData.driveEmail,
              totalEmails: totalCount,
              lastSyncedCount: gdriveData.lastSyncedCount,
              dbPayload
            });

            if (!forceAll && queue.length >= 2) {
              break;
            }
          } catch (e) {}
        }

        return jsonResponse({
          success: true,
          count: queue.length,
          queue
        });
      }

      // 10A-2. Mark Mailbox Drive File as Synced (Requires internal SYNC_SECRET header)
      if (pathname === '/gdrive/mark-synced' && method === 'POST') {
        const providedSecret = request.headers.get('x-sync-secret') || '';
        if (!env.SYNC_SECRET || !timingSafeEqualStr(providedSecret, env.SYNC_SECRET)) {
          return jsonResponse({ success: false, error: 'Forbidden' }, 403);
        }
        let body = {};
        try { body = await request.json(); } catch (e) { body = {}; }
        const cleanAddress = (body.address || '').trim().toLowerCase();
        if (!cleanAddress) {
          return jsonResponse({ success: false, error: 'Address required' }, 400);
        }
        const gdriveKey = `gdrive:${cleanAddress}`;
        const rawGd = await env.MAIL_KV.get(gdriveKey);
        if (!rawGd) {
          return jsonResponse({ success: false, error: 'GDrive record not found' }, 404);
        }
        const gdriveData = JSON.parse(rawGd);
        if (typeof body.totalEmails === 'number') {
          gdriveData.lastSyncedCount = body.totalEmails;
        }
        if (body.fileId) {
          gdriveData.fileId = body.fileId;
          gdriveData.webViewLink = `https://drive.google.com/file/d/${body.fileId}/view`;
        }
        gdriveData.lastSyncedAt = new Date().toISOString();
        await env.MAIL_KV.put(gdriveKey, JSON.stringify(gdriveData));

        return jsonResponse({
          success: true,
          gdrive: gdriveData
        });
      }

      // 10B. Set / Update Recovery Email (Any custom email)
      if (pathname === '/account/recovery-email' && (method === 'POST' || method === 'PATCH')) {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        let body = {};
        try { body = await request.json(); } catch(e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const { recoveryEmail } = body;
        if (!recoveryEmail || typeof recoveryEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail.trim())) {
          return jsonResponse({ success: false, error: 'Please enter a valid email address (e.g. you@gmail.com).' }, 400);
        }

        const cleanRecovery = recoveryEmail.trim().toLowerCase();
        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        accData.recoveryEmail = cleanRecovery;
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));

        return jsonResponse({
          success: true,
          message: 'Recovery email updated successfully!',
          recoveryEmail: cleanRecovery
        });
      }

      // 10C. Upload / Update Profile Avatar
      if (pathname === '/account/avatar' && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        // Per-account upload rate limit (10 uploads / 10 minutes)
        const rlKey = `avatar_rl:${authenticatedAddress}`;
        const rlRaw = await env.MAIL_KV.get(rlKey);
        const rlCount = rlRaw ? parseInt(rlRaw, 10) || 0 : 0;
        if (rlCount >= 10) {
          return jsonResponse({ success: false, error: 'Too many uploads. Please wait a few minutes and try again.' }, 429);
        }

        const contentType = request.headers.get('content-type') || '';
        const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB

        let fileBlob = null;
        let fileName = 'avatar.png';

        if (contentType.includes('multipart/form-data')) {
          const form = await request.formData();
          const f = form.get('file');
          if (!f || typeof f === 'string') {
            return jsonResponse({ success: false, error: 'Please select an image file.' }, 400);
          }
          if (!ALLOWED_IMAGE_TYPES.includes((f.type || '').toLowerCase())) {
            return jsonResponse({ success: false, error: 'Only JPG, PNG, WebP, or GIF images are allowed.' }, 400);
          }
          if (f.size > MAX_AVATAR_BYTES) {
            return jsonResponse({ success: false, error: 'Image must be smaller than 3 MB.' }, 400);
          }
          fileBlob = f;
          fileName = f.name || fileName;
        } else {
          return jsonResponse({ success: false, error: 'Invalid upload format. Please upload an image file.' }, 400);
        }

        const cloudName = env.MEDIA_CLOUD_NAME || 'dm5gwdq74';
        const uploadPreset = env.MEDIA_UPLOAD_PRESET || 'ml_default';

        const upstreamForm = new FormData();
        upstreamForm.append('file', fileBlob, fileName);
        upstreamForm.append('upload_preset', uploadPreset);
        upstreamForm.append('folder', 'mailflux-avatars');

        const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
          method: 'POST',
          body: upstreamForm
        });

        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData.secure_url) {
          console.error('Avatar upstream upload failed:', uploadRes.status, uploadData?.error?.message || 'unknown');
          return jsonResponse({ success: false, error: 'Could not upload profile photo. Please try again.' }, 502);
        }

        // Optimize delivered avatar URL (256x256 square crop, guaranteed WebP delivery)
        const rawSecureUrl = String(uploadData.secure_url);
        const optimizedUrl = rawSecureUrl.includes('/image/upload/')
          ? rawSecureUrl.replace('/image/upload/', '/image/upload/c_fill,w_256,h_256,g_face,f_webp,q_auto:good/')
          : rawSecureUrl;

        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        accData.avatarUrl = optimizedUrl;
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));
        await env.MAIL_KV.put(rlKey, String(rlCount + 1), { expirationTtl: 600 });

        return jsonResponse({
          success: true,
          message: 'Profile photo updated.',
          avatarUrl: optimizedUrl
        });
      }

      // 10D. Remove Profile Avatar
      if (pathname === '/account/avatar' && method === 'DELETE') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        accData.avatarUrl = null;
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));

        return jsonResponse({
          success: true,
          message: 'Profile photo removed.',
          avatarUrl: null
        });
      }

      // 10E. Update Display Name (Profile)
      if (pathname === '/account/profile' && (method === 'POST' || method === 'PATCH')) {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const rawName = typeof body.fullName === 'string' ? body.fullName : '';
        const cleanName = rawName.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        accData.fullName = cleanName || null;
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));

        return jsonResponse({
          success: true,
          message: 'Profile updated.',
          fullName: accData.fullName
        });
      }

      // 10F. Change Password (requires current password + new + confirm)
      if (pathname === '/account/change-password' && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const oldPass = typeof body.oldPassword === 'string' ? body.oldPassword.trim() : '';
        const newPass = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
        const confirmPass = typeof body.confirmPassword === 'string' ? body.confirmPassword.trim() : '';

        if (!oldPass || !newPass || !confirmPass) {
          return jsonResponse({ success: false, error: 'Please fill in current, new, and confirm password.' }, 400);
        }
        if (newPass.length < 8) {
          return jsonResponse({ success: false, error: 'New password must be at least 8 characters long.' }, 400);
        }
        if (newPass !== confirmPass) {
          return jsonResponse({ success: false, error: 'New password and confirm password do not match.' }, 400);
        }
        if (oldPass === newPass) {
          return jsonResponse({ success: false, error: 'New password must be different from your current password.' }, 400);
        }

        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        const oldHash = await hashPassword(oldPass);
        if (!timingSafeEqualStr(accData.passwordHash, oldHash)) {
          return jsonResponse({ success: false, error: 'Current password is incorrect.' }, 401);
        }

        const newHash = await hashPassword(newPass);
        accData.passwordHash = newHash;
        accData.passwordChangedAt = Date.now();
        accData.updatedAt = new Date().toISOString();
        await env.MAIL_KV.put(accountKey, JSON.stringify(accData));

        const newSid = await createServerSession(env, authenticatedAddress);
        const vault = addSessionToVault(vaultState, authenticatedAddress, newSid);
        return jsonResponse({
          success: true,
          message: 'Password updated successfully.'
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(vault) });
      }

      // 10G. Sender Blocklist (GET / POST / DELETE)
      if (pathname === '/account/blocklist') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        const blKey = `blocklist:${authenticatedAddress}`;

        if (method === 'GET') {
          const raw = await env.MAIL_KV.get(blKey);
          const blocked = raw ? (JSON.parse(raw) || []) : [];
          return jsonResponse({ success: true, blocked: Array.isArray(blocked) ? blocked : [] });
        }

        if (method === 'POST') {
          let body = {};
          try { body = await request.json(); } catch (e) {
            return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
          }

          let entry = String(body.entry || '').trim().toLowerCase().replace(/\s+/g, '');
          if (!entry) {
            return jsonResponse({ success: false, error: 'Enter an email address or domain (e.g. spam@example.com or @example.com).' }, 400);
          }

          const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry);
          const isDomain = /^@?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(entry);
          if (!isEmail && !isDomain) {
            return jsonResponse({ success: false, error: 'Invalid email or domain format.' }, 400);
          }
          if (!isEmail && !entry.startsWith('@')) {
            entry = '@' + entry;
          }

          const raw = await env.MAIL_KV.get(blKey);
          let list = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(list)) list = [];

          if (list.includes(entry)) {
            return jsonResponse({ success: true, blocked: list, message: 'Already blocked.' });
          }
          if (list.length >= 200) {
            return jsonResponse({ success: false, error: 'Blocklist limit reached (200 entries max).' }, 400);
          }

          list.unshift(entry);
          await env.MAIL_KV.put(blKey, JSON.stringify(list));
          return jsonResponse({ success: true, blocked: list, message: `Blocked ${entry}` });
        }

        if (method === 'DELETE') {
          let entry = (url.searchParams.get('entry') || '').trim().toLowerCase();
          if (!entry) {
            try {
              const body = await request.json();
              entry = String(body.entry || '').trim().toLowerCase();
            } catch (e) {}
          }
          if (!entry) {
            return jsonResponse({ success: false, error: 'Entry to unblock is required.' }, 400);
          }

          const raw = await env.MAIL_KV.get(blKey);
          let list = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(list)) list = [];
          list = list.filter(x => String(x).toLowerCase() !== entry);
          await env.MAIL_KV.put(blKey, JSON.stringify(list));
          return jsonResponse({ success: true, blocked: list, message: `Unblocked ${entry}` });
        }
      }

      // 10H. Delete Account Permanently (requires current password confirmation)
      if (pathname === '/account/delete' && method === 'POST') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required. Please sign in.' }, 401);
        }

        let body = {};
        try { body = await request.json(); } catch (e) {
          return jsonResponse({ success: false, error: 'Invalid JSON request' }, 400);
        }

        const password = typeof body.password === 'string' ? body.password.trim() : '';
        if (!password || body.confirm !== true) {
          return jsonResponse({ success: false, error: 'Current password and confirmation are required.' }, 400);
        }

        const accountKey = `acc:${authenticatedAddress}`;
        const accRaw = await env.MAIL_KV.get(accountKey);
        if (!accRaw) {
          return jsonResponse({ success: false, error: 'Account not found.' }, 404);
        }

        const accData = JSON.parse(accRaw);
        const passHash = await hashPassword(password);
        if (!timingSafeEqualStr(accData.passwordHash, passHash)) {
          return jsonResponse({ success: false, error: 'Incorrect password. Account was not deleted.' }, 401);
        }

        // Delete R2 email bodies & D1 messages for this recipient
        if (env.MAIL_DB) {
          try {
            const msgRows = await env.MAIL_DB.prepare(
              'SELECT id FROM messages WHERE recipient = ?'
            ).bind(authenticatedAddress).all();
            const ids = (msgRows && Array.isArray(msgRows.results)) ? msgRows.results.map(r => r.id) : [];

            if (env.MAIL_R2) {
              for (const id of ids) {
                await env.MAIL_R2.delete(`bodies/${id}.json`).catch(() => {});
                await deleteMessageAttachmentsR2(env, id);
              }
            }

            await env.MAIL_DB.prepare('DELETE FROM messages WHERE recipient = ?').bind(authenticatedAddress).run();
          } catch (delErr) {
            console.warn('Account delete D1/R2 cleanup notice:', delErr);
          }
        }

        // Delete KV keys for this account
        for (const k of [
          `acc:${authenticatedAddress}`,
          `inbox:${authenticatedAddress}`,
          `sent:${authenticatedAddress}`,
          `trash:${authenticatedAddress}`,
          `drafts:${authenticatedAddress}`,
          `deleted:${authenticatedAddress}`,
          `blocklist:${authenticatedAddress}`,
          `gdrive:${authenticatedAddress}`,
          `avatar_rl:${authenticatedAddress}`
        ]) {
          await env.MAIL_KV.delete(k).catch(() => {});
        }

        if (activeSessionId) {
          await env.MAIL_KV.delete(`sess:${activeSessionId}`).catch(() => {});
        }
        const nextS = { ...vaultState.s };
        if (nextS[authenticatedAddress]) {
          await env.MAIL_KV.delete(`sess:${nextS[authenticatedAddress]}`).catch(() => {});
          delete nextS[authenticatedAddress];
        }
        const remainingKeys = Object.keys(nextS);
        const nextVault = { a: remainingKeys[0] || '', s: nextS };

        return jsonResponse({
          success: true,
          message: 'Your account and all emails have been permanently deleted.'
        }, 200, { 'Set-Cookie': buildVaultCookieHeader(nextVault) });
      }

      // 11. Mailbox Full Database Sync & Export (Cross-Device Multi-User Sync)
      if (pathname === '/mailbox/db' && method === 'GET') {
        if (!authenticatedAddress) {
          return jsonResponse({ success: false, error: 'Authorization header required.' }, 401);
        }

        const sentKey = `sent:${authenticatedAddress}`;
        const gdriveKey = `gdrive:${authenticatedAddress}`;

        const inbox = await getAuthoritativeInbox(env, authenticatedAddress);
        const rawSent = await env.MAIL_KV.get(sentKey);
        const rawGdrive = await env.MAIL_KV.get(gdriveKey);

        const sent = rawSent ? JSON.parse(rawSent) : [];
        const gdrive = rawGdrive ? JSON.parse(rawGdrive) : null;

        return jsonResponse({
          success: true,
          address: authenticatedAddress,
          gdrive,
          inbox,
          sent,
          storageLimitMb: 60,
          totalEmails: inbox.length + sent.length,
          lastSync: new Date().toISOString()
        });
      }

      return jsonResponse({ success: false, error: `Endpoint ${method} /${pathname} not found` }, 404);

    } catch(err) {
      return jsonResponse({ success: false, error: err.message }, 500);
    }
  },

  // -------------------------------------------------------------
  // 3. DAILY 60-DAY AUTO-CLEANUP CRON HANDLER
  // -------------------------------------------------------------
  async scheduled(event, rawEnv, ctx) {
    const env = createSmartEnv(rawEnv);
    const cronExpr = event && event.cron ? String(event.cron) : '';
    try {
      await processDueScheduledEmails(env, ctx);
    } catch (qErr) {
      console.warn('Scheduled email dispatch error:', qErr && qErr.message);
    }
    if (cronExpr === '*/5 * * * *') return;
    const RETENTION_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
    const cutoffTs = Date.now() - RETENTION_MS;
    const rlCutoffTs = Date.now() - (24 * 60 * 60 * 1000); // 1 day for rate limit keys

    try {
      if (env.MAIL_DB) {
        // 0. 15-day Trash auto-cleanup (permanently remove expired trashed emails)
        let deletedTrashCount = 0;
        const trashCutoffTs = Date.now() - TRASH_RETENTION_MS;
        try {
          const trashRows = await env.MAIL_DB.prepare(
            "SELECT k, v FROM kv_store WHERE k LIKE 'trash:%' LIMIT 500"
          ).all();
          for (const row of (trashRows?.results || [])) {
            const addr = String(row.k || '').replace(/^trash:/, '').trim().toLowerCase();
            if (!addr) continue;
            let arr = [];
            try { arr = JSON.parse(row.v || '[]'); } catch (e) {}
            if (!Array.isArray(arr) || arr.length === 0) continue;
            const keep = [];
            const expiredIds = [];
            for (const m of arr) {
              if (!m || !m.id) continue;
              const tTs = Number(m.trashedTs) || (m.trashedAt ? new Date(m.trashedAt).getTime() : Date.now());
              if (tTs <= trashCutoffTs) {
                expiredIds.push(m.id);
              } else {
                keep.push(m);
              }
            }
            if (expiredIds.length > 0) {
              for (const expId of expiredIds) {
                await deleteMessageArtifacts(env, addr, expId);
                deletedTrashCount++;
              }
              await addToDeletedSet(env, addr, expiredIds);
              await env.MAIL_DB.prepare(
                'UPDATE kv_store SET v = ?, updated_at = ? WHERE k = ?'
              ).bind(JSON.stringify(keep), Date.now(), row.k).run();
            }
          }
        } catch (trashErr) {
          console.warn('15-day trash cleanup error:', trashErr.message);
        }

        // 0B. 30-day Drafts auto-cleanup
        let deletedDraftsCount = 0;
        const draftCutoffTs = Date.now() - DRAFT_RETENTION_MS;
        try {
          const draftRows = await env.MAIL_DB.prepare(
            "SELECT k, v FROM kv_store WHERE k LIKE 'drafts:%' LIMIT 500"
          ).all();
          for (const row of (draftRows?.results || [])) {
            let arr = [];
            try { arr = JSON.parse(row.v || '[]'); } catch (e) {}
            if (!Array.isArray(arr) || arr.length === 0) continue;
            const keep = arr.filter(d => {
              if (!d || !d.id) return false;
              const uTs = Number(d.updatedTs) || (d.updatedAt ? new Date(d.updatedAt).getTime() : Date.now());
              return uTs > draftCutoffTs;
            });
            if (keep.length !== arr.length) {
              deletedDraftsCount += (arr.length - keep.length);
              await env.MAIL_DB.prepare(
                'UPDATE kv_store SET v = ?, updated_at = ? WHERE k = ?'
              ).bind(JSON.stringify(keep), Date.now(), row.k).run();
            }
          }
        } catch (draftErr) {
          console.warn('30-day drafts cleanup error:', draftErr.message);
        }

        // 0C. 15-day Sent attachments auto-cleanup (keeps Sent email body for 60 days; active Pro retains 365 days!)
        const activeProEmails = await getActiveProEmailSet(env);
        let deletedSentAttsCount = 0;
        const sentAttCutoffTs = Date.now() - SENT_ATTACHMENT_RETENTION_MS;
        const proCutoffTs = Date.now() - PRO_RETENTION_MS;
        if (env.MAIL_R2) {
          try {
            const oldSentRows = await env.MAIL_DB.prepare(
              "SELECT id, recipient FROM messages WHERE (folder = 'sent' OR (folder = 'trash' AND id LIKE 'sent_%')) AND timestamp < ? LIMIT 500"
            ).bind(sentAttCutoffTs).all();
            for (const sRow of (oldSentRows?.results || [])) {
              if (!sRow || !sRow.id) continue;
              const recAddr = String(sRow.recipient || '').trim().toLowerCase();
              if (recAddr && activeProEmails.has(recAddr)) continue;
              try {
                const bodyObj = await env.MAIL_R2.get(`bodies/${sRow.id}.json`);
                if (bodyObj) {
                  const parsedBody = await bodyObj.json();
                  if (parsedBody && !parsedBody.attachmentsExpired && Array.isArray(parsedBody.attachments) && parsedBody.attachments.length > 0) {
                    await deleteMessageAttachmentsR2(env, sRow.id);
                    await env.MAIL_R2.put(`bodies/${sRow.id}.json`, JSON.stringify({
                      ...parsedBody,
                      attachments: [],
                      attachmentsExpired: true
                    }), { httpMetadata: { contentType: 'application/json' } });
                    deletedSentAttsCount += parsedBody.attachments.length;
                  }
                }
              } catch (itemErr) {}
            }
            // Mark expired flags in sent:* KV lists
            const sentListRows = await env.MAIL_DB.prepare(
              "SELECT k, v FROM kv_store WHERE k LIKE 'sent:%' LIMIT 300"
            ).all();
            for (const sListRow of (sentListRows?.results || [])) {
              try {
                const sOwner = String(sListRow.k || '').replace(/^sent:/, '').trim().toLowerCase();
                if (sOwner && activeProEmails.has(sOwner)) continue;
                const arr = JSON.parse(sListRow.v || '[]');
                if (!Array.isArray(arr) || arr.length === 0) continue;
                let changed = false;
                const updated = arr.map(m => {
                  const mTs = Number(m.timestamp) || (m.createdAt ? new Date(m.createdAt).getTime() : Date.now());
                  if ((m.hasAttachments || m.attachmentCount > 0) && !m.attachmentsExpired && mTs <= sentAttCutoffTs) {
                    changed = true;
                    return { ...m, hasAttachments: false, attachmentCount: 0, attachmentsExpired: true };
                  }
                  return m;
                });
                if (changed) {
                  await env.MAIL_DB.prepare('UPDATE kv_store SET v = ?, updated_at = ? WHERE k = ?')
                    .bind(JSON.stringify(updated), Date.now(), sListRow.k).run();
                }
              } catch (listErr) {}
            }
          } catch (sentAttErr) {
            console.warn('15-day sent attachment cleanup error:', sentAttErr.message);
          }
        }

        // 1. Delete R2 objects for expired messages if MAIL_R2 is bound (active Pro retains 365 days)
        if (env.MAIL_R2) {
          try {
            const oldRows = await env.MAIL_DB.prepare(
              'SELECT id, recipient, timestamp FROM messages WHERE timestamp < ? LIMIT 500'
            ).bind(cutoffTs).all();
            const oldIds = (oldRows && Array.isArray(oldRows.results))
              ? oldRows.results
                  .filter(r => {
                    const rec = String(r.recipient || '').trim().toLowerCase();
                    if (rec && activeProEmails.has(rec)) return Number(r.timestamp || 0) < proCutoffTs;
                    return true;
                  })
                  .map(r => r.id)
              : [];
            for (const oldId of oldIds) {
              await env.MAIL_R2.delete(`bodies/${oldId}.json`).catch(() => {});
              await deleteMessageAttachmentsR2(env, oldId);
            }
          } catch (e) {}
        }

        // 2. Delete messages older than 60 days from D1 (skip active Pro unless > 365 days)
        const delMsgs = activeProEmails.size === 0
          ? await env.MAIL_DB.prepare('DELETE FROM messages WHERE timestamp < ?').bind(cutoffTs).run()
          : await env.MAIL_DB.prepare(
              `DELETE FROM messages WHERE timestamp < ? OR (timestamp < ? AND LOWER(recipient) NOT IN (${Array.from(activeProEmails).map(() => '?').join(',')}))`
            ).bind(proCutoffTs, cutoffTs, ...Array.from(activeProEmails)).run();

        // 3. Clean expired body:*, rate-limit, and session keys from kv_store
        await env.MAIL_DB.prepare(
          "DELETE FROM kv_store WHERE (k LIKE 'body:%' AND updated_at < ?) OR (k LIKE 'rl:%' AND updated_at < ?) OR (k LIKE 'sess:%' AND updated_at < ?)"
        ).bind(cutoffTs, rlCutoffTs, Date.now() - (SESSION_TTL_SEC * 1000)).run();

        // 4. Trim 60+ day old items from inbox:* and sent:* lists
        const listRows = await env.MAIL_DB.prepare(
          "SELECT k, v FROM kv_store WHERE k LIKE 'inbox:%' OR k LIKE 'sent:%' LIMIT 300"
        ).all();
        for (const row of (listRows?.results || [])) {
          try {
            const arr = JSON.parse(row.v || '[]');
            if (!Array.isArray(arr) || arr.length === 0) continue;
            const ownerAddr = String(row.k || '').replace(/^(inbox|sent):/, '').trim().toLowerCase();
            const effectiveCutoff = (ownerAddr && activeProEmails.has(ownerAddr)) ? proCutoffTs : cutoffTs;
            const filtered = arr.filter(m => {
              const t = m.timestamp || (m.createdAt ? new Date(m.createdAt).getTime() : Date.now());
              return t >= effectiveCutoff;
            });
            if (filtered.length !== arr.length) {
              await env.MAIL_DB.prepare(
                'UPDATE kv_store SET v = ?, updated_at = ? WHERE k = ?'
              ).bind(JSON.stringify(filtered), Date.now(), row.k).run();
            }
          } catch (e) {}
        }

        console.log('Daily auto-cleanup completed:', { deletedTrash: deletedTrashCount, deletedDrafts: deletedDraftsCount, deletedSentAttachments: deletedSentAttsCount, deletedMessages: delMsgs?.meta?.changes || 0, cutoffIso: new Date(cutoffTs).toISOString() });
      }
    } catch (err) {
      console.error('Scheduled cleanup error:', err.message);
    }
  }
};
