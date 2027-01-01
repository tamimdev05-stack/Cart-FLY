
function updateUnreadCountBadge() {
  const unreadCount = messages.filter(m => !m.seen).length;
  if (unreadBadge) {
    unreadBadge.textContent = messages.length;
    if (messages.length > 0) {
      unreadBadge.classList.remove('hidden');
    } else {
      unreadBadge.classList.add('hidden');
    }
    if (unreadCount > 0) {
      unreadBadge.classList.add('has-unread');
      unreadBadge.title = `${messages.length} messages (${unreadCount} unread)`;
    } else {
      unreadBadge.classList.remove('has-unread');
      unreadBadge.title = `${messages.length} messages`;
    }
  }
}

// Coveset Client
let currentAccount = null;
let messages = [];
let activeMessageId = null;
let countdownInterval = null;
let currentActiveDomain = '';

// DOM Elements
const loggedOutButtons = document.getElementById('loggedOutButtons');
const navSignInBtn = document.getElementById('navSignInBtn');
const navSignUpBtn = document.getElementById('navSignUpBtn');

const profileContainer = document.getElementById('profileContainer');
const profileBtn = document.getElementById('profileBtn');
const profileDropdown = document.getElementById('profileDropdown');
const navAvatar = document.getElementById('navAvatar');
const navUsername = document.getElementById('navUsername');

// Dropdown Elements
const dropdownAvatar = document.getElementById('dropdownAvatar');
const dropdownEmail = document.getElementById('dropdownEmail');
const dropdownCopyEmailBtn = document.getElementById('dropdownCopyEmailBtn');
const dropdownCopyEmailText = document.getElementById('dropdownCopyEmailText');
const dropdownPasswordText = document.getElementById('dropdownPasswordText');
const dropdownTogglePassBtn = document.getElementById('dropdownTogglePassBtn');
const dropdownCopyPassBtn = document.getElementById('dropdownCopyPassBtn');
const savedCountBadge = document.getElementById('savedCountBadge');
const dropdownRecentList = document.getElementById('dropdownRecentList');
const dropdownCreateNewBtn = document.getElementById('dropdownCreateNewBtn');
const dropdownLoginOtherBtn = document.getElementById('dropdownLoginOtherBtn');
const dropdownSignOutBtn = document.getElementById('dropdownSignOutBtn');


// Main Views
const mandatoryAuthView = document.getElementById('mandatoryAuthView');
const inboxWorkspace = document.getElementById('inboxWorkspace');

// Landing Auth Elements (100% User Design Spec)
const fSignin = document.getElementById('f-signin');
const fCreate = document.getElementById('f-create');
const siEmail = document.getElementById('si-email');
const siPass = document.getElementById('si-pass');
const crUser = document.getElementById('cr-user');
const crPass = document.getElementById('cr-pass');
const tSignin = document.getElementById('t-signin');
const tCreate = document.getElementById('t-create');

// Workspace Message List Elements
const unreadBadge = document.getElementById('unreadBadge');
const manualRefreshBtn = document.getElementById('manualRefreshBtn');
const manualRefreshIcon = document.getElementById('manualRefreshIcon');
const filterMessagesInput = document.getElementById('filterMessagesInput');
const messagesContainer = document.getElementById('messagesContainer');

// Nav Search Bar Elements
const navSearchContainer = document.getElementById('navSearchContainer');
const topSearchInput = document.getElementById('topSearchInput');
const topSearchClearBtn = document.getElementById('topSearchClearBtn');

function getSearchQuery() {
  if (topSearchInput && topSearchInput.value) return topSearchInput.value.trim();
  if (filterMessagesInput && filterMessagesInput.value) return filterMessagesInput.value.trim();
  return '';
}

// Folder State & Elements
let currentFolder = 'inbox'; // 'inbox' | 'sent' | 'drafts' | 'trash'
let sentMessages = [];
let draftsList = [];
let trashMessages = [];
let hasLoadedInboxOnce = false;
let hasLoadedSentOnce = false;
let hasLoadedDraftsOnce = false;
let hasLoadedTrashOnce = false;
let activeDraftId = null;
let draftSaveTimer = null;
let draftSavingPromise = null;
const tabInbox = document.getElementById('tabInbox');
const tabSent = document.getElementById('tabSent');
const tabDrafts = document.getElementById('tabDrafts');
const tabTrash = document.getElementById('tabTrash');
const sentBadge = document.getElementById('sentBadge');
const draftsBadge = document.getElementById('draftsBadge');
const trashBadge = document.getElementById('trashBadge');
const composeDraftStatus = document.getElementById('composeDraftStatus');
const trashInfoBar = document.getElementById('trashInfoBar');
const btnEmptyTrash = document.getElementById('btnEmptyTrash');
const btnRestoreMessage = document.getElementById('btnRestoreMessage');
const btnBannerRestoreMessage = document.getElementById('btnBannerRestoreMessage');
const btnDeleteMessageLabel = document.getElementById('btnDeleteMessageLabel');
const trashReaderBanner = document.getElementById('trashReaderBanner');
const trashReaderBannerText = document.getElementById('trashReaderBannerText');
let toastTimerId = null;

// Reader Elements
const readerPlaceholder = document.getElementById('readerPlaceholder');

const readerPane = document.getElementById('readerPane');
const readerSubject = document.getElementById('readerSubject');
const btnDeleteMessage = document.getElementById('btnDeleteMessage');
const senderAvatar = document.getElementById('senderAvatar');
const senderName = document.getElementById('senderName');
const senderEmail = document.getElementById('senderEmail');
const recipientAddress = document.getElementById('recipientAddress');
const messageDate = document.getElementById('messageDate');

let emailFrame = document.getElementById('emailFrame');
let lastEmailFrameSrcdoc = null;
function clearEmailFrame() {
  lastEmailFrameSrcdoc = null;
  const current = document.getElementById('emailFrame');
  if (current) {
    current.removeAttribute('src');
    current.srcdoc = '';
    emailFrame = current;
  }
}
function setEmailFrameHtml(processedHtml) {
  const current = document.getElementById('emailFrame');
  if (!current) return;
  const nextHtml = typeof processedHtml === 'string' ? processedHtml : '';
  if (lastEmailFrameSrcdoc === nextHtml && current.srcdoc === nextHtml && current.isConnected) {
    emailFrame = current;
    return;
  }
  const fresh = document.createElement('iframe');
  fresh.id = 'emailFrame';
  fresh.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
  fresh.setAttribute('referrerpolicy', 'no-referrer');
  fresh.setAttribute('title', 'Email content');
  fresh.style.colorScheme = 'light';
  current.replaceWith(fresh);
  emailFrame = fresh;
  void fresh.offsetHeight;
  fresh.srcdoc = nextHtml;
  lastEmailFrameSrcdoc = nextHtml;
}
const panePreview = document.getElementById('panePreview');
const paneText = document.getElementById('paneText');
const btnViewHtml = document.getElementById('btnViewHtml');
const btnViewText = document.getElementById('btnViewText');
const btnReplyMessage = document.getElementById('btnReplyMessage');
const textPreviewBody = document.getElementById('textPreviewBody');
const sourcePreviewBody = document.getElementById('sourcePreviewBody');
const toastEl = document.getElementById('toast');
let activeLoadedMessage = null;
let syncIntervalId = null;
let lastInboxPollAt = 0;
let isPassRevealed = false;

// Modal Elements
const authModal = document.getElementById('authModal');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const modalTabCreate = document.getElementById('modalTabCreate');
const modalTabLogin = document.getElementById('modalTabLogin');
const modalCreateForm = document.getElementById('modalCreateForm');
const modalLoginForm = document.getElementById('modalLoginForm');
const modalRegFullName = document.getElementById('modalRegFullName');
const modalRegUsername = document.getElementById('modalRegUsername');
const modalRegDomainSelect = document.getElementById('modalRegDomainSelect');
const modalRegPassword = document.getElementById('modalRegPassword');
const modalToggleRegPass = document.getElementById('modalToggleRegPass');
const modalRegPasswordConfirm = document.getElementById('modalRegPasswordConfirm');
const modalToggleRegPassConfirm = document.getElementById('modalToggleRegPassConfirm');
const modalLoginEmail = document.getElementById('modalLoginEmail');
const modalLoginPass = document.getElementById('modalLoginPass');
const modalToggleLoginPass = document.getElementById('modalToggleLoginPass');

// Compose Modal Elements
const composeModal = document.getElementById('composeModal');
const btnOpenCompose = document.getElementById('btnOpenCompose');
const composeMaximizeBtn = document.getElementById('composeMaximizeBtn');
const composeCloseBtn = document.getElementById('composeCloseBtn');
const composeCancelBtn = document.getElementById('composeCancelBtn');
const composeForm = document.getElementById('composeForm');
const composeFromAddress = document.getElementById('composeFromAddress');
const composeToInput = document.getElementById('composeToInput');
const composeToggleCc = document.getElementById('composeToggleCc');
const composeToggleBcc = document.getElementById('composeToggleBcc');
const composeCcField = document.getElementById('composeCcField');
const composeBccField = document.getElementById('composeBccField');
const composeCcInput = document.getElementById('composeCcInput');
const composeBccInput = document.getElementById('composeBccInput');
const readerCcLine = document.getElementById('readerCcLine');
const readerCcAddress = document.getElementById('readerCcAddress');
const readerBccLine = document.getElementById('readerBccLine');
const readerBccAddress = document.getElementById('readerBccAddress');
const composeSubjectInput = document.getElementById('composeSubjectInput');
const composeBodyInput = document.getElementById('composeBodyInput');
const composeEditor = document.getElementById('composeEditor');
const composeRteToolbar = document.getElementById('composeRteToolbar');
const rteBlockSelect = document.getElementById('rteBlockSelect');
const rteFontSelect = document.getElementById('rteFontSelect');
const rteSizeSelect = document.getElementById('rteSizeSelect');
const rteForeColor = document.getElementById('rteForeColor');
const rteBackColor = document.getElementById('rteBackColor');
const rteForeBar = document.getElementById('rteForeBar');
const rteBackBar = document.getElementById('rteBackBar');
const rteQuoteBtn = document.getElementById('rteQuoteBtn');
const rteCodeBtn = document.getElementById('rteCodeBtn');
const rteLinkBtn = document.getElementById('rteLinkBtn');
const rteUnlinkBtn = document.getElementById('rteUnlinkBtn');
const composeLinkBar = document.getElementById('composeLinkBar');
const composeLinkUrlInput = document.getElementById('composeLinkUrlInput');
const composeLinkApplyBtn = document.getElementById('composeLinkApplyBtn');
const composeLinkCancelBtn = document.getElementById('composeLinkCancelBtn');
let savedRteRange = null;

function sanitizeComposeStyle(rawStyle) {
  const safeDecls = [];
  const stripped = String(rawStyle || '').replace(/\/\*[\s\S]*?\*\//g, '');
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

function sanitizeComposeHtml(rawHtml) {
  if (!rawHtml) return '';
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
    const root = doc.body.firstChild;
    if (!root) return '';
    const forbidTags = [
      'script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select',
      'meta', 'link', 'base', 'svg', 'math', 'noscript', 'template',
      'img', 'picture', 'source', 'video', 'audio', 'track', 'canvas', 'applet',
      'frame', 'frameset', 'area', 'map', 'portal', 'head', 'title', 'xml', 'marquee'
    ];
    forbidTags.forEach(tag => root.querySelectorAll(tag).forEach(el => el.remove()));
    const forbidAttrs = new Set([
      'srcdoc', 'id', 'class', 'src', 'srcset', 'imagesrcset',
      'formaction', 'action', 'xlink:href', 'poster', 'background', 'ping',
      'data', 'codebase', 'dynsrc', 'lowsrc', 'usemap', 'longdesc', 'manifest',
      'autofocus', 'target', 'rel'
    ]);
    root.querySelectorAll('*').forEach(el => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = String(attr.value || '').trim();
        if (name.startsWith('on') || name.startsWith('xmlns') || name.endsWith(':href') || forbidAttrs.has(name)) {
          el.removeAttribute(attr.name);
        } else if (name === 'href') {
          if (el.tagName !== 'A') {
            el.removeAttribute(attr.name);
            continue;
          }
          const compact = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
          if (/^(javascript:|vbscript:|data:text\/html|data:image\/svg)/i.test(compact) || !/^(https?:|mailto:|tel:|#)/i.test(compact)) {
            el.setAttribute(attr.name, '#');
          }
        } else if (name === 'style') {
          const cleaned = sanitizeComposeStyle(val);
          if (cleaned) el.setAttribute('style', cleaned);
          else el.removeAttribute('style');
        }
      }
      if (el.tagName === 'A') {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    });
    return root.innerHTML.trim();
  } catch (e) {
    return escapeHtml(String(rawHtml).replace(/<[^>]*>/g, ''));
  }
}

function getComposePlainText() {
  if (composeEditor) {
    const raw = (composeEditor.innerText || '').replace(/\u00a0/g, ' ');
    return raw.trim();
  }
  return composeBodyInput ? composeBodyInput.value.trim() : '';
}

function getComposeHtml() {
  if (composeEditor) {
    const raw = sanitizeComposeHtml(composeEditor.innerHTML || '');
    const stripped = raw.replace(/<br\s*\/?>/gi, '').replace(/&nbsp;/gi, ' ').replace(/<[^>]*>/g, '').trim();
    return stripped ? raw : '';
  }
  return '';
}

function syncComposeHiddenTextarea() {
  if (composeBodyInput) composeBodyInput.value = getComposePlainText();
}

function setComposeContent(html = '', plainText = '') {
  if (composeEditor) {
    if (html) {
      composeEditor.innerHTML = sanitizeComposeHtml(html);
    } else if (plainText) {
      composeEditor.innerHTML = escapeHtml(plainText).replace(/\n/g, '<br>');
    } else {
      composeEditor.innerHTML = '';
    }
  }
  if (composeBodyInput) composeBodyInput.value = plainText || getComposePlainText();
  if (composeLinkBar) composeLinkBar.classList.add('hidden');
}
const composeSubmitBtn = document.getElementById('composeSubmitBtn');
const composeAttachBtn = document.getElementById('composeAttachBtn');
const composeFileInput = document.getElementById('composeFileInput');
const composeAttachQuota = document.getElementById('composeAttachQuota');
const composeAttachList = document.getElementById('composeAttachList');
const readerAttachmentsBar = document.getElementById('readerAttachmentsBar');

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB strict total per email
const MAX_ATTACHMENTS_COUNT = 10;
const BLOCKED_ATT_EXTS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'psm1', 'reg', 'hta', 'jar', 'dll', 'sys', 'sh', 'php',
  'html', 'htm', 'xhtml', 'shtml', 'mhtml', 'svg', 'svgz', 'xml', 'lnk'
]);
let composeAttachments = [];

function getComposeAttachmentsBytes() {
  return composeAttachments.reduce((sum, f) => sum + (f.size || 0), 0);
}

function resetComposeAttachments() {
  composeAttachments = [];
  if (composeFileInput) composeFileInput.value = '';
  renderComposeAttachments();
}

function renderComposeAttachments() {
  const totalBytes = getComposeAttachmentsBytes();
  if (composeAttachQuota) {
    const usedText = totalBytes > 0 ? formatStorageSize(totalBytes) : '0';
    composeAttachQuota.textContent = `${usedText} / 5 MB`;
    composeAttachQuota.classList.toggle('is-near-limit', totalBytes >= 4 * 1024 * 1024);
  }
  if (!composeAttachList) return;
  if (composeAttachments.length === 0) {
    composeAttachList.innerHTML = '';
    composeAttachList.classList.add('hidden');
    return;
  }
  composeAttachList.classList.remove('hidden');
  composeAttachList.innerHTML = '';
  composeAttachments.forEach((file, idx) => {
    const chip = document.createElement('div');
    chip.className = 'compose-attach-chip';
    chip.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
      </svg>
      <span class="compose-attach-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
      <span class="compose-attach-size">${formatStorageSize(file.size)}</span>
      <button type="button" class="compose-attach-remove" aria-label="Remove attachment" title="Remove">&times;</button>
    `;
    const rmBtn = chip.querySelector('.compose-attach-remove');
    if (rmBtn) {
      rmBtn.addEventListener('click', () => {
        composeAttachments.splice(idx, 1);
        renderComposeAttachments();
      });
    }
    composeAttachList.appendChild(chip);
  });
}

function addComposeFiles(fileList) {
  if (!fileList || fileList.length === 0) return;
  let total = getComposeAttachmentsBytes();
  let rejectedSize = false;
  let rejectedType = '';
  let rejectedCount = false;

  for (const file of Array.from(fileList)) {
    if (!file || !file.name) continue;
    const extIdx = file.name.lastIndexOf('.');
    const ext = extIdx !== -1 ? file.name.slice(extIdx + 1).toLowerCase() : '';
    if (ext && BLOCKED_ATT_EXTS.has(ext)) {
      rejectedType = file.name;
      continue;
    }
    if (composeAttachments.length >= MAX_ATTACHMENTS_COUNT) {
      rejectedCount = true;
      break;
    }
    if (total + file.size > MAX_ATTACHMENT_BYTES) {
      rejectedSize = true;
      continue;
    }
    if (file.size <= 0) continue;
    composeAttachments.push(file);
    total += file.size;
  }

  if (composeFileInput) composeFileInput.value = '';
  renderComposeAttachments();

  if (rejectedSize) {
    showToast('Total attachment size cannot exceed 5 MB per email.', { duration: 4000 });
  } else if (rejectedType) {
    showToast(`File type blocked for security: ${rejectedType}`, { duration: 4000 });
  } else if (rejectedCount) {
    showToast(`Maximum ${MAX_ATTACHMENTS_COUNT} attachments allowed per email.`, { duration: 4000 });
  }
}

// Cloud Storage Elements (10 GB R2 Pool · 60-day retention)
const sidebarStorageWidget = document.getElementById('sidebarStorageWidget');
const storageUsedText = document.getElementById('storageUsedText');
const storageProgressBar = document.getElementById('storageProgressBar');

// Session storage helpers (honors "Remember me")
let sessionRememberMe = true;

function getSavedAccountRaw() {
  try {
    const fromLocal = localStorage.getItem('mailtm_current_account');
    if (fromLocal) {
      sessionRememberMe = true;
      return fromLocal;
    }
    const fromSession = sessionStorage.getItem('mailtm_current_account');
    if (fromSession) {
      sessionRememberMe = false;
      return fromSession;
    }
  } catch (e) {}
  return null;
}

// =========================================================================
// v5.43: HttpOnly Cookie Auth + Cloudflare Turnstile + Remote Image Block
// =========================================================================
const TURNSTILE_SITEKEY = '0x4AAAAAAHJ_entgthXv7dzS';
const _turnstileWidgets = {};

function ensureTurnstileWidget(slot, containerId, action) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (_turnstileWidgets[slot] !== undefined) return;
  let attempts = 0;
  function tryRender() {
    if (_turnstileWidgets[slot] !== undefined) return;
    if (window.turnstile && typeof window.turnstile.render === 'function') {
      try {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
        _turnstileWidgets[slot] = window.turnstile.render(container, {
          sitekey: TURNSTILE_SITEKEY,
          action,
          theme
        });
      } catch (e) {}
      return;
    }
    if (attempts++ < 40) setTimeout(tryRender, 200);
  }
  tryRender();
}

function getTurnstileToken(slot) {
  try {
    const id = _turnstileWidgets[slot];
    if (id !== undefined && window.turnstile && typeof window.turnstile.getResponse === 'function') {
      return window.turnstile.getResponse(id) || '';
    }
  } catch (e) {}
  return '';
}

function resetTurnstileWidget(slot) {
  try {
    const id = _turnstileWidgets[slot];
    if (id !== undefined && window.turnstile && typeof window.turnstile.reset === 'function') {
      window.turnstile.reset(id);
    }
  } catch (e) {}
}

function authHeaders(extra = {}) {
  return { ...extra };
}

function persistCurrentAccount(account, rememberOverride) {
  const shouldRemember = typeof rememberOverride === 'boolean' ? rememberOverride : sessionRememberMe;
  sessionRememberMe = shouldRemember;
  try {
    // Store ONLY non-secret UI display fields (session lives in HttpOnly cookie, password never stored)
    const safeAccount = { ...(account || {}) };
    delete safeAccount.password;
    delete safeAccount.token;
    const serialized = JSON.stringify(safeAccount);
    if (shouldRemember) {
      localStorage.setItem('mailtm_current_account', serialized);
      sessionStorage.removeItem('mailtm_current_account');
    } else {
      sessionStorage.setItem('mailtm_current_account', serialized);
      localStorage.removeItem('mailtm_current_account');
    }
  } catch (e) {}
}

function clearSavedAccount() {
  try { localStorage.removeItem('mailtm_current_account'); } catch (e) {}
  try { sessionStorage.removeItem('mailtm_current_account'); } catch (e) {}
}

// Initialization
window.addEventListener('DOMContentLoaded', () => {
  purgeExpiredLocalMails();
  setupEventHandlers();

  // Restore session from HttpOnly cookie vault (+ seamless one-time legacy Bearer upgrade)
  const saved = getSavedAccountRaw();
  let legacyParsed = null;
  if (saved) {
    try { legacyParsed = JSON.parse(saved); } catch (e) {}
  }

  // Synchronously hydrate navbar name/avatar & active folder from cache to avoid "User" / blank flash
  if (legacyParsed && legacyParsed.address) {
    currentAccount = legacyParsed;
    const shortHandle = getShortName(legacyParsed.address);
    renderProfileAvatars();
    if (navUsername) {
      const displayLabel = legacyParsed.fullName
        ? legacyParsed.fullName.split(/\s+/)[0]
        : shortHandle;
      navUsername.textContent = displayLabel;
      navUsername.title = legacyParsed.fullName
        ? `${legacyParsed.fullName} (${legacyParsed.address})`
        : legacyParsed.address;
    }
    if (dropdownEmail) dropdownEmail.textContent = legacyParsed.address;
    if (profileContainer) profileContainer.classList.remove('hidden');
    if (loggedOutButtons) loggedOutButtons.classList.add('hidden');
    currentFolder = /\/trash(?:\/[^/]+)?\/?$/i.test(location.pathname || '')
      ? 'trash'
      : (/\/drafts\/?$/i.test(location.pathname || '')
          ? 'drafts'
          : (/\/sent(?:\/[^/]+)?\/?$/i.test(location.pathname || '') ? 'sent' : 'inbox'));
    if (tabInbox) tabInbox.classList.toggle('active', currentFolder === 'inbox');
    if (tabSent) tabSent.classList.toggle('active', currentFolder === 'sent');
    if (tabDrafts) tabDrafts.classList.toggle('active', currentFolder === 'drafts');
    if (tabTrash) tabTrash.classList.toggle('active', currentFolder === 'trash');
  }

  (async () => {
    try {
      const meHeaders = {};
      if (legacyParsed && legacyParsed.token) {
        meHeaders['Authorization'] = `Bearer ${legacyParsed.token}`;
      }
      const meRes = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        headers: meHeaders
      });
      const meData = await meRes.json().catch(() => ({}));
      if (meRes.ok && meData.success && meData.authenticated && meData.account) {
        currentAccount = meData.account;
        // Scrub any legacy token/password from browser storage immediately
        persistCurrentAccount(currentAccount);
        if (Array.isArray(meData.savedAccounts)) {
          try {
            localStorage.setItem('mailtm_recent_accounts', JSON.stringify(meData.savedAccounts.slice(0, MAX_SAVED_ACCOUNTS)));
          } catch (e) {}
        }
        document.documentElement.classList.add('has-session');
        renderActiveSession();
        startSyncLoop();
        loadDomains();
        return;
      }
    } catch (e) {}

    // No valid server session: clear stale UI cache and show Auth View
    clearSavedAccount();
    document.documentElement.classList.remove('has-session');
    renderLoggedOutView();
    loadDomains();
  })();
});

function setupEventHandlers() {
  // Profile Dropdown Toggle
  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isExpanded = profileBtn.getAttribute('aria-expanded') === 'true';
    toggleProfileDropdown(!isExpanded);
  });

  document.addEventListener('click', (e) => {
    if (!profileContainer.contains(e.target)) {
      toggleProfileDropdown(false);
    }
  });


  // Dropdown Copy Email
  const COPY_ICON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  const CHECK_ICON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  if (dropdownCopyEmailBtn) {
    dropdownCopyEmailBtn.addEventListener('click', () => {
      if (!currentAccount) return;
      navigator.clipboard.writeText(currentAccount.address);
      dropdownCopyEmailBtn.innerHTML = CHECK_ICON_SVG;
      showToast('Email address copied!');
      setTimeout(() => {
        dropdownCopyEmailBtn.innerHTML = COPY_ICON_SVG;
      }, 1500);
    });
  }

  // Dropdown Password reveal/copy intentionally disabled (plaintext passwords are never stored in browser)
  if (dropdownTogglePassBtn) {
    dropdownTogglePassBtn.style.display = 'none';
  }
  if (dropdownCopyPassBtn) {
    dropdownCopyPassBtn.style.display = 'none';
  }

  // Dropdown Menu Actions
  if (dropdownCreateNewBtn) {
    dropdownCreateNewBtn.addEventListener('click', () => {
      toggleProfileDropdown(false);
      openModal('create');
    });
  }

  if (dropdownLoginOtherBtn) {
    dropdownLoginOtherBtn.addEventListener('click', () => {
      toggleProfileDropdown(false);
      openModal('login');
    });
  }

  if (dropdownSignOutBtn) {
    dropdownSignOutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleProfileDropdown(false);
      signOut();
    });
  }

  // Reader View Switcher (HTML vs Plain Text)
  if (btnViewHtml && btnViewText) {
    btnViewHtml.addEventListener('click', () => setReaderViewMode('html'));
    btnViewText.addEventListener('click', () => setReaderViewMode('text'));
  }

  // Reply Button in Reader Pane
  if (btnReplyMessage) {
    btnReplyMessage.addEventListener('click', () => {
      if (!currentAccount || !activeLoadedMessage) return;
      const fromAddr = activeLoadedMessage.from?.address || '';
      const rawSubj = activeLoadedMessage.subject || '';
      const replySubj = /^re:/i.test(rawSubj) ? rawSubj : `Re: ${rawSubj}`;
      const quoted = (activeLoadedMessage.text || '').split('\n').slice(0, 12).map(l => '> ' + l).join('\n');
      const sentTime = activeLoadedMessage.createdAt ? new Date(activeLoadedMessage.createdAt).toLocaleString() : '';

      openComposeWithDraft({
        id: null,
        to: fromAddr,
        subject: replySubj,
        text: `\n\n--- On ${sentTime}, ${fromAddr} wrote ---\n${quoted}`,
        html: `<p><br></p><div style="color:#696969;font-size:12.5px;margin-top:12px;">On ${escapeHtml(sentTime)}, ${escapeHtml(fromAddr)} wrote:</div><blockquote style="margin:6px 0 0;padding:4px 0 4px 12px;border-left:2px solid #dcdcd8;color:#696969;">${escapeHtml(activeLoadedMessage.text || '').replace(/\n/g, '<br>')}</blockquote>`
      }, true);
    });
  }

  // Nav Auth Buttons
  if (navSignInBtn) navSignInBtn.addEventListener('click', () => {
    if (window.showLandingTab) window.showLandingTab('signin');
    if (siEmail) siEmail.focus();
  });

  if (navSignUpBtn) navSignUpBtn.addEventListener('click', () => {
    if (window.showLandingTab) window.showLandingTab('create');
    if (crUser) crUser.focus();
  });

  // Setup 100% User Landing Auth Flow
  setupLandingUserAuth();

  // Clear Recent Landing Chips
  const btnLandingClearRecent = document.getElementById('btnLandingClearRecent');
  if (btnLandingClearRecent) {
    btnLandingClearRecent.addEventListener('click', () => {
      localStorage.removeItem('mailtm_recent_accounts');
      renderRecentAccounts();
      showToast('Cleared saved accounts');
    });
  }

  // Manual Refresh
  if (manualRefreshBtn) manualRefreshBtn.addEventListener('click', triggerManualRefresh);

  // Folder Tabs (Inbox, Sent, Drafts & Trash)
  async function switchFolder(folder) {
    const next = ['sent', 'drafts', 'trash'].includes(folder) ? folder : 'inbox';
    if (currentFolder === next && !document.documentElement.classList.contains('viewing-settings')) return;
    currentFolder = next;
    if (tabInbox) tabInbox.classList.toggle('active', next === 'inbox');
    if (tabSent) tabSent.classList.toggle('active', next === 'sent');
    if (tabDrafts) tabDrafts.classList.toggle('active', next === 'drafts');
    if (tabTrash) tabTrash.classList.toggle('active', next === 'trash');
    activeMessageId = null;
    activeLoadedMessage = null;
    document.body.classList.remove('mobile-viewing-message');
    clearEmailFrame();
    if (readerPane) readerPane.classList.add('hidden');
    if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
    updateWorkspaceUrl(next, null);
    renderMessagesList(getSearchQuery());
    if (next === 'sent') await fetchSentMessages();
    if (next === 'drafts') await fetchDrafts();
    if (next === 'trash') await fetchTrashMessages();
  }

  if (tabInbox) {
    tabInbox.addEventListener('click', () => switchFolder('inbox'));
  }

  if (tabSent) {
    tabSent.addEventListener('click', () => switchFolder('sent'));
  }

  if (tabDrafts) {
    tabDrafts.addEventListener('click', () => switchFolder('drafts'));
  }

  if (tabTrash) {
    tabTrash.addEventListener('click', () => switchFolder('trash'));
  }

  if (btnEmptyTrash) {
    btnEmptyTrash.addEventListener('click', () => emptyTrash());
  }

  if (btnRestoreMessage) {
    btnRestoreMessage.addEventListener('click', async () => {
      if (!activeMessageId) return;
      await restoreMessage(activeMessageId);
    });
  }

  if (btnBannerRestoreMessage) {
    btnBannerRestoreMessage.addEventListener('click', async () => {
      if (!activeMessageId) return;
      await restoreMessage(activeMessageId);
    });
  }

  // Brand logo click stays in active mailbox (never jumps to #signin when logged in)
  const navBrandLink = document.getElementById('navBrandLink');
  if (navBrandLink) {
    navBrandLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (currentAccount) {
        if (typeof closeSettingsPage === 'function') closeSettingsPage();
        currentFolder = 'inbox';
        if (tabInbox) tabInbox.classList.add('active');
        if (tabSent) tabSent.classList.remove('active');
        if (tabDrafts) tabDrafts.classList.remove('active');
        if (tabTrash) tabTrash.classList.remove('active');
        activeMessageId = null;
        clearEmailFrame();
        if (readerPane) readerPane.classList.add('hidden');
        if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
        updateWorkspaceUrl('inbox', null);
        renderMessagesList(getSearchQuery());
      } else {
        history.replaceState(null, '', '/signin');
        if (window.showLandingTab) window.showLandingTab('signin');
      }
    });
  }

  // Empty-state Quick Compose Button
  const btnQuickCompose = document.getElementById('btnQuickCompose');
  if (btnQuickCompose && btnOpenCompose) {
    btnQuickCompose.addEventListener('click', () => btnOpenCompose.click());
  }

  // Navbar Theme Toggle Button (synced with Auth View)
  const navThemeBtn = document.getElementById('navThemeBtn');
  if (navThemeBtn) {
    navThemeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      if (window.setMailfluxTheme) {
        window.setMailfluxTheme(next);
      } else {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('mailflux-theme', next); } catch (e) {}
      }
    });
  }

  // Top Navbar Search Filter
  if (topSearchInput) {
    topSearchInput.addEventListener('input', () => {
      const q = topSearchInput.value;
      if (topSearchClearBtn) {
        if (q.length > 0) topSearchClearBtn.classList.remove('hidden');
        else topSearchClearBtn.classList.add('hidden');
      }
      if (filterMessagesInput) filterMessagesInput.value = q;
      renderMessagesList(q);
    });

    if (topSearchClearBtn) {
      topSearchClearBtn.addEventListener('click', () => {
        topSearchInput.value = '';
        topSearchClearBtn.classList.add('hidden');
        if (filterMessagesInput) filterMessagesInput.value = '';
        renderMessagesList('');
        topSearchInput.focus();
      });
    }

    // Keyboard shortcut: Press '/' or 'Ctrl+K' to focus search (never hijack Compose or contenteditable typing)
    document.addEventListener('keydown', (e) => {
      const activeEl = document.activeElement;
      const isEditing = !!(activeEl && (activeEl.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)));
      const isComposeOpen = composeModal && !composeModal.classList.contains('hidden');
      if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) && !isEditing && !isComposeOpen) {
        if (inboxWorkspace && !inboxWorkspace.classList.contains('hidden')) {
          e.preventDefault();
          topSearchInput.focus();
          topSearchInput.select();
        }
      }
      if (e.key === 'Escape' && document.activeElement === topSearchInput) {
        topSearchInput.blur();
      }
    });
  }

  // Sidebar Search Filter (sync fallback)
  if (filterMessagesInput) {
    filterMessagesInput.addEventListener('input', () => {
      const q = filterMessagesInput.value;
      if (topSearchInput) topSearchInput.value = q;
      renderMessagesList(q);
    });
  }

  // Delete Message (moves to Trash from Inbox/Sent, permanently deletes from Trash)
  if (btnDeleteMessage) {
    btnDeleteMessage.addEventListener('click', async () => {
      if (!activeMessageId) return;
      if (currentFolder === 'trash') {
        if (confirm('Permanently delete this message? This cannot be undone.')) {
          await deleteMessage(activeMessageId, true);
        }
      } else {
        await deleteMessage(activeMessageId, false);
      }
    });
  }

  // Reader Tabs
  document.querySelectorAll('.reader-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.reader-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.body-pane').forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const target = tab.dataset.tab;
      if (target === 'preview') document.getElementById('panePreview')?.classList.add('active');
      if (target === 'text') document.getElementById('paneText')?.classList.add('active');
      if (target === 'source') document.getElementById('paneSource')?.classList.add('active');
    });
  });

  // Modal Setup
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (authModal) authModal.classList.add('hidden');
    });
  }
  if (authModal) {
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) {
        authModal.classList.add('hidden');
      }
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && authModal && !authModal.classList.contains('hidden')) {
      authModal.classList.add('hidden');
    }
  });

  if (modalTabCreate) modalTabCreate.addEventListener('click', () => switchModalTab('create'));
  if (modalTabLogin) modalTabLogin.addEventListener('click', () => switchModalTab('login'));

  const modalForgotPass = document.getElementById('modalForgotPass');
  if (modalForgotPass) {
    modalForgotPass.addEventListener('click', (e) => {
      e.preventDefault();
      closeModal();
      openRecoveryModal(modalLoginEmail ? modalLoginEmail.value : '');
    });
  }

  if (modalToggleRegPass) {
    modalToggleRegPass.addEventListener('click', () => {
      const isP = modalRegPassword.type === 'password';
      modalRegPassword.type = isP ? 'text' : 'password';
      modalToggleRegPass.innerHTML = isP 
        ? '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>' 
        : '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    });
  }

  if (modalToggleLoginPass) {
    modalToggleLoginPass.addEventListener('click', () => {
      const isP = modalLoginPass.type === 'password';
      modalLoginPass.type = isP ? 'text' : 'password';
      modalToggleLoginPass.innerHTML = isP 
        ? '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>' 
        : '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    });
  }

  if (modalToggleRegPassConfirm && modalRegPasswordConfirm) {
    modalToggleRegPassConfirm.addEventListener('click', () => {
      const isP = modalRegPasswordConfirm.type === 'password';
      modalRegPasswordConfirm.type = isP ? 'text' : 'password';
      modalToggleRegPassConfirm.innerHTML = isP
        ? '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
        : '<svg class="eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    });
  }

  if (modalCreateForm) {
    modalCreateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = modalRegFullName ? modalRegFullName.value.trim() : '';
      const user = modalRegUsername.value.trim();
      const dom = modalRegDomainSelect.value;
      const pass = modalRegPassword.value.trim();
      const confirmPass = modalRegPasswordConfirm ? modalRegPasswordConfirm.value.trim() : pass;
      if (!user || !pass || pass.length < 8) return showToast('Username & password (min 8 chars) required.');
      if (pass !== confirmPass) {
        showToast('Passwords do not match. Please re-enter both passwords.');
        if (modalRegPasswordConfirm) modalRegPasswordConfirm.focus();
        return;
      }

      const candidateAddr = `${user.toLowerCase().replace(/[^a-z0-9._-]/g, '')}@${dom.toLowerCase()}`;
      if (!canAddSavedAccount(candidateAddr)) {
        switchModalTab('login');
        return showToast(`Maximum ${MAX_SAVED_ACCOUNTS} saved accounts allowed. Remove one first.`);
      }

      const btn = document.getElementById('modalSubmitCreateBtn');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Creating...</span>';
      }
      try {
        const tsToken = getTurnstileToken('modalSignup');
        await createAccount(user, dom, pass, '', confirmPass, fullName, tsToken);
        resetTurnstileWidget('modalSignup');
        authModal.classList.add('hidden');
        modalCreateForm.reset();
      } catch(err) {
        resetTurnstileWidget('modalSignup');
        showToast(err.message || 'Failed to create mailbox');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<span>Create Mailbox</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
        }
      }
    });
  }

  if (modalLoginForm) {
    modalLoginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const addr = modalLoginEmail.value.trim();
      const pass = modalLoginPass.value.trim();
      if (!addr || !pass) return alert('Both email and password are required.');

      if (!canAddSavedAccount(addr)) {
        return showToast(`Maximum ${MAX_SAVED_ACCOUNTS} saved accounts allowed. Remove one above first.`);
      }

      const btn = document.getElementById('modalSubmitLoginBtn');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Signing in...</span>';
      }
      try {
        await loginAccount(addr, pass);
        authModal.classList.add('hidden');
      } catch(err) {
        showToast(err.message || 'Login failed. Check your password.');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<span>Switch Account</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
        }
      }
    });
  }

  // Compose Email Modal Handlers (with Auto-Save Drafts & Cc/Bcc Toggles)
  function setCcBccVisibility(showCc, showBcc) {
    if (composeCcField) composeCcField.classList.toggle('hidden', !showCc);
    if (composeToggleCc) {
      composeToggleCc.setAttribute('aria-expanded', String(!!showCc));
      composeToggleCc.classList.toggle('is-active', !!showCc);
    }
    if (composeBccField) composeBccField.classList.toggle('hidden', !showBcc);
    if (composeToggleBcc) {
      composeToggleBcc.setAttribute('aria-expanded', String(!!showBcc));
      composeToggleBcc.classList.toggle('is-active', !!showBcc);
    }
  }

  if (composeToggleCc) {
    composeToggleCc.addEventListener('click', () => {
      const willShow = composeCcField ? composeCcField.classList.contains('hidden') : false;
      const bccVisible = composeBccField ? !composeBccField.classList.contains('hidden') : false;
      setCcBccVisibility(willShow, bccVisible);
      if (willShow) setTimeout(() => composeCcInput?.focus(), 40);
    });
  }

  if (composeToggleBcc) {
    composeToggleBcc.addEventListener('click', () => {
      const ccVisible = composeCcField ? !composeCcField.classList.contains('hidden') : false;
      const willShow = composeBccField ? composeBccField.classList.contains('hidden') : false;
      setCcBccVisibility(ccVisible, willShow);
      if (willShow) setTimeout(() => composeBccInput?.focus(), 40);
    });
  }

  function hasComposeContent() {
    const to = composeToInput ? composeToInput.value.trim() : '';
    const cc = composeCcInput ? composeCcInput.value.trim() : '';
    const bcc = composeBccInput ? composeBccInput.value.trim() : '';
    const subject = composeSubjectInput ? composeSubjectInput.value.trim() : '';
    const text = getComposePlainText();
    return Boolean(to || cc || bcc || subject || text);
  }

  function clearDraftTimer() {
    if (draftSaveTimer) {
      clearTimeout(draftSaveTimer);
      draftSaveTimer = null;
    }
  }

  function setDraftStatusText(label) {
    if (composeDraftStatus) composeDraftStatus.textContent = label || '';
  }

  function scheduleDraftSave() {
    if (!currentAccount) return;
    clearDraftTimer();
    if (!hasComposeContent() && !activeDraftId) {
      setDraftStatusText('');
      return;
    }
    setDraftStatusText('Saving...');
    draftSaveTimer = setTimeout(() => {
      saveCurrentDraft(true);
    }, 1000);
  }

  if (btnOpenCompose) {
    btnOpenCompose.addEventListener('click', () => {
      if (!currentAccount || !currentAccount.address) {
        showToast('Please sign in or create a mailbox first to send emails.');
        return;
      }
      openComposeWithDraft(null, false);
    });
  }

  if (composeAttachBtn && composeFileInput) {
    composeAttachBtn.addEventListener('click', () => composeFileInput.click());
    composeFileInput.addEventListener('change', (e) => {
      if (e.target && e.target.files) addComposeFiles(e.target.files);
    });
  }

  // Rich Text Editor Toolbar Wiring (zero external deps, CSP-safe)
  function saveRteSelection() {
    if (!composeEditor) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (composeEditor.contains(range.commonAncestorContainer)) {
        savedRteRange = range.cloneRange();
      }
    }
  }

  function restoreRteSelection() {
    if (!composeEditor) return;
    composeEditor.focus();
    if (savedRteRange) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRteRange);
      }
    }
  }

  function execRteCmd(cmd, value = null) {
    if (!composeEditor) return;
    restoreRteSelection();
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, value);
    } catch (e) {}
    saveRteSelection();
    syncComposeHiddenTextarea();
    updateRteActiveStates();
    scheduleDraftSave();
  }

  function updateRteActiveStates() {
    if (!composeRteToolbar || !composeEditor) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !composeEditor.contains(sel.anchorNode)) return;
    composeRteToolbar.querySelectorAll('[data-rte-cmd]').forEach(btn => {
      const cmd = btn.getAttribute('data-rte-cmd');
      if (['undo', 'redo', 'removeFormat', 'insertHorizontalRule', 'indent', 'outdent'].includes(cmd)) return;
      try {
        btn.classList.toggle('is-active', document.queryCommandState(cmd));
      } catch (e) {}
    });
  }

  if (composeRteToolbar) {
    composeRteToolbar.querySelectorAll('[data-rte-cmd]').forEach(btn => {
      btn.addEventListener('mousedown', (e) => {
        saveRteSelection();
        e.preventDefault();
      });
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-rte-cmd');
        if (cmd) execRteCmd(cmd);
      });
    });
  }

  if (rteBlockSelect) {
    rteBlockSelect.addEventListener('mousedown', saveRteSelection);
    rteBlockSelect.addEventListener('change', () => {
      execRteCmd('formatBlock', rteBlockSelect.value);
    });
  }

  if (rteFontSelect) {
    rteFontSelect.addEventListener('mousedown', saveRteSelection);
    rteFontSelect.addEventListener('change', () => {
      execRteCmd('fontName', rteFontSelect.value);
    });
  }

  if (rteSizeSelect) {
    rteSizeSelect.addEventListener('mousedown', saveRteSelection);
    rteSizeSelect.addEventListener('change', () => {
      execRteCmd('fontSize', rteSizeSelect.value);
    });
  }

  if (rteForeColor) {
    rteForeColor.addEventListener('mousedown', saveRteSelection);
    rteForeColor.addEventListener('input', () => {
      if (rteForeBar) rteForeBar.style.background = rteForeColor.value;
      execRteCmd('foreColor', rteForeColor.value);
    });
  }

  if (rteBackColor) {
    rteBackColor.addEventListener('mousedown', saveRteSelection);
    rteBackColor.addEventListener('input', () => {
      if (rteBackBar) rteBackBar.style.background = rteBackColor.value;
      try {
        restoreRteSelection();
        document.execCommand('styleWithCSS', false, true);
        if (!document.execCommand('hiliteColor', false, rteBackColor.value)) {
          document.execCommand('backColor', false, rteBackColor.value);
        }
        saveRteSelection();
        syncComposeHiddenTextarea();
        scheduleDraftSave();
      } catch (e) {}
    });
  }

  if (rteQuoteBtn) {
    rteQuoteBtn.addEventListener('mousedown', (e) => { saveRteSelection(); e.preventDefault(); });
    rteQuoteBtn.addEventListener('click', () => execRteCmd('formatBlock', 'BLOCKQUOTE'));
  }

  if (rteCodeBtn) {
    rteCodeBtn.addEventListener('mousedown', (e) => { saveRteSelection(); e.preventDefault(); });
    rteCodeBtn.addEventListener('click', () => {
      restoreRteSelection();
      const sel = window.getSelection();
      const selected = sel ? sel.toString() : '';
      const safe = escapeHtml(selected || 'code');
      execRteCmd('insertHTML', `<code style="font-family:'JetBrains Mono',monospace;background:#f1f1ef;color:#171717;padding:1px 5px;border-radius:4px;font-size:0.92em;">${safe}</code>&nbsp;`);
    });
  }

  if (rteLinkBtn && composeLinkBar && composeLinkUrlInput) {
    rteLinkBtn.addEventListener('mousedown', (e) => { saveRteSelection(); e.preventDefault(); });
    rteLinkBtn.addEventListener('click', () => {
      composeLinkBar.classList.remove('hidden');
      composeLinkUrlInput.value = 'https://';
      setTimeout(() => { composeLinkUrlInput.focus(); composeLinkUrlInput.select(); }, 20);
    });
  }

  if (composeLinkCancelBtn && composeLinkBar) {
    composeLinkCancelBtn.addEventListener('click', () => {
      composeLinkBar.classList.add('hidden');
      restoreRteSelection();
    });
  }

  if (composeLinkApplyBtn && composeLinkBar && composeLinkUrlInput) {
    const applyLink = () => {
      let url = (composeLinkUrlInput.value || '').trim();
      if (!url) {
        composeLinkBar.classList.add('hidden');
        return;
      }
      if (!/^(https?:|mailto:|tel:)/i.test(url)) {
        url = 'https://' + url;
      }
      if (!/^(https?:|mailto:|tel:)/i.test(url)) {
        showToast('Only http://, https://, or mailto: links are allowed.');
        return;
      }
      composeLinkBar.classList.add('hidden');
      restoreRteSelection();
      const sel = window.getSelection();
      if (sel && sel.isCollapsed) {
        execRteCmd('insertHTML', `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`);
      } else {
        execRteCmd('createLink', url);
      }
    };
    composeLinkApplyBtn.addEventListener('click', applyLink);
    composeLinkUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); composeLinkBar.classList.add('hidden'); restoreRteSelection(); }
    });
  }

  if (rteUnlinkBtn) {
    rteUnlinkBtn.addEventListener('mousedown', (e) => { saveRteSelection(); e.preventDefault(); });
    rteUnlinkBtn.addEventListener('click', () => execRteCmd('unlink'));
  }

  if (composeEditor) {
    composeEditor.addEventListener('input', () => {
      syncComposeHiddenTextarea();
      scheduleDraftSave();
    });
    composeEditor.addEventListener('keyup', () => { saveRteSelection(); updateRteActiveStates(); });
    composeEditor.addEventListener('mouseup', () => { saveRteSelection(); updateRteActiveStates(); });
    composeEditor.addEventListener('paste', (e) => {
      const cd = e.clipboardData;
      if (!cd) return;
      const html = cd.getData('text/html');
      if (html) {
        e.preventDefault();
        const cleaned = sanitizeComposeHtml(html);
        document.execCommand('insertHTML', false, cleaned);
        syncComposeHiddenTextarea();
        scheduleDraftSave();
      }
    });
  }
  document.addEventListener('selectionchange', () => {
    if (composeModal && !composeModal.classList.contains('hidden')) {
      saveRteSelection();
      updateRteActiveStates();
    }
  });

  [composeToInput, composeCcInput, composeBccInput, composeSubjectInput].forEach((inputEl) => {
    if (inputEl) {
      inputEl.addEventListener('input', scheduleDraftSave);
    }
  });

  async function closeComposeModal(saveIfDirty = true) {
    clearDraftTimer();
    const hadAttachments = composeAttachments.length > 0;
    if (saveIfDirty && currentAccount && hasComposeContent()) {
      const saved = await saveCurrentDraft(true);
      if (saved) {
        showToast(hadAttachments ? 'Draft saved (attachments are not saved in drafts)' : 'Draft saved');
      }
    }
    resetComposeAttachments();
    if (composeModal) {
      composeModal.classList.add('hidden');
      composeModal.classList.remove('is-fullscreen');
    }
    setDraftStatusText('');
  }

  async function discardComposeDraft() {
    clearDraftTimer();
    const idToDelete = activeDraftId;
    const hadContent = hasComposeContent() || composeAttachments.length > 0;
    activeDraftId = null;
    if (composeToInput) composeToInput.value = '';
    if (composeCcInput) composeCcInput.value = '';
    if (composeBccInput) composeBccInput.value = '';
    if (composeSubjectInput) composeSubjectInput.value = '';
    setComposeContent('', '');
    if (composeCcField) composeCcField.classList.add('hidden');
    if (composeBccField) composeBccField.classList.add('hidden');
    if (composeToggleCc) { composeToggleCc.setAttribute('aria-expanded', 'false'); composeToggleCc.classList.remove('is-active'); }
    if (composeToggleBcc) { composeToggleBcc.setAttribute('aria-expanded', 'false'); composeToggleBcc.classList.remove('is-active'); }
    resetComposeAttachments();
    setDraftStatusText('');
    if (composeModal) {
      composeModal.classList.add('hidden');
      composeModal.classList.remove('is-fullscreen');
    }
    if (idToDelete) {
      await deleteDraftById(idToDelete, true);
      showToast('Draft discarded');
    } else if (hadContent) {
      showToast('Message discarded');
    }
  }

  if (composeMaximizeBtn) {
    composeMaximizeBtn.addEventListener('click', () => {
      if (composeModal) {
        composeModal.classList.toggle('is-fullscreen');
      }
    });
  }

  if (composeCloseBtn) composeCloseBtn.addEventListener('click', () => closeComposeModal(true));
  if (composeCancelBtn) composeCancelBtn.addEventListener('click', () => discardComposeDraft());

  // Do NOT close Compose on stray backdrop clicks or text-selection drags outside the card
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && composeModal && !composeModal.classList.contains('hidden')) {
      if (composeLinkBar && !composeLinkBar.classList.contains('hidden')) {
        composeLinkBar.classList.add('hidden');
        restoreRteSelection();
        return;
      }
      closeComposeModal(true);
    }
  });

  if (composeForm) {
    composeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentAccount) {
        showToast('You must be signed in to send emails.');
        return;
      }

      const to = composeToInput.value.trim();
      const cc = composeCcInput ? composeCcInput.value.trim() : '';
      const bcc = composeBccInput ? composeBccInput.value.trim() : '';
      const fromAddress = (window.CovesetProTools && typeof window.CovesetProTools.getSelectedFrom === 'function')
        ? window.CovesetProTools.getSelectedFrom()
        : '';
      const subject = composeSubjectInput.value.trim();
      syncComposeHiddenTextarea();
      const text = getComposePlainText();
      const html = getComposeHtml();

      if (!to || !to.includes('@')) {
        showToast('Please enter a valid recipient email address.');
        return;
      }

      if (getComposeAttachmentsBytes() > MAX_ATTACHMENT_BYTES) {
        showToast('Total attachment size cannot exceed 5 MB per email.');
        return;
      }

      if (composeSubmitBtn) {
        composeSubmitBtn.disabled = true;
        composeSubmitBtn.innerHTML = '<span>Sending...</span>';
      }

      try {
        clearDraftTimer();
        let res;
        if (composeAttachments.length > 0) {
          const fd = new FormData();
          fd.append('to', to);
          if (cc) fd.append('cc', cc);
          if (bcc) fd.append('bcc', bcc);
          if (fromAddress) fd.append('fromAddress', fromAddress);
          fd.append('subject', subject);
          fd.append('text', text);
          if (html) fd.append('html', html);
          composeAttachments.forEach(file => fd.append('attachments', file, file.name));
          res = await fetch('/api/send-email', {
            method: 'POST',
            credentials: 'same-origin',
            headers: authHeaders(),
            body: fd
          });
        } else {
          res = await fetch('/api/send-email', {
            method: 'POST',
            credentials: 'same-origin',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ to, cc, bcc, fromAddress, subject, text, html })
          });
        }

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to send message');
        }

        const sentDraftId = activeDraftId;
        activeDraftId = null;
        if (sentDraftId) {
          await deleteDraftById(sentDraftId, true);
        }

        showToast('Message sent successfully!');
        await closeComposeModal(false);
        composeForm.reset();
        setComposeContent('', '');
        await fetchSentMessages();
        if (currentFolder === 'sent' || currentFolder === 'drafts') {
          renderMessagesList(getSearchQuery());
        }
      } catch (err) {
        console.error('Send mail error:', err);
        showToast(err.message || 'Error delivering email');
      } finally {
        if (composeSubmitBtn) {
          composeSubmitBtn.disabled = false;
          composeSubmitBtn.innerHTML = `<span>Send Message</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <line x1="22" y1="2" x2="11" y2="13"></line>
              <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>`;
        }
      }
    });
  }

  // Global Escape key closes dropdown & modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggleProfileDropdown(false);
      if (authModal && !authModal.classList.contains('hidden')) authModal.classList.add('hidden');
      if (recoveryModal && !recoveryModal.classList.contains('hidden')) closeRecoveryModal();
      if (setRecoveryModal && !setRecoveryModal.classList.contains('hidden')) closeSetRecoveryModal();
    }
  });
}

function toggleProfileDropdown(open) {
  if (open) {
    profileBtn.setAttribute('aria-expanded', 'true');
    profileDropdown.classList.remove('hidden');
  } else {
    profileBtn.setAttribute('aria-expanded', 'false');
    profileDropdown.classList.add('hidden');
  }
}

async function loadDomains(forceFresh = false) {
  try {
    const res = await fetch('/api/domains' + (forceFresh ? '?fresh=true' : ''));
    const data = await res.json();
    if (data.success && data.domains.length > 0) {
      currentActiveDomain = data.activeDomain || data.domains[0].domain;
      const navBadge = document.getElementById('navActiveDomainBadge');
      if (navBadge) navBadge.textContent = '@' + currentActiveDomain;

      if (window.refreshLandingDomainOptions) {
        window.refreshLandingDomainOptions(data.domains, currentActiveDomain);
      }

      if (modalRegDomainSelect) {
        const curVal = modalRegDomainSelect.value || currentActiveDomain;
        modalRegDomainSelect.innerHTML = '';
        data.domains.forEach(d => {
          if (d.isActive !== false) {
            const opt = document.createElement('option');
            opt.value = d.domain;
            opt.textContent = d.domain;
            if (d.domain === curVal) opt.selected = true;
            modalRegDomainSelect.appendChild(opt);
          }
        });
      }
    }
  } catch(err) {
    console.error('Domain fetch error:', err);
  }
}

async function createAccount(username, domain, password, recoveryEmail = '', confirmPassword = undefined, fullName = '', turnstileToken = '') {
  const payload = { username, domain, password, recoveryEmail };
  if (confirmPassword !== undefined) payload.confirmPassword = confirmPassword;
  if (fullName && fullName.trim()) payload.fullName = fullName.trim();
  const hpEl = document.getElementById('mfWebsite');
  if (hpEl && hpEl.value) payload.website = hpEl.value;
  if (turnstileToken) payload['cf-turnstile-response'] = turnstileToken;
  const res = await fetch('/api/create-account', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Failed to create account');

  currentAccount = data.account;
  saveRecentAccount(currentAccount);
  renderActiveSession();
  startSyncLoop();
  showToast('Mailbox ready: ' + currentAccount.address);
  return currentAccount;
}

async function loginAccount(address, password) {
  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password })
  });

  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Login failed');

  currentAccount = data.account;
  saveRecentAccount(currentAccount);
  renderActiveSession();
  startSyncLoop();
  showToast('Signed in successfully!');
  return currentAccount;
}

function getMailboxPublicId(account) {
  if (!account) return 'box';
  if (account.mailboxId && /^[a-z0-9]{6,16}$/i.test(account.mailboxId)) {
    return String(account.mailboxId).toLowerCase();
  }
  // Stable deterministic 10-char privacy-safe fallback for older cached sessions
  const seed = String(account.address || 'mailflux').toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i * 31), 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(36).padStart(6, '0').slice(0, 5);
  const part2 = (h2 >>> 0).toString(36).padStart(6, '0').slice(0, 5);
  return part1 + part2;
}

function updateWorkspaceUrl(folder = 'inbox', messageId = null) {
  try {
    if (!currentAccount) return;
    const mid = getMailboxPublicId(currentAccount);
    if (folder === 'settings') {
      const target = `/u/${mid}/settings`;
      if (location.pathname !== target || location.hash) {
        history.replaceState(null, '', target);
      }
      return;
    }
    const cleanFolder = ['sent', 'drafts', 'trash'].includes(folder) ? folder : 'inbox';
    let target = `/u/${mid}/${cleanFolder}`;
    if (messageId) {
      const safeId = String(messageId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
      if (safeId) target += `/${safeId}`;
    }
    if (location.pathname !== target || location.hash) {
      history.replaceState(null, '', target);
    }
  } catch (e) {}
}

function renderActiveSession() {
  persistCurrentAccount(currentAccount);
  document.documentElement.classList.add('has-session');
  const openSettingsFromUrl = /\/settings\/?$/i.test(location.pathname || '');
  const openTrashFromUrl = /\/trash(?:\/[^/]+)?\/?$/i.test(location.pathname || '');
  const openDraftsFromUrl = /\/drafts\/?$/i.test(location.pathname || '');
  const openSentFromUrl = /\/sent(?:\/[^/]+)?\/?$/i.test(location.pathname || '');
  const initialFolder = openTrashFromUrl ? 'trash' : (openDraftsFromUrl ? 'drafts' : (openSentFromUrl ? 'sent' : 'inbox'));
  updateWorkspaceUrl(openSettingsFromUrl ? 'settings' : initialFolder, null);

  const shortHandle = getShortName(currentAccount.address);
  const initial = shortHandle.charAt(0).toUpperCase();

  // Navbar Profile Button (shows photo if uploaded, else initial letter)
  renderProfileAvatars();
  if (navUsername) {
    const displayLabel = currentAccount.fullName
      ? currentAccount.fullName.split(/\s+/)[0]
      : shortHandle;
    navUsername.textContent = displayLabel;
    navUsername.title = currentAccount.fullName
      ? `${currentAccount.fullName} (${currentAccount.address})`
      : currentAccount.address;
  }
  if (profileContainer) profileContainer.classList.remove('hidden');
  if (loggedOutButtons) loggedOutButtons.classList.add('hidden');

  // Dropdown Details
  isPassRevealed = false;
  if (dropdownAvatar) dropdownAvatar.textContent = initial;
  if (dropdownEmail) dropdownEmail.textContent = currentAccount.address;
  if (dropdownPasswordText) {
    dropdownPasswordText.textContent = '••••••••••••';
    dropdownPasswordText.classList.add('pwd-masked');
  }
  if (dropdownTogglePassBtn) dropdownTogglePassBtn.textContent = 'Show';

  const dropdownRecoveryEmail = document.getElementById('dropdownRecoveryEmail');
  const btnEditRecoveryEmail = document.getElementById('btnEditRecoveryEmail');
  if (dropdownRecoveryEmail) {
    const rawRecMail = currentAccount.recoveryEmail || '';
    dropdownRecoveryEmail.textContent = rawRecMail ? maskEmail(rawRecMail) : 'Not Set';
    dropdownRecoveryEmail.title = rawRecMail ? 'Recovery email configured' : 'Click to set recovery email';
    if (btnEditRecoveryEmail) {
      btnEditRecoveryEmail.textContent = rawRecMail ? 'Change' : 'Add recovery email';
      btnEditRecoveryEmail.title = rawRecMail ? 'Change recovery email' : 'Add recovery email';
    }
  }

  const settingsPlanBadge = document.getElementById('settingsPlanBadge');
  const settingsPlanDesc = document.getElementById('settingsPlanDesc');
  const settingsUpgradeLink = document.getElementById('settingsUpgradeLink');
  const curPlan = (currentAccount && ((currentAccount.billing && currentAccount.billing.plan) || currentAccount.plan)) || 'free';
  const isBiz = curPlan === 'business';
  const isPro = curPlan === 'pro' || isBiz;
  if (settingsPlanBadge && settingsPlanDesc) {
    settingsPlanBadge.textContent = isBiz ? 'Coveset Business' : (isPro ? 'Coveset Pro' : 'Free');
    settingsPlanDesc.textContent = isBiz
      ? '25 MB attachments, 50 aliases, 3 custom domains, custom signature, 1-year retention.'
      : (isPro
        ? '15 MB attachments, 10 aliases, custom signature, 1-year retention, priority support.'
        : '5 MB attachments, 60-day rolling retention, up to 3 saved accounts.');
    if (settingsUpgradeLink) {
      settingsUpgradeLink.textContent = isBiz ? 'View plan' : (isPro ? 'Manage / Business' : 'Upgrade to Pro');
    }
  }
  const settingsUltimateChip = document.getElementById('settingsUltimateChip');
  if (settingsUltimateChip) settingsUltimateChip.classList.toggle('hidden', !isBiz);
  const dropdownUltimateBadge = document.getElementById('dropdownUltimateBadge');
  if (dropdownUltimateBadge) dropdownUltimateBadge.classList.toggle('hidden', !isBiz);

  const navUpgradeProBtn = document.getElementById('navUpgradeProBtn');
  const navUpgradeProLabel = document.getElementById('navUpgradeProLabel');
  if (navUpgradeProBtn && navUpgradeProLabel) {
    navUpgradeProBtn.classList.toggle('is-pro', isPro && !isBiz);
    navUpgradeProBtn.classList.toggle('is-ultimate', isBiz);
    navUpgradeProLabel.textContent = isBiz ? 'Ultimate' : (isPro ? 'Pro' : 'Upgrade');
    navUpgradeProBtn.title = isBiz ? 'Coveset Business (Ultimate) active' : (isPro ? 'Coveset Pro active' : 'Upgrade to Coveset Pro ($5/mo)');
  }
  const dropdownProLabel = document.getElementById('dropdownProLabel');
  const dropdownProPill = document.getElementById('dropdownProPill');
  if (dropdownProLabel && dropdownProPill) {
    dropdownProLabel.textContent = isBiz ? 'Coveset Business' : (isPro ? 'Coveset Pro' : 'Upgrade to Pro');
    dropdownProPill.textContent = isBiz ? 'Ultimate' : (isPro ? 'Active' : '$5/mo');
    dropdownProPill.classList.toggle('is-ultimate', isBiz);
  }
  const sidebarProCard = document.getElementById('sidebarProCard');
  const sidebarProTitle = document.getElementById('sidebarProTitle');
  const sidebarProPrice = document.getElementById('sidebarProPrice');
  const sidebarProSub = document.getElementById('sidebarProSub');
  if (sidebarProCard && sidebarProPrice && sidebarProSub) {
    sidebarProCard.classList.toggle('is-pro', isPro && !isBiz);
    sidebarProCard.classList.toggle('is-ultimate', isBiz);
    if (sidebarProTitle) sidebarProTitle.textContent = isBiz ? 'Coveset Business' : 'Coveset Pro';
    sidebarProPrice.textContent = isBiz ? 'Ultimate' : (isPro ? 'Active' : '$5/mo');
    sidebarProSub.textContent = isBiz
      ? '25 MB files · 3 domains · 50 aliases'
      : (isPro
        ? '15 MB files · 1-year history enabled'
        : '15 MB files · 1-year history · Priority support');
  }
  const mobileDrawerProLabel = document.getElementById('mobileDrawerProLabel');
  const mobileDrawerProBadge = document.getElementById('mobileDrawerProBadge');
  if (mobileDrawerProLabel && mobileDrawerProBadge) {
    mobileDrawerProLabel.textContent = isBiz ? 'Coveset Business' : (isPro ? 'Coveset Pro' : 'Upgrade to Pro');
    mobileDrawerProBadge.textContent = isBiz ? 'Ultimate' : (isPro ? 'Active' : '$5');
    mobileDrawerProBadge.classList.toggle('is-ultimate', isBiz);
  }

  // Workspace View
  const shouldOpenSettings = /\/settings\/?$/i.test(location.pathname || '');
  if (window.CovesetProTools && typeof window.CovesetProTools.loadCustomDomains === 'function') {
    window.CovesetProTools.loadCustomDomains();
  }
  const settingsViewEl = document.getElementById('settingsView');
  if (mandatoryAuthView) mandatoryAuthView.classList.add('hidden');
  if (shouldOpenSettings && settingsViewEl) {
    if (inboxWorkspace) inboxWorkspace.classList.add('hidden');
    if (navSearchContainer) navSearchContainer.classList.add('hidden');
    if (typeof openSettingsPage === 'function') openSettingsPage('general', false);
  } else {
    if (settingsViewEl) settingsViewEl.classList.add('hidden');
    if (inboxWorkspace) inboxWorkspace.classList.remove('hidden');
    if (navSearchContainer) navSearchContainer.classList.remove('hidden');
  }
  document.title = `${shortHandle} | Coveset Workspace`;

  renderRecentAccounts();

  // Restore local cached messages instantly
  hasLoadedInboxOnce = false;
  hasLoadedSentOnce = false;
  const cachedMsgs = loadCachedMessages(currentAccount.address);
  if (cachedMsgs && cachedMsgs.length > 0) {
    messages = cachedMsgs;
    hasLoadedInboxOnce = true;
    renderMessagesList(getSearchQuery());
  } else {
    messages = [];
    if (messagesContainer) {
      messagesContainer.innerHTML = `<div class="empty-state-list"><h4>Loading inbox…</h4><p>Syncing your latest messages.</p></div>`;
    }
    if (typeof updateUnreadCountBadge === 'function') updateUnreadCountBadge();
  }

  activeMessageId = null;
  activeLoadedMessage = null;
  clearEmailFrame();
  if (readerPane) readerPane.classList.add('hidden');
  if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
  setReaderViewMode('html');

  currentFolder = /\/trash(?:\/[^/]+)?\/?$/i.test(location.pathname || '')
    ? 'trash'
    : (/\/drafts\/?$/i.test(location.pathname || '')
        ? 'drafts'
        : (/\/sent(?:\/[^/]+)?\/?$/i.test(location.pathname || '') ? 'sent' : 'inbox'));
  if (tabInbox) tabInbox.classList.toggle('active', currentFolder === 'inbox');
  if (tabSent) tabSent.classList.toggle('active', currentFolder === 'sent');
  if (tabDrafts) tabDrafts.classList.toggle('active', currentFolder === 'drafts');
  if (tabTrash) tabTrash.classList.toggle('active', currentFolder === 'trash');

  fetchMessages();
  fetchSentMessages();
  fetchDrafts();
  fetchTrashMessages();
  updateCloudStorageWidget();
}

function startSyncLoop() {
  stopSyncLoop();
  syncIntervalId = setInterval(() => {
    if (!currentAccount) return;
    if (document.visibilityState === 'visible') {
      fetchMessages();
    } else if (Date.now() - lastInboxPollAt >= 30000) {
      fetchMessages();
    }
  }, 15000);
}

function stopSyncLoop() {
  if (syncIntervalId) {
    clearInterval(syncIntervalId);
    syncIntervalId = null;
  }
}

function renderLoggedOutView() {
  stopSyncLoop();
  document.documentElement.classList.remove('has-session');
  document.documentElement.classList.remove('viewing-settings');
  document.body.classList.remove('mobile-viewing-message');

  currentAccount = null;
  messages = [];
  sentMessages = [];
  draftsList = [];
  trashMessages = [];
  hasLoadedInboxOnce = false;
  hasLoadedSentOnce = false;
  hasLoadedDraftsOnce = false;
  hasLoadedTrashOnce = false;
  activeDraftId = null;
  if (draftSaveTimer) { clearTimeout(draftSaveTimer); draftSaveTimer = null; }
  activeMessageId = null;
  activeLoadedMessage = null;
  currentFolder = 'inbox';
  isPassRevealed = false;
  if (tabDrafts) tabDrafts.classList.remove('active');
  if (tabTrash) tabTrash.classList.remove('active');
  if (trashInfoBar) trashInfoBar.classList.add('hidden');

  clearSavedAccount();

  toggleProfileDropdown(false);
  if (authModal) authModal.classList.add('hidden');
  if (composeModal) composeModal.classList.add('hidden');
  if (recoveryModal) recoveryModal.classList.add('hidden');
  if (setRecoveryModal) setRecoveryModal.classList.add('hidden');
  const settingsViewEl = document.getElementById('settingsView');
  if (settingsViewEl) settingsViewEl.classList.add('hidden');

  if (profileContainer) profileContainer.classList.add('hidden');
  if (loggedOutButtons) loggedOutButtons.classList.remove('hidden');
  if (navSearchContainer) navSearchContainer.classList.add('hidden');
  if (topSearchInput) topSearchInput.value = '';
  if (topSearchClearBtn) topSearchClearBtn.classList.add('hidden');
  if (filterMessagesInput) filterMessagesInput.value = '';
  if (messagesContainer) messagesContainer.innerHTML = '';
  if (unreadBadge) {
    unreadBadge.textContent = '0';
    unreadBadge.classList.add('hidden');
  }
  if (sentBadge) {
    sentBadge.textContent = '0';
    sentBadge.classList.add('hidden');
  }
  clearEmailFrame();
  if (readerPane) readerPane.classList.add('hidden');
  if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
  if (dropdownPasswordText) {
    dropdownPasswordText.textContent = '••••••••••••';
    dropdownPasswordText.classList.add('pwd-masked');
  }
  if (dropdownTogglePassBtn) dropdownTogglePassBtn.textContent = 'Show';

  if (mandatoryAuthView) mandatoryAuthView.classList.remove('hidden');
  if (inboxWorkspace) inboxWorkspace.classList.add('hidden');

  renderRecentAccounts();
  if (window.showLandingTab) {
    const path = (location.pathname || '').toLowerCase();
    const hash = (location.hash || '').replace('#', '').toLowerCase();
    const isCreate = path === '/create' || path === '/signup' || hash === 'create' || hash === 'signup';
    if (path.startsWith('/u/') || hash) {
      history.replaceState(null, '', isCreate ? '/create' : '/signin');
    }
    window.showLandingTab(isCreate ? 'create' : 'signin');
  }
}

async function signOut() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch (e) {}
  clearSavedAccount();
  sessionRememberMe = true;
  renderLoggedOutView();
  history.replaceState(null, '', '/signin');
  const mfPw = document.getElementById('mfPassword');
  if (mfPw) mfPw.value = '';
  const mfCpw = document.getElementById('mfConfirmPassword');
  if (mfCpw) mfCpw.value = '';
  showToast('Signed out of Coveset');
}

function setupLandingUserAuth() {
  const $ = (id) => document.getElementById(id);

  const eyeOn = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const eyeOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.6 8.5 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  const lightBtn = $('mfLightBtn');
  const darkBtn = $('mfDarkBtn');
  const heading = $('mfHeading');
  const intro = $('mfIntro');
  const form = $('mfAccountForm');
  const nameField = $('mfNameField');
  const nameInput = $('mfName');
  const emailField = $('mfEmailField');
  const emailInput = $('mfEmail');
  const domainSuffix = $('mfDomainSuffix');
  const passwordField = $('mfPasswordField');
  const passwordInput = $('mfPassword');
  const showPasswordBtn = $('mfShowPassword');
  const confirmField = $('mfConfirmField');
  const confirmInput = $('mfConfirmPassword');
  const showConfirmBtn = $('mfShowConfirm');
  const loginOptions = $('mfLoginOptions');
  const rememberInput = $('mfRemember');
  const forgotBtn = $('mfForgotBtn');
  const signupOptions = $('mfSignupOptions');
  const agreeInput = $('mfAgree');
  const submitBtn = $('mfSubmitBtn');
  const submitLabel = $('mfSubmitLabel');
  const switchPrompt = $('mfSwitchPrompt');
  const switchBtn = $('mfSwitchBtn');
  const notice = $('mfNotice');

  if (!form || !emailInput || !passwordInput) return;

  let mode = 'login'; // 'login' | 'signup'

  function getStoredThemePref() {
    try {
      const saved = localStorage.getItem('mailflux-theme');
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    } catch (e) {}
    return 'system';
  }

  function resolveTheme(pref) {
    if (pref === 'dark' || pref === 'light') return pref;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch (e) {}
    return 'light';
  }

  function applyTheme(t) {
    const pref = (t === 'dark' || t === 'light' || t === 'system') ? t : 'system';
    const resolved = resolveTheme(pref);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePref = pref;
    if (lightBtn) {
      lightBtn.classList.toggle('active', resolved === 'light');
      lightBtn.setAttribute('aria-pressed', String(resolved === 'light'));
    }
    if (darkBtn) {
      darkBtn.classList.toggle('active', resolved === 'dark');
      darkBtn.setAttribute('aria-pressed', String(resolved === 'dark'));
    }
    try {
      if (pref === 'system') {
        localStorage.removeItem('mailflux-theme');
      } else {
        localStorage.setItem('mailflux-theme', pref);
      }
    } catch (e) {}
    if (typeof syncSettingsThemeButtons === 'function') syncSettingsThemeButtons();
  }

  applyTheme(getStoredThemePref());

  try {
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemThemeChange = () => {
        if (getStoredThemePref() === 'system') {
          applyTheme('system');
        }
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSystemThemeChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onSystemThemeChange);
    }
  } catch (e) {}

  if (lightBtn) lightBtn.addEventListener('click', () => applyTheme('light'));
  if (darkBtn) darkBtn.addEventListener('click', () => applyTheme('dark'));
  window.setMailfluxTheme = applyTheme;
  window.getMailfluxThemePref = getStoredThemePref;

  function showNotice(text, type = 'error') {
    if (!notice) return;
    notice.textContent = text;
    notice.className = 'mf-notice' + (type ? ` is-${type}` : '');
    notice.hidden = false;
  }

  function clearNotice() {
    if (!notice) return;
    notice.hidden = true;
    notice.textContent = '';
    notice.className = 'mf-notice';
  }

  function clearErrors() {
    [nameField, emailField, passwordField, confirmField].forEach(el => {
      if (el) el.classList.remove('is-error');
    });
    clearNotice();
  }

  function updateEmailSuffixVisibility() {
    if (!domainSuffix) return;
    const raw = emailInput.value || '';
    // On login mode, hide "@mailflux.online" if user enters a full email (supports legacy @freelancingaid.online)
    if (mode === 'login' && raw.includes('@')) {
      domainSuffix.classList.add('is-hidden');
    } else {
      domainSuffix.classList.remove('is-hidden');
    }
  }

  function setMode(nextMode) {
    mode = nextMode === 'signup' || nextMode === 'create' ? 'signup' : 'login';
    const isSignup = mode === 'signup';

    clearErrors();
    const formArea = form ? form.closest('.mf-form-area') : null;
    if (formArea) {
      formArea.classList.toggle('is-signup', isSignup);
      formArea.classList.toggle('is-login', !isSignup);
    }
    if (heading) heading.textContent = isSignup ? 'Create account' : 'Welcome back';
    if (intro) intro.textContent = isSignup ? 'Set up your Coveset account.' : 'Log in to your Coveset account.';
    if (nameField) nameField.hidden = !isSignup;
    if (confirmField) confirmField.hidden = !isSignup;
    if (loginOptions) loginOptions.hidden = isSignup;
    if (signupOptions) signupOptions.hidden = !isSignup;
    if (submitLabel) submitLabel.textContent = isSignup ? 'Create account' : 'Log in';
    if (switchPrompt) switchPrompt.textContent = isSignup ? 'Already have an account?' : 'New to Coveset?';
    if (switchBtn) switchBtn.textContent = isSignup ? 'Log in' : 'Create an account';

    emailInput.placeholder = 'yourname';
    passwordInput.type = 'password';
    passwordInput.autocomplete = isSignup ? 'new-password' : 'current-password';
    if (showPasswordBtn) {
      showPasswordBtn.innerHTML = eyeOn;
      showPasswordBtn.setAttribute('aria-pressed', 'false');
      showPasswordBtn.setAttribute('aria-label', 'Show password');
    }
    if (confirmInput) {
      confirmInput.type = 'password';
      if (!isSignup) confirmInput.value = '';
    }
    if (showConfirmBtn) {
      showConfirmBtn.innerHTML = eyeOn;
      showConfirmBtn.setAttribute('aria-pressed', 'false');
      showConfirmBtn.setAttribute('aria-label', 'Show confirm password');
    }

    if (isSignup) {
      // Strip anything after @ when switching into signup mode
      if (emailInput.value.includes('@')) {
        emailInput.value = emailInput.value.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '');
      }
      if (agreeInput) agreeInput.checked = false;
    }

    const mfTsWrap = document.getElementById('mfTurnstileWrap');
    if (mfTsWrap) {
      mfTsWrap.hidden = !isSignup;
      if (isSignup) ensureTurnstileWidget('mfSignup', 'mfTurnstile', 'signup');
    }

    updateEmailSuffixVisibility();
    document.title = isSignup ? 'Coveset | Create account' : 'Coveset | Log in';
  }

  window.showLandingTab = function(tab) {
    setMode(tab === 'create' || tab === 'signup' ? 'signup' : 'login');
  };

  function syncRoute() {
    if (currentAccount) return;
    const path = (location.pathname || '').toLowerCase();
    const hash = (location.hash || '').replace('#', '').toLowerCase();
    if (path === '/create' || path === '/signup' || hash === 'create' || hash === 'signup') {
      if (path !== '/create' || location.hash) history.replaceState(null, '', '/create');
      setMode('signup');
    } else if (path === '/signin' || path === '/login' || hash === 'signin' || hash === 'login' || path === '/') {
      if ((path !== '/signin' && path !== '/') || location.hash) history.replaceState(null, '', '/signin');
      setMode('login');
    }
  }
  window.addEventListener('hashchange', syncRoute);
  syncRoute();

  if (switchBtn) {
    switchBtn.addEventListener('click', () => {
      const next = mode === 'signup' ? 'login' : 'signup';
      history.replaceState(null, '', next === 'signup' ? '/create' : '/signin');
      setMode(next);
    });
  }

  // Toggle password eye buttons
  function bindEyeToggle(btn, input, showLabel, hideLabel) {
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.innerHTML = reveal ? eyeOff : eyeOn;
      btn.setAttribute('aria-pressed', String(reveal));
      btn.setAttribute('aria-label', reveal ? hideLabel : showLabel);
    });
  }
  bindEyeToggle(showPasswordBtn, passwordInput, 'Show password', 'Hide password');
  bindEyeToggle(showConfirmBtn, confirmInput, 'Show confirm password', 'Hide confirm password');

  // Clear field errors on input
  [nameInput, emailInput, passwordInput, confirmInput].forEach(el => {
    if (!el) return;
    el.addEventListener('input', () => {
      const wrapField = el.closest('.mf-field');
      if (wrapField) wrapField.classList.remove('is-error');
      clearNotice();
    });
  });

  if (agreeInput) {
    agreeInput.addEventListener('change', clearNotice);
  }

  emailInput.addEventListener('input', () => {
    if (mode === 'signup') {
      const cleaned = emailInput.value.replace(/[^a-zA-Z0-9._-]/g, '');
      if (cleaned !== emailInput.value) {
        emailInput.value = cleaned;
      }
    }
    updateEmailSuffixVisibility();
  });

  // Forgot password -> open real 6-digit OTP recovery modal
  if (forgotBtn) {
    forgotBtn.addEventListener('click', () => {
      const rawEmail = (emailInput.value || '').trim();
      const prefill = rawEmail
        ? (rawEmail.includes('@') ? rawEmail : `${rawEmail.toLowerCase()}@coveset.com`)
        : '';
      openRecoveryModal(prefill);
    });
  }

  // Submit handler (real backend API)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const rawUser = (emailInput.value || '').trim();
    const pass = passwordInput.value;

    if (mode === 'login') {
      if (!rawUser) {
        if (emailField) emailField.classList.add('is-error');
        showNotice('Please enter your email address or username.');
        emailInput.focus();
        return;
      }

      const fullEmail = rawUser.includes('@')
        ? rawUser.toLowerCase()
        : `${rawUser.toLowerCase()}@coveset.com`;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fullEmail)) {
        if (emailField) emailField.classList.add('is-error');
        showNotice('Enter a valid username or email address.');
        emailInput.focus();
        return;
      }

      if (!pass) {
        if (passwordField) passwordField.classList.add('is-error');
        showNotice('Please enter your password.');
        passwordInput.focus();
        return;
      }

      sessionRememberMe = rememberInput ? !!rememberInput.checked : true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('is-loading');
      }
      if (submitLabel) submitLabel.textContent = 'Logging in...';

      try {
        await loginAccount(fullEmail, pass.trim());
      } catch (err) {
        if (passwordField) passwordField.classList.add('is-error');
        showNotice(err.message || 'Invalid email or password.');
        passwordInput.focus();
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('is-loading');
        }
        if (submitLabel) submitLabel.textContent = mode === 'signup' ? 'Create account' : 'Log in';
      }
      return;
    }

    // Signup validation
    const fullName = nameInput ? nameInput.value.trim() : '';
    const cleanUser = rawUser.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const confirmPass = confirmInput ? confirmInput.value : '';

    if (nameInput && !fullName) {
      if (nameField) nameField.classList.add('is-error');
      showNotice('Please enter your full name.');
      nameInput.focus();
      return;
    }

    if (cleanUser.length < 3) {
      if (emailField) emailField.classList.add('is-error');
      showNotice('Username must be at least 3 characters (letters, numbers, . _ -).');
      emailInput.focus();
      return;
    }

    if (pass.length < 8) {
      if (passwordField) passwordField.classList.add('is-error');
      showNotice('Password must be at least 8 characters long.');
      passwordInput.focus();
      return;
    }

    if (pass !== confirmPass) {
      if (confirmField) confirmField.classList.add('is-error');
      showNotice('Passwords do not match. Please re-enter both passwords.');
      if (confirmInput) confirmInput.focus();
      return;
    }

    if (agreeInput && !agreeInput.checked) {
      showNotice('Please agree to the terms of use to create your account.');
      agreeInput.focus();
      return;
    }

    sessionRememberMe = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
    }
    if (submitLabel) submitLabel.textContent = 'Creating account...';

    try {
      const tsToken = getTurnstileToken('mfSignup');
      await createAccount(cleanUser, 'coveset.com', pass.trim(), '', confirmPass.trim(), fullName, tsToken);
      resetTurnstileWidget('mfSignup');
    } catch (err) {
      resetTurnstileWidget('mfSignup');
      if (emailField) emailField.classList.add('is-error');
      showNotice(err.message || 'Failed to create account.');
      emailInput.focus();
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
      }
      if (submitLabel) submitLabel.textContent = mode === 'signup' ? 'Create account' : 'Log in';
    }
  });
}

function switchModalTab(tab) {
  const modalTitleEl = document.getElementById('modalTitle');
  const modalSubheadEl = document.getElementById('modalSubtitle');
  if (tab === 'create') {
    modalTabCreate.classList.add('active');
    modalTabLogin.classList.remove('active');
    modalCreateForm.classList.add('active');
    modalLoginForm.classList.remove('active');
    if (modalTitleEl) modalTitleEl.textContent = 'Create Mailbox';
    if (modalSubheadEl) modalSubheadEl.textContent = 'Set up your new @coveset.com address';
    ensureTurnstileWidget('modalSignup', 'modalTurnstile', 'signup');
    setTimeout(() => (modalRegFullName || modalRegUsername)?.focus(), 50);
  } else {
    modalTabLogin.classList.add('active');
    modalTabCreate.classList.remove('active');
    modalLoginForm.classList.add('active');
    modalCreateForm.classList.remove('active');
    if (modalTitleEl) modalTitleEl.textContent = 'Switch Account';
    if (modalSubheadEl) modalSubheadEl.textContent = 'Sign in to access your permanent mailbox';
    setTimeout(() => modalLoginEmail && modalLoginEmail.focus(), 50);
  }
}

function openModal(tab = 'create') {
  switchModalTab(tab);
  if (modalRegDomainSelect) {
    if (!modalRegDomainSelect.options || modalRegDomainSelect.options.length === 0) {
      modalRegDomainSelect.innerHTML = `
        <option value="coveset.com" selected>coveset.com</option>
      `;
    } else if (currentActiveDomain) {
      modalRegDomainSelect.value = currentActiveDomain;
    }
  }
  authModal.classList.remove('hidden');
}

const MAX_SAVED_ACCOUNTS = 3;

function getSavedAccountsList() {
  try {
    let list = JSON.parse(localStorage.getItem('mailtm_recent_accounts') || '[]');
    if (!Array.isArray(list)) return [];
    // Immediately scrub any legacy plaintext passwords from saved accounts
    let scrubbed = false;
    list = list.map((a) => {
      if (a && 'password' in a) {
        scrubbed = true;
        const copy = { ...a };
        delete copy.password;
        return copy;
      }
      return a;
    });
    if (scrubbed) {
      localStorage.setItem('mailtm_recent_accounts', JSON.stringify(list));
    }
    if (list.length > MAX_SAVED_ACCOUNTS) {
      // Keep active account if present, then trim to MAX_SAVED_ACCOUNTS
      const currAddr = currentAccount && currentAccount.address ? currentAccount.address.toLowerCase() : '';
      if (currAddr) {
        const activeIdx = list.findIndex(a => (a.address || '').toLowerCase() === currAddr);
        if (activeIdx > MAX_SAVED_ACCOUNTS - 1) {
          const [activeItem] = list.splice(activeIdx, 1);
          list.unshift(activeItem);
        }
      }
      list = list.slice(0, MAX_SAVED_ACCOUNTS);
      localStorage.setItem('mailtm_recent_accounts', JSON.stringify(list));
    }
    return list;
  } catch (e) {
    return [];
  }
}

function canAddSavedAccount(address) {
  const clean = (address || '').trim().toLowerCase();
  if (!clean) return true;
  const list = getSavedAccountsList();
  const alreadySaved = list.some(a => (a.address || '').toLowerCase() === clean);
  return alreadySaved || list.length < MAX_SAVED_ACCOUNTS;
}

function saveRecentAccount(account) {
  try {
    let list = getSavedAccountsList();
    list = list.filter(a => a.address.toLowerCase() !== account.address.toLowerCase());
    // Store only non-secret display metadata (actual session lives in HttpOnly cookie vault)
    list.unshift({
      address: account.address,
      mailboxId: account.mailboxId || null,
      fullName: account.fullName || null,
      recoveryEmail: account.recoveryEmail || null,
      avatarUrl: account.avatarUrl || null,
      savedAt: new Date().toISOString()
    });
    list = list.slice(0, MAX_SAVED_ACCOUNTS);
    localStorage.setItem('mailtm_recent_accounts', JSON.stringify(list));
    renderRecentAccounts();
  } catch(e) {
    console.error(e);
  }
}

function renderRecentAccounts() {
  try {
    const list = getSavedAccountsList();
    if (savedCountBadge) {
      savedCountBadge.textContent = `${list.length}/${MAX_SAVED_ACCOUNTS}`;
      savedCountBadge.style.display = list.length > 0 ? 'inline-flex' : 'none';
    }

    // Legacy dropdown container (if present)
    if (dropdownRecentList) {
      dropdownRecentList.innerHTML = '';
    }

    // Switch Account modal saved mailboxes list
    const modalSavedSection = document.getElementById('modalSavedSection');
    const modalSavedList = document.getElementById('modalSavedList');
    const modalSavedCount = document.getElementById('modalSavedCount');
    if (modalSavedCount) modalSavedCount.textContent = `${list.length} / ${MAX_SAVED_ACCOUNTS}`;

    if (modalSavedSection && modalSavedList) {
      modalSavedList.innerHTML = '';
      let existingLimitNote = modalSavedSection.querySelector('.modal-limit-note');
      if (existingLimitNote) existingLimitNote.remove();

      if (list.length === 0) {
        modalSavedSection.classList.add('hidden');
      } else {
        modalSavedSection.classList.remove('hidden');
        list.forEach(acc => {
          const isCurr = currentAccount && currentAccount.address.toLowerCase() === acc.address.toLowerCase();
          const initial = (getShortName(acc.address).charAt(0) || 'M').toUpperCase();
          const item = document.createElement('div');
          item.className = 'modal-saved-item' + (isCurr ? ' active' : '');
          const avatarHtml = acc.avatarUrl
            ? `<img src="${escapeHtml(acc.avatarUrl)}" alt="" />`
            : escapeHtml(initial);
          item.innerHTML = `
            <span class="modal-saved-avatar">${avatarHtml}</span>
            <span class="modal-saved-addr" title="${escapeHtml(acc.address)}">${escapeHtml(acc.address)}</span>
            <span class="modal-saved-status ${isCurr ? 'is-active' : 'is-switch'}">${isCurr ? 'Active' : 'Switch'}</span>
            ${isCurr ? '' : '<button type="button" class="modal-saved-remove" title="Remove from saved list" aria-label="Remove saved account">×</button>'}
          `;

          const removeBtn = item.querySelector('.modal-saved-remove');
          if (removeBtn) {
            removeBtn.addEventListener('click', async (e) => {
              e.stopPropagation();
              try {
                await fetch('/api/auth/remove-saved', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ address: acc.address })
                }).catch(() => {});
                const updated = getSavedAccountsList()
                  .filter(a => a.address.toLowerCase() !== acc.address.toLowerCase());
                localStorage.setItem('mailtm_recent_accounts', JSON.stringify(updated));
                renderRecentAccounts();
                showToast('Removed from saved accounts');
              } catch (err) {}
            });
          }

          if (!isCurr) {
            item.addEventListener('click', async () => {
              try {
                const switchRes = await fetch('/api/auth/switch', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ address: acc.address })
                });
                const switchData = await switchRes.json().catch(() => ({}));
                if (switchRes.ok && switchData.success && switchData.account) {
                  currentAccount = switchData.account;
                  persistCurrentAccount(currentAccount);
                  if (authModal) authModal.classList.add('hidden');
                  renderActiveSession();
                  return;
                }
              } catch (err) {}
              showToast('Session expired. Please enter your password to switch.');
              if (modalLoginEmail) modalLoginEmail.value = acc.address;
              if (modalLoginPass) modalLoginPass.focus();
            });
          }
          modalSavedList.appendChild(item);
        });

        if (list.length >= MAX_SAVED_ACCOUNTS) {
          const note = document.createElement('p');
          note.className = 'modal-limit-note';
          note.textContent = `Maximum ${MAX_SAVED_ACCOUNTS} accounts reached. Remove one (×) to add another.`;
          modalSavedList.insertAdjacentElement('afterend', note);
        }
      }
    }

    // Landing chips (if present)
    const landingRecentSectionEl = document.getElementById('landingRecentSection');
    if (landingRecentSectionEl) {
      if (list.length > 0) {
        landingRecentSectionEl.classList.remove('hidden');
      } else {
        landingRecentSectionEl.classList.add('hidden');
      }
    }
  } catch(e) {
    console.error(e);
  }
}

// ==========================================================================
// PERMANENT LOCAL PC DATABASE FOR EMAILS (60 MB QUOTA PER MAILBOX)
// ==========================================================================
const LOCAL_STORAGE_EXPIRY_MS = 365 * 24 * 60 * 60 * 1000; // 1 year permanent local storage

function getCacheKeyMessages(address) {
  return `mailflux_cache_msgs_${(address || '').toLowerCase().trim()}`;
}

function getCacheKeyBody(address, messageId) {
  return `mailflux_cache_body_${(address || '').toLowerCase().trim()}_${messageId}`;
}

function purgeExpiredLocalMails() {
  try {
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('mailflux_cache_msgs_') || key.startsWith('mailflux_cache_body_'))) {
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (!item || !item.expiresAt || now > item.expiresAt) {
            localStorage.removeItem(key);
          }
        } catch {
          localStorage.removeItem(key);
        }
      }
    }
  } catch (err) {
    console.warn('Cache purge error:', err);
  }
}

function loadCachedMessages(address) {
  if (!address) return [];
  try {
    purgeExpiredLocalMails();
    const raw = localStorage.getItem(getCacheKeyMessages(address));
    if (!raw) return [];
    const payload = JSON.parse(raw);
    if (!payload || !payload.expiresAt || Date.now() > payload.expiresAt) {
      localStorage.removeItem(getCacheKeyMessages(address));
      return [];
    }
    return Array.isArray(payload.messages) ? payload.messages : [];
  } catch (err) {
    console.warn('Error loading cached messages:', err);
    return [];
  }
}

function saveCachedMessages(address, msgList) {
  if (!address || !Array.isArray(msgList)) return;
  try {
    const payload = {
      timestamp: Date.now(),
      expiresAt: Date.now() + LOCAL_STORAGE_EXPIRY_MS,
      messages: msgList
    };
    localStorage.setItem(getCacheKeyMessages(address), JSON.stringify(payload));
  } catch (err) {
    console.warn('Error saving cached messages:', err);
  }
}

function loadCachedMessageBody(address, messageId) {
  if (!address || !messageId) return null;
  try {
    const raw = localStorage.getItem(getCacheKeyBody(address, messageId));
    if (!raw) return null;
    const payload = JSON.parse(raw);
    if (!payload || !payload.expiresAt || Date.now() > payload.expiresAt) {
      localStorage.removeItem(getCacheKeyBody(address, messageId));
      return null;
    }
    return payload.data || null;
  } catch (err) {
    return null;
  }
}

function saveCachedMessageBody(address, messageId, data) {
  if (!address || !messageId || !data) return;
  try {
    const payload = {
      timestamp: Date.now(),
      expiresAt: Date.now() + LOCAL_STORAGE_EXPIRY_MS,
      data
    };
    localStorage.setItem(getCacheKeyBody(address, messageId), JSON.stringify(payload));
  } catch (err) {
    purgeExpiredLocalMails();
  }
}

function getAvatarColor(seed) {
  const palette = [
    { bg: 'rgba(79, 124, 255, 0.16)', fg: '#82A6FF', border: 'rgba(79, 124, 255, 0.30)' },
    { bg: 'rgba(16, 185, 129, 0.16)', fg: '#5EEAD4', border: 'rgba(16, 185, 129, 0.30)' },
    { bg: 'rgba(168, 85, 247, 0.16)', fg: '#D8B4FE', border: 'rgba(168, 85, 247, 0.30)' },
    { bg: 'rgba(245, 158, 11, 0.16)', fg: '#FCD34D', border: 'rgba(245, 158, 11, 0.30)' },
    { bg: 'rgba(236, 72, 153, 0.16)', fg: '#F9A8D4', border: 'rgba(236, 72, 153, 0.30)' },
    { bg: 'rgba(56, 189, 248, 0.16)', fg: '#7DD3FC', border: 'rgba(56, 189, 248, 0.30)' }
  ];
  let hash = 0;
  const s = String(seed || '');
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash) + s.charCodeAt(i);
    hash |= 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

function setReaderViewMode(mode) {
  const isText = mode === 'text';
  if (btnViewHtml) btnViewHtml.classList.toggle('active', !isText);
  if (btnViewText) btnViewText.classList.toggle('active', isText);
  if (panePreview) panePreview.classList.toggle('active', !isText);
  if (paneText) paneText.classList.toggle('active', isText);
}

function renderMessageDetails(msg) {
  if (!msg) return;
  activeLoadedMessage = msg;
  readerSubject.textContent = msg.subject || '(No Subject)';
  const fromLabel = msg.from?.name || msg.from?.address || 'Unknown';
  senderName.textContent = fromLabel;
  senderEmail.textContent = msg.from?.address ? `<${msg.from.address}>` : '';
  const initial = (fromLabel.replace(/[^a-zA-Z0-9]/g, '').charAt(0) || 'M').toUpperCase();
  const avColor = getAvatarColor(msg.from?.address || fromLabel);
  senderAvatar.textContent = initial;
  senderAvatar.style.background = '';
  senderAvatar.style.color = '';
  senderAvatar.style.borderColor = '';
  recipientAddress.textContent = msg.to?.map(t => t.address).join(', ') || (currentAccount ? currentAccount.address : '');
  if (readerCcLine && readerCcAddress) {
    const ccList = Array.isArray(msg.cc) ? msg.cc.map(c => c && c.address).filter(Boolean) : [];
    readerCcAddress.textContent = ccList.join(', ');
    readerCcLine.classList.toggle('hidden', ccList.length === 0);
  }
  if (readerBccLine && readerBccAddress) {
    const bccList = (msg.isSent && Array.isArray(msg.bcc)) ? msg.bcc.map(c => c && c.address).filter(Boolean) : [];
    readerBccAddress.textContent = bccList.join(', ');
    readerBccLine.classList.toggle('hidden', bccList.length === 0);
  }
  const readerAliasLine = document.getElementById('readerAliasLine');
  const readerAliasAddress = document.getElementById('readerAliasAddress');
  if (readerAliasLine && readerAliasAddress) {
    const via = msg.viaAlias || '';
    readerAliasAddress.textContent = via;
    readerAliasLine.classList.toggle('hidden', !via);
  }
  messageDate.textContent = msg.createdAt ? new Date(msg.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  const isInTrash = currentFolder === 'trash';
  if (btnReplyMessage) {
    btnReplyMessage.style.display = (isInTrash || msg.isSent || !msg.from?.address) ? 'none' : 'inline-flex';
  }
  if (btnRestoreMessage) {
    btnRestoreMessage.classList.toggle('hidden', !isInTrash);
  }
  if (btnDeleteMessage) {
    btnDeleteMessage.classList.toggle('is-permanent', isInTrash);
    btnDeleteMessage.title = isInTrash ? 'Delete permanently (cannot be undone)' : 'Move to Trash (15 days)';
  }
  if (btnDeleteMessageLabel) {
    btnDeleteMessageLabel.textContent = isInTrash ? 'Delete forever' : 'Delete';
  }
  if (trashReaderBanner) {
    trashReaderBanner.classList.toggle('hidden', !isInTrash);
    if (isInTrash && trashReaderBannerText) {
      const trashMeta = trashMessages.find(m => m.id === msg.id);
      const daysLeft = getTrashDaysLeft(trashMeta || msg);
      const daysLabel = daysLeft <= 0 ? 'today' : (daysLeft === 1 ? 'in 1 day' : `in ${daysLeft} days`);
      trashReaderBannerText.textContent = `This message is in Trash and will be permanently deleted ${daysLabel}.`;
    }
  }

  if (readerAttachmentsBar) {
    const atts = Array.isArray(msg.attachments) ? msg.attachments : [];
    const isSentMsg = Boolean(msg.isSent || String(msg.id || '').startsWith('sent_'));
    if (atts.length === 0 && !msg.attachmentsExpired) {
      readerAttachmentsBar.innerHTML = '';
      readerAttachmentsBar.classList.add('hidden');
    } else if (msg.attachmentsExpired && atts.length === 0) {
      readerAttachmentsBar.classList.remove('hidden');
      readerAttachmentsBar.innerHTML = '<span class="reader-att-expired-note">Sent attachment removed after 15 days.</span>';
    } else {
      readerAttachmentsBar.classList.remove('hidden');
      readerAttachmentsBar.innerHTML = '';
      atts.forEach(att => {
        if (!att || !att.id) return;
        const link = document.createElement('a');
        link.className = 'reader-attachment-chip';
        link.href = `/api/messages/${encodeURIComponent(msg.id)}/attachments/${encodeURIComponent(att.id)}`;
        link.setAttribute('download', att.filename || 'attachment');
        link.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
          </svg>
          <span class="reader-att-name" title="${escapeHtml(att.filename || 'attachment')}">${escapeHtml(att.filename || 'attachment')}</span>
          <span class="reader-att-size">${formatStorageSize(att.size || 0)}</span>
          <svg class="reader-att-dl" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
        `;
        readerAttachmentsBar.appendChild(link);
      });
      if (isSentMsg) {
        const expMs = msg.attachmentsExpiresAt
          ? new Date(msg.attachmentsExpiresAt).getTime()
          : ((Number(msg.timestamp) || (msg.createdAt ? new Date(msg.createdAt).getTime() : Date.now())) + 15 * 24 * 60 * 60 * 1000);
        const daysLeft = Math.max(0, Math.min(15, Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000))));
        const note = document.createElement('span');
        note.className = 'reader-att-retention-note';
        note.textContent = daysLeft <= 0 ? 'Expires today' : (daysLeft === 1 ? 'Auto-deletes in 1 day' : `Auto-deletes in ${daysLeft} days`);
        readerAttachmentsBar.appendChild(note);
      }
    }
  }

  let html = msg.html && msg.html.length > 0 ? (Array.isArray(msg.html) ? msg.html.join('') : msg.html) : '';
  if (!html && msg.text) {
    html = `<pre style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; white-space: pre-wrap; padding: 24px; color: #1e293b; word-break: break-word; line-height: 1.65;">${linkify(escapeHtml(msg.text))}</pre>`;
  }

  const remoteBanner = document.getElementById('remoteImagesBanner');
  const loadRemoteBtn = document.getElementById('btnLoadRemoteImages');
  const allowRemote = Boolean(msg._allowRemoteImages);
  let { html: processedHtml, blockedRemoteCount, hasVisibleContent } = prepareEmailHtmlWithMeta(html, allowRemote);
  if (!hasVisibleContent && msg.text) {
    const fallbackHtml = `<pre style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; white-space: pre-wrap; padding: 24px; color: #1e293b; word-break: break-word; line-height: 1.65;">${linkify(escapeHtml(msg.text))}</pre>`;
    ({ html: processedHtml } = prepareEmailHtmlWithMeta(fallbackHtml, allowRemote));
  }
  if (remoteBanner) {
    remoteBanner.classList.toggle('hidden', allowRemote || blockedRemoteCount === 0);
  }
  if (loadRemoteBtn) {
    loadRemoteBtn.onclick = () => {
      msg._allowRemoteImages = true;
      renderMessageDetails(msg);
    };
  }
  setEmailFrameHtml(processedHtml);

  textPreviewBody.innerHTML = linkify(escapeHtml(msg.text || '(No plain text body)'));
  sourcePreviewBody.textContent = JSON.stringify(msg, null, 2);
}

async function fetchMessages() {
  if (!currentAccount) return;
  lastInboxPollAt = Date.now();

  try {
    const res = await fetch('/api/messages', {
      credentials: 'same-origin',
      headers: authHeaders()
    });

    if (res.status === 401) {
      showToast('Session expired. Please sign in again.');
      signOut();
      return;
    }

    const data = await res.json();
    if (data.success) {
      const incoming = data.messages || [];
      const prevIds = new Set((messages || []).map(m => m.id));
      const wasLoadedBefore = hasLoadedInboxOnce;
      const seenIds = new Set(messages.filter(m => m.seen).map(m => m.id));
      if (activeMessageId) seenIds.add(activeMessageId);

      messages = incoming.map(m => {
        if (seenIds.has(m.id)) {
          return { ...m, seen: true };
        }
        return m;
      });

      // Notify on genuinely new incoming messages (after initial load)
      if (wasLoadedBefore) {
        const brandNew = messages.filter(m => !prevIds.has(m.id) && !m.seen);
        if (brandNew.length > 0 && typeof notifyNewIncomingMail === 'function') {
          notifyNewIncomingMail(brandNew[0], brandNew.length);
        }
      }

      // Persist to local cache
      hasLoadedInboxOnce = true;
      saveCachedMessages(currentAccount.address, messages);

      if (currentFolder === 'inbox') {
        renderMessagesList(getSearchQuery());
      }

      // Update Cloud Storage footer indicator
      updateCloudStorageWidget();
    }
  } catch(err) {
    hasLoadedInboxOnce = true;
    console.error('Fetch error:', err);
    if (currentFolder === 'inbox' && (!messages || messages.length === 0)) {
      renderMessagesList(getSearchQuery());
    }
  }
}

async function fetchSentMessages() {
  if (!currentAccount) return;
  try {
    const res = await fetch('/api/sent', {
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    hasLoadedSentOnce = true;
    if (data.success && Array.isArray(data.messages)) {
      sentMessages = data.messages;
      updateFolderBadges();
      if (currentFolder === 'sent') {
        renderMessagesList(getSearchQuery());
      }
    }
  } catch(e) {
    hasLoadedSentOnce = true;
    console.warn('Fetch sent error:', e);
    if (currentFolder === 'sent' && (!sentMessages || sentMessages.length === 0)) {
      renderMessagesList(getSearchQuery());
    }
  }
}

function getTrashDaysLeft(item) {
  if (!item) return 15;
  const expMs = item.expiresAt
    ? new Date(item.expiresAt).getTime()
    : ((Number(item.trashedTs) || (item.trashedAt ? new Date(item.trashedAt).getTime() : Date.now())) + 15 * 24 * 60 * 60 * 1000);
  const diffDays = Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(0, Math.min(15, diffDays));
}

function updateFolderBadges() {
  const unreadCount = messages.filter(m => !m.seen).length;
  if (unreadBadge) {
    unreadBadge.textContent = messages.length;
    unreadBadge.classList.toggle('hidden', messages.length === 0);
    if (unreadCount > 0) {
      unreadBadge.classList.add('has-unread');
      unreadBadge.title = `${messages.length} messages (${unreadCount} unread)`;
    } else {
      unreadBadge.classList.remove('has-unread');
      unreadBadge.title = `${messages.length} messages`;
    }
  }
  if (sentBadge) {
    sentBadge.textContent = sentMessages.length;
    sentBadge.classList.toggle('hidden', sentMessages.length === 0);
  }
  if (trashBadge) {
    trashBadge.textContent = trashMessages.length;
    trashBadge.classList.toggle('hidden', trashMessages.length === 0);
    trashBadge.title = `${trashMessages.length} in Trash (auto-deletes after 15 days)`;
  }
  if (draftsBadge) {
    draftsBadge.textContent = draftsList.length;
    draftsBadge.classList.toggle('hidden', draftsList.length === 0);
    draftsBadge.title = `${draftsList.length} draft${draftsList.length === 1 ? '' : 's'} (auto-deletes after 30 days)`;
  }
}

function openComposeWithDraft(draft = null, cursorStart = false) {
  if (!currentAccount) return;
  if (composeFromAddress) composeFromAddress.textContent = currentAccount.address;
  activeDraftId = (draft && draft.id) ? draft.id : null;
  if (composeToInput) composeToInput.value = (draft && draft.to) ? draft.to : '';
  const ccVal = (draft && draft.cc) ? draft.cc : '';
  const bccVal = (draft && draft.bcc) ? draft.bcc : '';
  if (composeCcInput) composeCcInput.value = ccVal;
  if (composeBccInput) composeBccInput.value = bccVal;
  if (composeCcField) composeCcField.classList.toggle('hidden', !ccVal);
  if (composeToggleCc) {
    composeToggleCc.setAttribute('aria-expanded', String(!!ccVal));
    composeToggleCc.classList.toggle('is-active', !!ccVal);
  }
  if (composeBccField) composeBccField.classList.toggle('hidden', !bccVal);
  if (composeToggleBcc) {
    composeToggleBcc.setAttribute('aria-expanded', String(!!bccVal));
    composeToggleBcc.classList.toggle('is-active', !!bccVal);
  }
  if (composeSubjectInput) composeSubjectInput.value = (draft && draft.subject) ? draft.subject : '';
  setComposeContent((draft && draft.html) ? draft.html : '', (draft && draft.text) ? draft.text : '');
  resetComposeAttachments();
  if (composeDraftStatus) composeDraftStatus.textContent = activeDraftId ? 'Draft loaded' : '';
  if (composeModal) composeModal.classList.remove('hidden');
  setTimeout(() => {
    if (cursorStart && composeEditor) {
      composeEditor.focus();
      const range = document.createRange();
      range.setStart(composeEditor, 0);
      range.collapse(true);
      const sel = window.getSelection();
      if (sel) { sel.removeAllRanges(); sel.addRange(range); }
    } else if (composeToInput && !composeToInput.value) {
      composeToInput.focus();
    } else if (composeEditor) {
      composeEditor.focus();
    }
  }, 80);
}

async function fetchDrafts() {
  if (!currentAccount) return;
  try {
    const res = await fetch('/api/drafts', {
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    hasLoadedDraftsOnce = true;
    if (data.success && Array.isArray(data.drafts)) {
      draftsList = data.drafts;
      updateFolderBadges();
      if (currentFolder === 'drafts') {
        renderMessagesList(getSearchQuery());
      }
    }
  } catch (e) {
    hasLoadedDraftsOnce = true;
    console.warn('Fetch drafts error:', e);
    if (currentFolder === 'drafts' && draftsList.length === 0) {
      renderMessagesList(getSearchQuery());
    }
  }
}

async function saveCurrentDraft(silent = true) {
  if (!currentAccount) return false;
  const to = composeToInput ? composeToInput.value.trim() : '';
  const cc = composeCcInput ? composeCcInput.value.trim() : '';
  const bcc = composeBccInput ? composeBccInput.value.trim() : '';
  const subject = composeSubjectInput ? composeSubjectInput.value.trim() : '';
  const text = getComposePlainText();
  const html = getComposeHtml();
  if (!to && !cc && !bcc && !subject && !text && !html) return false;
  try {
    const payload = { id: activeDraftId || undefined, to, cc, bcc, subject, text, html };
    draftSavingPromise = fetch('/api/drafts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload)
    }).then(r => r.json());
    const data = await draftSavingPromise;
    draftSavingPromise = null;
    if (data && data.success && data.draft) {
      activeDraftId = data.draft.id;
      draftsList = [data.draft, ...draftsList.filter(d => d.id !== data.draft.id)]
        .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
      updateFolderBadges();
      if (composeDraftStatus) composeDraftStatus.textContent = 'Draft saved';
      if (currentFolder === 'drafts') renderMessagesList(getSearchQuery());
      return true;
    }
  } catch (e) {
    draftSavingPromise = null;
    if (!silent) showToast('Could not save draft');
  }
  return false;
}

async function deleteDraftById(id, silent = false) {
  if (!currentAccount || !id) return;
  try {
    await fetch(`/api/drafts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: authHeaders()
    });
    draftsList = draftsList.filter(d => d.id !== id);
    if (activeDraftId === id) activeDraftId = null;
    updateFolderBadges();
    if (currentFolder === 'drafts') renderMessagesList(getSearchQuery());
    if (!silent) showToast('Draft discarded');
  } catch (e) {
    if (!silent) showToast('Failed to discard draft');
  }
}

async function fetchTrashMessages() {
  if (!currentAccount) return;
  try {
    const res = await fetch('/api/trash', {
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    hasLoadedTrashOnce = true;
    if (data.success && Array.isArray(data.messages)) {
      trashMessages = data.messages;
      updateFolderBadges();
      if (currentFolder === 'trash') {
        renderMessagesList(getSearchQuery());
      }
    }
  } catch (e) {
    hasLoadedTrashOnce = true;
    console.warn('Fetch trash error:', e);
    if (currentFolder === 'trash' && (!trashMessages || trashMessages.length === 0)) {
      renderMessagesList(getSearchQuery());
    }
  }
}

function renderMessagesList(filterText = '') {
  const _savedScrollTop = messagesContainer ? messagesContainer.scrollTop : 0;
  if (!currentAccount) return;

  const isTrash = currentFolder === 'trash';
  const isDrafts = currentFolder === 'drafts';
  const currentList = isDrafts ? draftsList : (isTrash ? trashMessages : (currentFolder === 'sent' ? sentMessages : messages));

  const filtered = currentList.filter(m => {
    if (!filterText) return true;
    const q = filterText.toLowerCase();
    if (isDrafts) {
      return (m.to || '').toLowerCase().includes(q)
        || (m.subject || '').toLowerCase().includes(q)
        || (m.text || '').toLowerCase().includes(q);
    }
    const sender = (m.from?.name || m.from?.address || '').toLowerCase();
    const recips = (m.to?.map(t => t.address).join(' ') || '').toLowerCase();
    const sub = (m.subject || '').toLowerCase();
    return sender.includes(q) || recips.includes(q) || sub.includes(q);
  });

  updateFolderBadges();

  if (trashInfoBar) {
    trashInfoBar.classList.toggle('hidden', !isTrash);
  }
  if (btnEmptyTrash) {
    btnEmptyTrash.disabled = trashMessages.length === 0;
  }

  const mfFolderTitle = document.getElementById('mfFolderTitle');
  const mfFolderCount = document.getElementById('mfFolderCount');
  if (mfFolderTitle) mfFolderTitle.textContent = isDrafts ? 'Drafts' : (isTrash ? 'Trash' : (currentFolder === 'sent' ? 'Sent' : 'Inbox'));
  if (mfFolderCount) mfFolderCount.textContent = filtered.length;

  if (filtered.length === 0) {
    const isSent = currentFolder === 'sent';
    const isStillLoading = isDrafts ? !hasLoadedDraftsOnce : (isTrash ? !hasLoadedTrashOnce : (isSent ? !hasLoadedSentOnce : !hasLoadedInboxOnce));
    if (currentList.length === 0 && isStillLoading) {
      messagesContainer.innerHTML = `
        <div class="empty-state-list">
          <h4>${isDrafts ? 'Loading drafts…' : (isTrash ? 'Loading trash…' : (isSent ? 'Loading sent mail…' : 'Loading inbox…'))}</h4>
          <p>Syncing your latest messages.</p>
        </div>
      `;
      return;
    }
    const emptyIcon = isDrafts
      ? '<path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>'
      : (isTrash
          ? '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path>'
          : (isSent
              ? '<line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>'
              : '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"></polyline><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path>'));
    const emptyTitle = currentList.length === 0
      ? (isDrafts ? 'No drafts saved' : (isTrash ? 'Trash is empty' : (isSent ? 'No sent emails yet' : 'No messages yet')))
      : 'No matching emails';
    const emptyDesc = currentList.length === 0
      ? (isDrafts ? 'Messages you start composing stay here for 30 days before auto-deletion.' : (isTrash ? 'Deleted emails stay here for 15 days before permanent removal.' : (isSent ? 'Emails you compose and send will be kept here.' : 'Emails sent to your address will appear here instantly.')))
      : 'Try adjusting your search.';
    const emptyGraphic = isTrash
      ? '<span class="trash-mask-icon trash-mask-empty" aria-hidden="true"></span>'
      : `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${emptyIcon}</svg>`;
    messagesContainer.innerHTML = `
      <div class="empty-state-list">
        ${emptyGraphic}
        <h4>${emptyTitle}</h4>
        <p>${emptyDesc}</p>
      </div>
    `;
    return;
  }

  messagesContainer.innerHTML = '';
  if (isDrafts) {
    filtered.forEach(draft => {
      const card = document.createElement('div');
      card.className = 'msg-item-card draft-item-card' + (draft.id === activeDraftId ? ' active' : '');
      card.dataset.draftId = draft.id;
      const recipientLabel = draft.to ? `To: ${draft.to}` : 'No recipient';
      const timeStr = formatHumanTime(draft.updatedAt);
      const snippet = (draft.text || '').replace(/\s+/g, ' ').trim().slice(0, 110);
      const expMs = draft.expiresAt
        ? new Date(draft.expiresAt).getTime()
        : ((Number(draft.updatedTs) || (draft.updatedAt ? new Date(draft.updatedAt).getTime() : Date.now())) + 30 * 24 * 60 * 60 * 1000);
      const daysLeft = Math.max(0, Math.min(30, Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000))));
      const expLabel = daysLeft <= 0 ? 'Expires today' : (daysLeft === 1 ? '1d left' : `${daysLeft}d left`);
      card.innerHTML = `
        <div class="msg-avatar-pill draft-avatar" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </div>
        <div class="msg-item-details">
          <div class="msg-row-top">
            <span class="msg-from-name" title="${escapeHtml(recipientLabel)}"><span class="draft-inline-tag">Draft</span> ${escapeHtml(recipientLabel)}</span>
            <div class="msg-time-wrap">
              <span class="msg-time-label">${timeStr}</span>
              <button type="button" class="draft-delete-icon-btn" title="Discard draft" aria-label="Discard draft">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                </svg>
              </button>
            </div>
          </div>
          <div class="msg-subject-line">${escapeHtml(draft.subject || '(No Subject)')}</div>
          <div class="msg-snippet-text">${escapeHtml(snippet || 'Empty message')}</div>
          <div class="trash-meta-row">
            <span class="trash-expiry-pill${daysLeft <= 3 ? ' is-urgent' : ''}">${expLabel}</span>
          </div>
        </div>
      `;
      const delBtn = card.querySelector('.draft-delete-icon-btn');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteDraftById(draft.id, false);
        });
      }
      card.addEventListener('click', () => openComposeWithDraft(draft, false));
      messagesContainer.appendChild(card);
    });
    if (messagesContainer && _savedScrollTop > 0) messagesContainer.scrollTop = _savedScrollTop;
    return;
  }
  filtered.forEach(msg => {
    const card = document.createElement('div');
    const isSentCard = isTrash ? (msg.originalFolder === 'sent' || !!msg.isSent) : (currentFolder === 'sent');
    card.className = 'msg-item-card' + (msg.id === activeMessageId ? ' active' : '') + (!msg.seen && !isSentCard && !isTrash ? ' unread' : '');
    card.dataset.msgId = msg.id;

    const contactName = isSentCard
      ? 'To: ' + (msg.to?.map(t => t.address).join(', ') || 'Recipient')
      : (msg.from?.name || msg.from?.address || 'Unknown');
    const initial = isSentCard ? '↗' : ((contactName.replace(/[^a-zA-Z0-9]/g, '').charAt(0) || '?').toUpperCase());
    const timeStr = formatHumanTime(isTrash ? (msg.trashedAt || msg.createdAt) : msg.createdAt);

    let trashTagsHtml = '';
    if (isTrash) {
      const originLabel = isSentCard ? 'Sent' : 'Inbox';
      const dLeft = getTrashDaysLeft(msg);
      const expText = dLeft <= 0 ? 'Expires today' : (dLeft === 1 ? '1d left' : `${dLeft}d left`);
      trashTagsHtml = `
        <div class="trash-meta-row">
          <span class="trash-pill">${originLabel}</span>
          <span class="trash-expiry-pill${dLeft <= 3 ? ' is-urgent' : ''}">${expText}</span>
        </div>
      `;
    }

    const attIconHtml = (!msg.attachmentsExpired && (msg.hasAttachments || msg.attachmentCount > 0))
      ? `<span class="msg-att-indicator" title="${msg.attachmentCount || 1} attachment${(msg.attachmentCount || 1) === 1 ? '' : 's'}" aria-label="Has attachment"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg></span>`
      : '';

    card.innerHTML = `
      <div class="msg-avatar-pill${isSentCard ? ' sent-avatar' : ''}">${initial}</div>
      <div class="msg-item-details">
        <div class="msg-row-top">
          <span class="msg-from-name" title="${escapeHtml(contactName)}">${escapeHtml(contactName)}</span>
          <div class="msg-time-wrap">
            ${attIconHtml}
            <span class="msg-time-label">${timeStr}</span>
            ${!msg.seen && !isSentCard && !isTrash ? '<span class="unread-glow-dot" title="Unread"></span>' : ''}
          </div>
        </div>
        <div class="msg-subject-line">${escapeHtml(msg.subject || '(No Subject)')}</div>
        <div class="msg-snippet-text">${escapeHtml(cleanSnippetText(msg.intro || ''))}</div>
        ${trashTagsHtml}
      </div>
    `;

    card.addEventListener('click', () => loadMessage(msg.id));
    messagesContainer.appendChild(card);
  });
  if (messagesContainer && _savedScrollTop > 0) messagesContainer.scrollTop = _savedScrollTop;
}

async function loadMessage(id) {
  if (!currentAccount) return;
  activeMessageId = id;
  updateWorkspaceUrl(currentFolder, id);

  // 1. Instantly mark as read locally so the dot disappears immediately and persist (skip in Trash)
  if (currentFolder !== 'trash') {
    const targetMsg = messages.find(m => m.id === id);
    if (targetMsg && !targetMsg.seen) {
      targetMsg.seen = true;
      saveCachedMessages(currentAccount.address, messages);
      if (typeof updateUnreadCountBadge === 'function') updateUnreadCountBadge();
    }
  }

  // Update card classes in-place without rebuilding DOM or jittering scroll
  if (messagesContainer) {
    const allCards = messagesContainer.querySelectorAll('.msg-item-card');
    allCards.forEach(c => {
      if (c.dataset.msgId === id) {
        c.classList.add('active');
        c.classList.remove('unread');
        const dot = c.querySelector('.unread-glow-dot');
        if (dot) dot.remove();
      } else {
        c.classList.remove('active');
      }
    });
  }

  // 2. Asynchronously notify backend to mark as seen on server (skip in Trash)
  if (currentFolder !== 'trash') {
    fetch(`/api/messages/${id}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: authHeaders({ 'Content-Type': 'application/json' })
    }).catch(() => {});
  }

  document.body.classList.add('mobile-viewing-message');
  readerPlaceholder.classList.add('hidden');
  readerPane.classList.remove('hidden');

  // Check local cache or in-memory Sent list first for instant rendering without waiting
  const cachedMsg = loadCachedMessageBody(currentAccount.address, id) || sentMessages.find(m => m.id === id && (m.html || m.text));
  if (cachedMsg) {
    renderMessageDetails(cachedMsg);
  } else {
    readerSubject.textContent = 'Loading message...';
    senderName.textContent = '...';
    senderEmail.textContent = '';
    senderAvatar.textContent = '…';
    recipientAddress.textContent = currentAccount.address;
    messageDate.textContent = '...';
    clearEmailFrame();
    if (textPreviewBody) textPreviewBody.textContent = 'Loading message content...';
    if (sourcePreviewBody) sourcePreviewBody.textContent = '';
  }

  try {
    const res = await fetch(`/api/messages/${id}`, {
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    const msg = data.message;
    // Persist full message to local cache
    saveCachedMessageBody(currentAccount.address, id, msg);
    if (activeMessageId === id) {
      renderMessageDetails(msg);
    }

  } catch(err) {
    if (!cachedMsg && activeMessageId === id) {
      readerSubject.textContent = 'Error loading message';
      const errMsg = escapeHtml(err.message || 'Unable to load message content.');
      if (textPreviewBody) textPreviewBody.textContent = err.message || 'Unable to load message content.';
      const errHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light"></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:40px;color:#475569;text-align:center;background:#ffffff;color-scheme:light;"><h3 style="color:#0f172a;margin:0 0 8px;">Message unavailable</h3><p style="margin:0;font-size:14px;">${errMsg}</p></body></html>`;
      setEmailFrameHtml(errHtml);
    }
  }
}

async function deleteMessage(id, permanent = false) {
  if (!currentAccount || !id) return;
  try {
    const endpoint = permanent ? `/api/trash/${encodeURIComponent(id)}` : `/api/messages/${encodeURIComponent(id)}`;
    const res = await fetch(endpoint, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Could not delete message.');
    }

    if (permanent) {
      trashMessages = trashMessages.filter(m => m.id !== id);
      messages = messages.filter(m => m.id !== id);
      sentMessages = sentMessages.filter(m => m.id !== id);
      try {
        localStorage.removeItem(getCacheKeyBody(currentAccount.address, id));
      } catch (e) {}
      showToast('Deleted permanently');
    } else {
      messages = messages.filter(m => m.id !== id);
      sentMessages = sentMessages.filter(m => m.id !== id);
      if (data.item && data.item.id) {
        trashMessages = [data.item, ...trashMessages.filter(m => m.id !== id)];
      }
      showToast('Moved to Trash (15 days)', {
        actionLabel: 'Undo',
        duration: 5500,
        onAction: () => restoreMessage(id)
      });
    }

    saveCachedMessages(currentAccount.address, messages);
    updateFolderBadges();
    updateCloudStorageWidget();

    activeMessageId = null;
    activeLoadedMessage = null;
    updateWorkspaceUrl(currentFolder, null);
    renderMessagesList(getSearchQuery());
    document.body.classList.remove('mobile-viewing-message');
    clearEmailFrame();
    if (readerPane) readerPane.classList.add('hidden');
    if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
  } catch(err) {
    showToast('Failed to delete: ' + (err.message || 'Unknown error'));
  }
}

async function restoreMessage(id) {
  if (!currentAccount || !id) return;
  try {
    const res = await fetch(`/api/messages/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Could not restore message.');
    }

    trashMessages = trashMessages.filter(m => m.id !== id);
    const restored = data.message;
    const targetFolder = data.restoredTo === 'sent' ? 'sent' : 'inbox';
    if (restored && restored.id) {
      if (targetFolder === 'sent') {
        sentMessages = [restored, ...sentMessages.filter(m => m.id !== id)]
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      } else {
        messages = [restored, ...messages.filter(m => m.id !== id)]
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        saveCachedMessages(currentAccount.address, messages);
      }
    }

    updateFolderBadges();
    updateCloudStorageWidget();

    if (currentFolder === 'trash' && activeMessageId === id) {
      activeMessageId = null;
      activeLoadedMessage = null;
      updateWorkspaceUrl('trash', null);
      document.body.classList.remove('mobile-viewing-message');
      if (readerPane) readerPane.classList.add('hidden');
      if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
    }

    renderMessagesList(getSearchQuery());
    showToast(`Restored to ${targetFolder === 'sent' ? 'Sent' : 'Inbox'}`);
  } catch (err) {
    showToast('Failed to restore: ' + (err.message || 'Unknown error'));
  }
}

async function emptyTrash() {
  if (!currentAccount || trashMessages.length === 0) return;
  const count = trashMessages.length;
  if (!confirm(`Permanently delete all ${count} message${count === 1 ? '' : 's'} in Trash? This cannot be undone.`)) {
    return;
  }
  if (btnEmptyTrash) {
    btnEmptyTrash.disabled = true;
    btnEmptyTrash.textContent = 'Emptying...';
  }
  try {
    const res = await fetch('/api/trash/empty', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Could not empty Trash.');
    }
    const oldIds = trashMessages.map(m => m.id);
    oldIds.forEach(oldId => {
      try { localStorage.removeItem(getCacheKeyBody(currentAccount.address, oldId)); } catch (e) {}
    });
    trashMessages = [];
    updateFolderBadges();
    updateCloudStorageWidget();
    if (currentFolder === 'trash') {
      activeMessageId = null;
      activeLoadedMessage = null;
      updateWorkspaceUrl('trash', null);
      document.body.classList.remove('mobile-viewing-message');
      if (readerPane) readerPane.classList.add('hidden');
      if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
      renderMessagesList(getSearchQuery());
    }
    showToast('Trash emptied');
  } catch (err) {
    showToast('Failed to empty Trash: ' + (err.message || 'Unknown error'));
  } finally {
    if (btnEmptyTrash) {
      btnEmptyTrash.textContent = 'Empty trash';
      btnEmptyTrash.disabled = trashMessages.length === 0;
    }
  }
}

function triggerManualRefresh() {
  if (!manualRefreshBtn) return;
  manualRefreshBtn.classList.add('refreshing', 'is-spinning');
  if (manualRefreshIcon) {
    manualRefreshIcon.classList.add('is-spinning');
    manualRefreshIcon.style.animation = 'cleanRefreshSpin 0.75s linear infinite';
  }
  const startTime = Date.now();
  const p = currentFolder === 'drafts'
    ? fetchDrafts()
    : (currentFolder === 'trash'
        ? fetchTrashMessages()
        : (currentFolder === 'sent' ? fetchSentMessages() : fetchMessages()));
  p.finally(() => {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, 750 - elapsed);
    setTimeout(() => {
      manualRefreshBtn.classList.remove('refreshing', 'is-spinning');
      if (manualRefreshIcon) {
        manualRefreshIcon.classList.remove('is-spinning');
        manualRefreshIcon.style.animation = '';
      }
    }, remaining);
  });
}

// Immediately refresh when tab is focused and sync browser notification state
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && currentAccount) {
    fetchMessages();
    if (typeof syncNotifTogglesUI === 'function') syncNotifTogglesUI();
  }
});

function getShortName(addr) {
  if (!addr) return 'User';
  return addr.split('@')[0];
}

function formatHumanTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diffSec = Math.floor((now - d) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm ago';
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function maskEmail(email) {
  if (!email || typeof email !== 'string') return '';
  const parts = email.split('@');
  if (parts.length !== 2) return '••••••';
  const name = parts[0];
  const domain = parts[1];
  if (name.length <= 2) {
    return name[0] + '•••@' + domain;
  }
  const start = name.slice(0, 2);
  const end = name.slice(-1);
  return `${start}••••${end}@${domain}`;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function cleanSnippetText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  if (!/[<>]/.test(raw) && !/&[a-z#0-9]+;/i.test(raw)) return raw;
  const cleaned = raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/<[^>]*$/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#039;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Open message to view';
}

function linkify(text) {
  if (!text) return '';
  const urlRegex = /(https?:\/\/[^\s<>"']+)/g;
  return text.replace(urlRegex, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });
}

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

function sanitizeEmailHtml(rawHtml, allowRemoteImages = false) {
  let blockedRemoteCount = 0;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const forbidden = doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, form, input, button, select, textarea, base, meta, link[rel*="import" i], link[rel*="stylesheet" i], svg, math, audio, video, source');
    forbidden.forEach((el) => el.remove());

    const allEls = doc.body ? doc.body.querySelectorAll('*') : doc.querySelectorAll('*');
    allEls.forEach((el) => {
      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        const rawVal = attr.value || '';
        const cleanedVal = rawVal.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
        if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'xlink:href') {
          el.removeAttribute(attr.name);
          continue;
        }
        if ((name === 'href' || name === 'src' || name === 'background' || name === 'action') &&
            (cleanedVal.startsWith('javascript:') || cleanedVal.startsWith('vbscript:') || cleanedVal.startsWith('data:text/html') || cleanedVal.startsWith('data:image/svg+xml'))) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (!allowRemoteImages && (name === 'src' || name === 'background' || name === 'srcset' || name === 'poster') && /^(?:https?:)?\/\//i.test(cleanedVal)) {
          blockedRemoteCount++;
          el.removeAttribute(attr.name);
          continue;
        }
        if (!allowRemoteImages && name === 'srcset' && cleanedVal.length > 0 && /https?:|\/\//i.test(cleanedVal)) {
          blockedRemoteCount++;
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === 'style') {
          if (/(expression\s*\(|javascript:|vbscript:|behavior\s*:|@import|position\s*:\s*fixed)/i.test(rawVal)) {
            el.removeAttribute(attr.name);
          } else if (!allowRemoteImages && /(?:url|image-set)\s*\(\s*['"]?\s*(?:https?:|\/\/)/i.test(rawVal)) {
            blockedRemoteCount++;
            el.setAttribute('style', rawVal.replace(/(?:url|image-set)\s*\([^)]*\)/gi, 'none'));
          }
        }
      }
      if (el.tagName === 'A') {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    });

    const headStyles = Array.from(doc.querySelectorAll('style'))
      .map((s) => {
        let css = (s.textContent || '').replace(/<\/?style/gi, '');
        if (!allowRemoteImages && /(?:url|image-set)\s*\(\s*['"]?\s*(?:https?:|\/\/)/i.test(css)) {
          blockedRemoteCount++;
          css = css.replace(/(?:url|image-set)\s*\([^)]*\)/gi, 'none');
        }
        return css;
      })
      .filter((css) => !/(expression\s*\(|javascript:|vbscript:|@import|position\s*:\s*fixed)/i.test(css))
      .join('\n');
    const safeBody = doc.body ? doc.body.innerHTML : '';
    return { safeBody, headStyles, blockedRemoteCount };
  } catch (e) {
    return { safeBody: escapeHtml(rawHtml), headStyles: '', blockedRemoteCount: 0 };
  }
}

function prepareEmailHtmlWithMeta(rawHtml, allowRemoteImages = false) {
  if (!rawHtml) return { html: '', blockedRemoteCount: 0, hasVisibleContent: false };

  let processed = rawHtml;
  if (/(?:=09|=3D|=\r?\n|=E2=80=8B)/i.test(processed)) {
    processed = decodeQuotedPrintable(processed);
  }

  const { safeBody, headStyles, blockedRemoteCount } = sanitizeEmailHtml(processed, allowRemoteImages);
  const plainVisible = safeBody
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;|&zwnj;|&#8204;|&#8202;|&#8203;/gi, '')
    .replace(/[\s\u00a0\u200a\u200b\u200c\ufeff]+/g, '');
  const hasVisibleContent = plainVisible.length > 0 || /<img\b/i.test(safeBody);

  const baseTag = '<base target="_blank">';
  const defaultStyles = `
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <style>
      :root, html {
        color-scheme: light;
        background-color: #ffffff;
      }
      body {
        margin: 0;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        line-height: 1.6;
        color: #1e293b;
        background-color: #ffffff;
        color-scheme: light;
        box-sizing: border-box;
        word-break: break-word;
      }
      img {
        max-width: 100% !important;
        height: auto !important;
      }
      table {
        max-width: 100% !important;
      }
      pre {
        white-space: pre-wrap !important;
        word-break: break-word !important;
        font-family: inherit !important;
      }
      a { color: #171717; }
    </style>
    ${headStyles ? `<style>${headStyles}</style>` : ''}
  `;

  return {
    html: `<!DOCTYPE html><html><head><meta charset="utf-8">${baseTag}${defaultStyles}</head><body>${safeBody}</body></html>`,
    blockedRemoteCount,
    hasVisibleContent
  };
}

function prepareEmailHtml(rawHtml) {
  return prepareEmailHtmlWithMeta(rawHtml, false).html;
}

function showToast(msg, options = {}) {
  if (!toastEl) return;
  if (toastTimerId) {
    clearTimeout(toastTimerId);
    toastTimerId = null;
  }
  toastEl.textContent = '';
  const textSpan = document.createElement('span');
  textSpan.textContent = msg;
  toastEl.appendChild(textSpan);

  if (options && options.actionLabel && typeof options.onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = options.actionLabel;
    actionBtn.addEventListener('click', () => {
      if (toastTimerId) {
        clearTimeout(toastTimerId);
        toastTimerId = null;
      }
      toastEl.classList.remove('show');
      options.onAction();
    });
    toastEl.appendChild(actionBtn);
  }

  toastEl.classList.add('show');
  const duration = Number(options && options.duration) || (options && options.actionLabel ? 5000 : 2600);
  toastTimerId = setTimeout(() => {
    toastEl.classList.remove('show');
    toastTimerId = null;
  }, duration);
}


// Click ripple removed per Antigravity design requirements

// ==========================================================================
// CLOUD STORAGE INDICATOR (10 GB R2 POOL · 60-DAY AUTO-RETENTION)
// ==========================================================================
function formatStorageSize(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) {
    const kb = (bytes / 1024).toFixed(1);
    return (kb.endsWith('.0') ? kb.slice(0, -2) : kb) + ' KB';
  }
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  return (mb.endsWith('.00') ? mb.slice(0, -3) : mb) + ' MB';
}

function updateCloudStorageWidget() {
  try {
    const approxBytes = JSON.stringify(messages || []).length + JSON.stringify(sentMessages || []).length;
    const poolBytes = 10 * 1024 * 1024 * 1024; // 10 GB R2 storage pool
    if (storageUsedText) {
      storageUsedText.textContent = formatStorageSize(approxBytes) + ' / 10 GB';
    }
    if (storageProgressBar) {
      const visualPct = approxBytes > 0 ? Math.max(2, Math.min(100, (approxBytes / poolBytes) * 100 * 500)) : 2;
      storageProgressBar.style.width = visualPct + '%';
    }
  } catch (e) {}
}

// --------------------------------------------------------------------------
// PASSWORD RECOVERY SYSTEM (6-DIGIT EMAIL OTP)
// --------------------------------------------------------------------------
const recoveryModal = document.getElementById('recoveryModal');
const recoveryCloseBtn = document.getElementById('recoveryCloseBtn');
const recStep1 = document.getElementById('recStep1');
const recStep2 = document.getElementById('recStep2');
const recStep3 = document.getElementById('recStep3');
const recMailboxInput = document.getElementById('recMailboxInput');
const btnRecFindAccount = document.getElementById('btnRecFindAccount');
const recMaskedEmail = document.getElementById('recMaskedEmail');
const btnRecSendOtp = document.getElementById('btnRecSendOtp');
const btnRecSendOtpText = document.getElementById('btnRecSendOtpText');
const recOtpSection = document.getElementById('recOtpSection');
const recOtpInput = document.getElementById('recOtpInput');
const btnRecVerifyOtp = document.getElementById('btnRecVerifyOtp');
const recNewPassword = document.getElementById('recNewPassword');
const btnRecSubmitNewPass = document.getElementById('btnRecSubmitNewPass');

let recMailbox = '';
let recMethod = '';
let recOtp = '';

function openRecoveryModal(prefillEmail = '') {
  if (!recoveryModal) return;

  recMailbox = '';
  recMethod = '';
  recOtp = '';

  if (recStep1) { recStep1.classList.remove('hidden'); recStep1.classList.add('active'); }
  if (recStep2) { recStep2.classList.add('hidden'); recStep2.classList.remove('active'); }
  if (recStep3) { recStep3.classList.add('hidden'); recStep3.classList.remove('active'); }
  if (recOtpSection) recOtpSection.classList.add('hidden');

  if (recMailboxInput) {
    recMailboxInput.value = prefillEmail || '';
    setTimeout(() => recMailboxInput.focus(), 80);
  }

  recoveryModal.classList.remove('hidden');
}

function closeRecoveryModal() {
  if (recoveryModal) recoveryModal.classList.add('hidden');
}

if (recoveryCloseBtn) {
  recoveryCloseBtn.addEventListener('click', closeRecoveryModal);
}

if (recoveryModal) {
  recoveryModal.addEventListener('click', (e) => {
    if (e.target === recoveryModal) closeRecoveryModal();
  });
}

// Step 1: Find Account
if (btnRecFindAccount) {
  btnRecFindAccount.addEventListener('click', async () => {
    const address = recMailboxInput ? recMailboxInput.value.trim() : '';
    if (!address || !address.includes('@')) {
      showToast('Please enter a valid Coveset address.');
      return;
    }

    btnRecFindAccount.disabled = true;
    btnRecFindAccount.textContent = 'Searching...';

    try {
      const res = await fetch('/api/auth/recovery-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Mailbox not found.');
      }

      recMailbox = data.address;
      if (recMaskedEmail) recMaskedEmail.textContent = data.maskedEmail;

      // Switch to Step 2
      recStep1.classList.add('hidden');
      recStep1.classList.remove('active');
      ensureTurnstileWidget('recoveryOtp', 'recTurnstile', 'recovery_otp');
      recStep2.classList.remove('hidden');
      recStep2.classList.add('active');

      showToast(`Found mailbox! Recovery linked to ${data.maskedEmail}`);

    } catch(err) {
      showToast(err.message || 'Failed to find account.');
    } finally {
      btnRecFindAccount.disabled = false;
      btnRecFindAccount.innerHTML = '<span>Find Account</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
    }
  });
}

// Step 2, Option B: Send 6-Digit OTP via Brevo
if (btnRecSendOtp) {
  btnRecSendOtp.addEventListener('click', async () => {
    if (!recMailbox) return;

    btnRecSendOtp.disabled = true;
    if (btnRecSendOtpText) btnRecSendOtpText.textContent = 'Sending code...';

    try {
      const tsToken = getTurnstileToken('recoveryOtp');
      const res = await fetch('/api/auth/send-recovery-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: recMailbox, 'cf-turnstile-response': tsToken })
      });
      const data = await res.json();
      resetTurnstileWidget('recoveryOtp');
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to send verification code.');

      if (recOtpSection) {
        recOtpSection.classList.remove('hidden');
        if (recOtpInput) setTimeout(() => recOtpInput.focus(), 100);
      }
      showToast(`6-digit code sent to ${data.maskedEmail}`);

    } catch(err) {
      showToast(err.message || 'Failed to send code.');
    } finally {
      btnRecSendOtp.disabled = false;
      if (btnRecSendOtpText) btnRecSendOtpText.textContent = 'Resend Code';
    }
  });
}

// Step 2, Verify OTP
if (btnRecVerifyOtp) {
  btnRecVerifyOtp.addEventListener('click', () => {
    const otp = recOtpInput ? recOtpInput.value.trim() : '';
    if (otp.length < 6) {
      showToast('Please enter the full 6-digit verification code.');
      return;
    }

    recMethod = 'otp';
    recOtp = otp;

    // Proceed to Step 3
    recStep2.classList.add('hidden');
    recStep2.classList.remove('active');
    recStep3.classList.remove('hidden');
    recStep3.classList.add('active');

    showToast('Code entered! Set your new password.');
    setTimeout(() => recNewPassword && recNewPassword.focus(), 100);
  });
}

// Step 3: Submit New Password
if (btnRecSubmitNewPass) {
  btnRecSubmitNewPass.addEventListener('click', async () => {
    const newPass = recNewPassword ? recNewPassword.value.trim() : '';
    if (newPass.length < 8) {
      showToast('Password must be at least 8 characters.');
      return;
    }

    btnRecSubmitNewPass.disabled = true;
    btnRecSubmitNewPass.textContent = 'Updating password...';

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: recMailbox,
          newPassword: newPass,
          method: recMethod,
          otp: recOtp
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Password reset failed.');
      }

      // Success: Save new account session and log user in automatically!
      currentAccount = data.account;
      saveRecentAccount(currentAccount);
      persistCurrentAccount(currentAccount);

      closeRecoveryModal();
      if (window.closeModal) window.closeModal();

      renderActiveSession();
      startSyncLoop();

      showToast('Password reset successfully!');

    } catch(err) {
      showToast(err.message || 'Failed to reset password.');
    } finally {
      btnRecSubmitNewPass.disabled = false;
      btnRecSubmitNewPass.innerHTML = '<span>Set New Password & Sign In</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
    }
  });
}

// --------------------------------------------------------------------------
// SET RECOVERY EMAIL SYSTEM (ANY EXTERNAL EMAIL)
// --------------------------------------------------------------------------
const setRecoveryModal = document.getElementById('setRecoveryModal');
const setRecoveryCloseBtn = document.getElementById('setRecoveryCloseBtn');
const setRecoveryEmailInput = document.getElementById('setRecoveryEmailInput');
const btnSaveRecoveryEmail = document.getElementById('btnSaveRecoveryEmail');
const btnEditRecoveryEmail = document.getElementById('btnEditRecoveryEmail');

function openSetRecoveryModal() {
  if (!setRecoveryModal || !currentAccount) return;
  if (setRecoveryEmailInput) {
    setRecoveryEmailInput.value = currentAccount.recoveryEmail || '';
    setTimeout(() => setRecoveryEmailInput.focus(), 80);
  }
  setRecoveryModal.classList.remove('hidden');
}

function closeSetRecoveryModal() {
  if (setRecoveryModal) setRecoveryModal.classList.add('hidden');
}

if (btnEditRecoveryEmail) {
  btnEditRecoveryEmail.addEventListener('click', (e) => {
    e.stopPropagation();
    openSetRecoveryModal();
  });
}

if (setRecoveryCloseBtn) {
  setRecoveryCloseBtn.addEventListener('click', closeSetRecoveryModal);
}

if (setRecoveryModal) {
  setRecoveryModal.addEventListener('click', (e) => {
    if (e.target === setRecoveryModal) closeSetRecoveryModal();
  });
}

if (btnSaveRecoveryEmail) {
  btnSaveRecoveryEmail.addEventListener('click', async () => {
    if (!currentAccount) return;
    const email = setRecoveryEmailInput ? setRecoveryEmailInput.value.trim() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Please enter a valid email address (e.g. you@gmail.com).');
      return;
    }

    btnSaveRecoveryEmail.disabled = true;
    btnSaveRecoveryEmail.innerHTML = '<span>Saving...</span>';

    try {
      const res = await fetch('/api/account/recovery-email', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ recoveryEmail: email })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save recovery email');
      }

      currentAccount.recoveryEmail = email;
      saveRecentAccount(currentAccount);
      persistCurrentAccount(currentAccount);

      const dropdownRecoveryEmail = document.getElementById('dropdownRecoveryEmail');
      if (dropdownRecoveryEmail) dropdownRecoveryEmail.textContent = maskEmail(email);
      if (btnEditRecoveryEmail) {
        btnEditRecoveryEmail.textContent = 'Change';
        btnEditRecoveryEmail.title = 'Change recovery email';
      }

      closeSetRecoveryModal();
      showToast('Recovery email updated');
    } catch(err) {
      showToast(err.message || 'Error updating recovery email');
    } finally {
      btnSaveRecoveryEmail.disabled = false;
      btnSaveRecoveryEmail.innerHTML = '<span>Save Recovery Email</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    }
  });
}


// Mobile back button listener
const btnMobileBackToList = document.getElementById('btnMobileBackToList');
if (btnMobileBackToList) {
  btnMobileBackToList.addEventListener('click', () => {
    document.body.classList.remove('mobile-viewing-message');
    activeMessageId = null;
    updateWorkspaceUrl(currentFolder, null);
    const allCards = messagesContainer ? messagesContainer.querySelectorAll('.msg-item-card') : [];
    allCards.forEach(c => c.classList.remove('active'));
    if (readerPlaceholder) readerPlaceholder.classList.remove('hidden');
    clearEmailFrame();
    if (readerPane) readerPane.classList.add('hidden');
  });
}

// ==========================================================================
// FULL-PAGE ACCOUNT SETTINGS (General, Security, Blocklist, Account/Delete)
// ==========================================================================
const dropdownSettingsBtn = document.getElementById('dropdownSettingsBtn');
const settingsView = document.getElementById('settingsView');
const settingsBackBtn = document.getElementById('settingsBackBtn');
const settingsSidebarSignOutBtn = document.getElementById('settingsSidebarSignOutBtn');
const settingsEmailSubtitle = document.getElementById('settingsEmailSubtitle');
const settingsFullNameInput = document.getElementById('settingsFullNameInput');
const btnSaveDisplayName = document.getElementById('btnSaveDisplayName');
const settingsUploadAvatarBtn = document.getElementById('settingsUploadAvatarBtn');
const settingsRemoveAvatarBtn = document.getElementById('settingsRemoveAvatarBtn');
const settingsSystemBtn = document.getElementById('settingsSystemBtn');
const settingsLightBtn = document.getElementById('settingsLightBtn');
const settingsDarkBtn = document.getElementById('settingsDarkBtn');
const toggleNotifSound = document.getElementById('toggleNotifSound');
const toggleBrowserNotif = document.getElementById('toggleBrowserNotif');
const btnTestNotifSound = document.getElementById('btnTestNotifSound');
const btnTestBrowserNotif = document.getElementById('btnTestBrowserNotif');
const notifPermStatus = document.getElementById('notifPermStatus');
const changePasswordForm = document.getElementById('changePasswordForm');
const cpOldPassword = document.getElementById('cpOldPassword');
const cpNewPassword = document.getElementById('cpNewPassword');
const cpConfirmPassword = document.getElementById('cpConfirmPassword');
const cpErrorNotice = document.getElementById('cpErrorNotice');
const btnChangePasswordSubmit = document.getElementById('btnChangePasswordSubmit');
const blocklistForm = document.getElementById('blocklistForm');
const blocklistInput = document.getElementById('blocklistInput');
const blocklistItems = document.getElementById('blocklistItems');
const btnAddBlocklist = document.getElementById('btnAddBlocklist');
const deleteAccountForm = document.getElementById('deleteAccountForm');
const deleteConfirmPassword = document.getElementById('deleteConfirmPassword');
const deleteConfirmCheckbox = document.getElementById('deleteConfirmCheckbox');
const deleteAccountNotice = document.getElementById('deleteAccountNotice');
const btnDeleteAccountSubmit = document.getElementById('btnDeleteAccountSubmit');

function syncSettingsThemeButtons() {
  let pref = 'system';
  try {
    if (window.getMailfluxThemePref) pref = window.getMailfluxThemePref();
    else {
      const s = localStorage.getItem('mailflux-theme');
      if (s === 'dark' || s === 'light') pref = s;
    }
  } catch (e) {}
  if (settingsSystemBtn) settingsSystemBtn.classList.toggle('active', pref === 'system');
  if (settingsLightBtn) settingsLightBtn.classList.toggle('active', pref === 'light');
  if (settingsDarkBtn) settingsDarkBtn.classList.toggle('active', pref === 'dark');
}

function switchSettingsTab(tab = 'general') {
  document.querySelectorAll('.settings-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.settingsTab === tab);
  });
  const map = {
    general: 'settingsPanelGeneral',
    security: 'settingsPanelSecurity',
    blocklist: 'settingsPanelBlocklist',
    pro: 'settingsPanelProTools',
    account: 'settingsPanelAccount'
  };
  Object.entries(map).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', k === tab);
  });
  if (tab === 'blocklist') loadBlocklist();
  if (tab === 'pro' && window.CovesetProTools && typeof window.CovesetProTools.loadAll === 'function') {
    window.CovesetProTools.loadAll();
  }
}

function openSettingsPage(tab = 'general', updateUrl = true) {
  if (!settingsView || !currentAccount) return;
  document.documentElement.classList.add('viewing-settings');
  if (inboxWorkspace) inboxWorkspace.classList.add('hidden');
  if (navSearchContainer) navSearchContainer.classList.add('hidden');
  settingsView.classList.remove('hidden');

  if (settingsEmailSubtitle) settingsEmailSubtitle.textContent = `${currentAccount.address} · manage your preferences.`;
  if (settingsFullNameInput) settingsFullNameInput.value = currentAccount.fullName || '';
  if (cpOldPassword) cpOldPassword.value = '';
  if (cpNewPassword) cpNewPassword.value = '';
  if (cpConfirmPassword) cpConfirmPassword.value = '';
  if (cpErrorNotice) {
    cpErrorNotice.classList.add('hidden');
    cpErrorNotice.classList.remove('is-success');
    cpErrorNotice.textContent = '';
  }
  if (deleteConfirmPassword) deleteConfirmPassword.value = '';
  if (deleteConfirmCheckbox) deleteConfirmCheckbox.checked = false;
  if (deleteAccountNotice) {
    deleteAccountNotice.classList.add('hidden');
    deleteAccountNotice.textContent = '';
  }

  syncSettingsThemeButtons();
  syncNotifTogglesUI();
  renderProfileAvatars();
  switchSettingsTab(tab);
  if (updateUrl) updateWorkspaceUrl('settings', null);
  document.title = `Settings | Coveset Workspace`;
}

function closeSettingsPage() {
  if (!settingsView) return;
  document.documentElement.classList.remove('viewing-settings');
  settingsView.classList.add('hidden');
  if (currentAccount) {
    if (inboxWorkspace) inboxWorkspace.classList.remove('hidden');
    if (navSearchContainer) navSearchContainer.classList.remove('hidden');
    updateWorkspaceUrl(currentFolder, activeMessageId);
    const shortHandle = getShortName(currentAccount.address);
    document.title = `${shortHandle} | Coveset Workspace`;
  }
}

document.querySelectorAll('.settings-nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchSettingsTab(btn.dataset.settingsTab || 'general'));
});

if (dropdownSettingsBtn) {
  dropdownSettingsBtn.addEventListener('click', () => {
    toggleProfileDropdown(false);
    openSettingsPage('general', true);
  });
}

if (settingsBackBtn) settingsBackBtn.addEventListener('click', closeSettingsPage);
if (settingsSidebarSignOutBtn) settingsSidebarSignOutBtn.addEventListener('click', () => signOut());

// Sync avatar upload/remove buttons inside Settings
if (settingsUploadAvatarBtn) {
  settingsUploadAvatarBtn.addEventListener('click', () => {
    if (typeof triggerAvatarPicker === 'function') triggerAvatarPicker();
  });
}
if (settingsRemoveAvatarBtn) {
  settingsRemoveAvatarBtn.addEventListener('click', () => {
    if (btnRemoveAvatar) btnRemoveAvatar.click();
  });
}

// Appearance buttons inside Settings (System / Light / Dark)
if (settingsSystemBtn) {
  settingsSystemBtn.addEventListener('click', () => {
    if (window.setMailfluxTheme) window.setMailfluxTheme('system');
    else {
      try { localStorage.removeItem('mailflux-theme'); } catch (e) {}
      const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    }
    syncSettingsThemeButtons();
  });
}
if (settingsLightBtn) {
  settingsLightBtn.addEventListener('click', () => {
    if (window.setMailfluxTheme) window.setMailfluxTheme('light');
    else { document.documentElement.dataset.theme = 'light'; try { localStorage.setItem('mailflux-theme', 'light'); } catch (e) {} }
    syncSettingsThemeButtons();
  });
}
if (settingsDarkBtn) {
  settingsDarkBtn.addEventListener('click', () => {
    if (window.setMailfluxTheme) window.setMailfluxTheme('dark');
    else { document.documentElement.dataset.theme = 'dark'; try { localStorage.setItem('mailflux-theme', 'dark'); } catch (e) {} }
    syncSettingsThemeButtons();
  });
}

// Escape key returns to inbox if on Settings (when no modal is open)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && settingsView && !settingsView.classList.contains('hidden')) {
    const anyModalOpen = [authModal, composeModal, recoveryModal, setRecoveryModal].some(m => m && !m.classList.contains('hidden'));
    if (!anyModalOpen) closeSettingsPage();
  }
});

// Notification Sound & Browser Desktop Alert (enabled by default unless user explicitly turns off)
function isNotifSoundEnabled() {
  try { return localStorage.getItem('mailflux_notif_sound') !== '0'; } catch (e) { return true; }
}
function isBrowserNotifEnabled() {
  try { return localStorage.getItem('mailflux_browser_notif') !== '0'; } catch (e) { return true; }
}

function syncNotifTogglesUI() {
  if (toggleNotifSound) toggleNotifSound.checked = isNotifSoundEnabled();
  const supported = typeof Notification !== 'undefined';
  const perm = supported ? Notification.permission : 'unsupported';
  if (toggleBrowserNotif) {
    toggleBrowserNotif.checked = perm === 'granted' && isBrowserNotifEnabled();
  }
  if (btnTestBrowserNotif) {
    btnTestBrowserNotif.disabled = !supported;
  }
  if (notifPermStatus) {
    if (!supported) {
      notifPermStatus.textContent = 'Browser notifications are not supported in this browser.';
    } else if (perm === 'denied') {
      notifPermStatus.textContent = 'Blocked by browser settings. Click the lock/tune icon in your address bar to allow notifications.';
    } else if (perm === 'granted' && isBrowserNotifEnabled()) {
      notifPermStatus.textContent = 'Active. Alerts appear even when this tab is in the background.';
    } else if (perm === 'granted') {
      notifPermStatus.textContent = 'Paused. Turn on to show system alerts for new emails.';
    } else {
      notifPermStatus.textContent = 'Permission needed. Turn on (or click Test) to allow desktop alerts.';
    }
  }
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq, start, dur, vol) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };
    playTone(587.33, now, 0.22, 0.08);       // D5
    playTone(880.00, now + 0.12, 0.30, 0.06); // A5
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 700);
  } catch (e) {}
}

function showDesktopNotification(title, body, msgId = null, tag = null) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const n = new Notification(title, {
      body: body || '',
      icon: '/icon-192.png',
      tag: tag || (msgId ? `coveset-mail-${msgId}` : `coveset-alert-${Date.now()}`),
      silent: false
    });
    n.onclick = () => {
      try { window.focus(); } catch (e) {}
      n.close();
      if (typeof closeSettingsPage === 'function') closeSettingsPage();
      if (currentFolder !== 'inbox' && tabInbox) tabInbox.click();
      if (msgId && typeof loadMessage === 'function') loadMessage(msgId);
    };
    return true;
  } catch (e) {
    console.warn('Desktop notification failed:', e);
    return false;
  }
}

function notifyNewIncomingMail(latestMsg, count) {
  if (isNotifSoundEnabled()) {
    playNotificationChime();
  }
  if (isBrowserNotifEnabled() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    const sender = latestMsg.from?.name || latestMsg.from?.address || (typeof latestMsg.from === 'string' ? latestMsg.from : 'New email');
    const title = count > 1 ? `${count} new emails in Coveset` : `New email from ${sender}`;
    showDesktopNotification(title, latestMsg.subject || '(No Subject)', count === 1 ? latestMsg.id : null);
  }
}

if (toggleNotifSound) {
  toggleNotifSound.addEventListener('change', () => {
    try { localStorage.setItem('mailflux_notif_sound', toggleNotifSound.checked ? '1' : '0'); } catch (e) {}
    if (toggleNotifSound.checked) playNotificationChime();
    showToast(toggleNotifSound.checked ? 'Notification sound enabled' : 'Notification sound muted');
  });
}

if (btnTestNotifSound) {
  btnTestNotifSound.addEventListener('click', () => {
    playNotificationChime();
    showToast('Chime preview played');
  });
}

if (btnTestBrowserNotif) {
  btnTestBrowserNotif.addEventListener('click', async () => {
    if (typeof Notification === 'undefined') {
      return showToast('Desktop notifications are not supported on this browser.');
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        syncNotifTogglesUI();
        return showToast('Notification permission denied.');
      }
      try { localStorage.setItem('mailflux_browser_notif', '1'); } catch (e) {}
    } else if (Notification.permission === 'denied') {
      syncNotifTogglesUI();
      return showToast('Blocked by browser. Allow notifications in site settings.');
    }
    syncNotifTogglesUI();
    const ok = showDesktopNotification(
      'Coveset test alert',
      'Desktop notifications are working for your inbox.',
      null,
      `coveset-test-${Date.now()}`
    );
    showToast(ok ? 'Test desktop alert sent' : 'Could not display desktop alert on this device.');
  });
}

if (toggleBrowserNotif) {
  toggleBrowserNotif.addEventListener('change', async () => {
    if (!toggleBrowserNotif.checked) {
      try { localStorage.setItem('mailflux_browser_notif', '0'); } catch (e) {}
      syncNotifTogglesUI();
      showToast('Browser alerts turned off');
      return;
    }
    if (typeof Notification === 'undefined') {
      toggleBrowserNotif.checked = false;
      syncNotifTogglesUI();
      return showToast('Desktop notifications are not supported on this browser.');
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        toggleBrowserNotif.checked = false;
        syncNotifTogglesUI();
        return showToast('Notification permission denied.');
      }
    } else if (Notification.permission === 'denied') {
      toggleBrowserNotif.checked = false;
      syncNotifTogglesUI();
      return showToast('Please allow notifications in your browser site settings.');
    }
    try { localStorage.setItem('mailflux_browser_notif', '1'); } catch (e) {}
    syncNotifTogglesUI();
    showDesktopNotification(
      'Coveset alerts enabled',
      'You will receive a desktop alert when new mail arrives.',
      null,
      `coveset-enabled-${Date.now()}`
    );
    showToast('Browser alerts enabled');
  });
}

// Password visibility toggles inside Change Password form
document.querySelectorAll('.cp-eye').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.target);
    if (!target) return;
    const isP = target.type === 'password';
    target.type = isP ? 'text' : 'password';
    btn.innerHTML = isP
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.6 8.5 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  });
});

// Save Display Name
if (btnSaveDisplayName) {
  btnSaveDisplayName.addEventListener('click', async () => {
    if (!currentAccount) return;
    const fullName = settingsFullNameInput ? settingsFullNameInput.value.trim() : '';
    btnSaveDisplayName.disabled = true;
    btnSaveDisplayName.textContent = 'Saving...';
    try {
      const res = await fetch('/api/account/profile', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ fullName })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not update name.');

      currentAccount.fullName = data.fullName || null;
      persistCurrentAccount(currentAccount);
      const shortHandle = getShortName(currentAccount.address);
      if (navUsername) {
        navUsername.textContent = currentAccount.fullName
          ? currentAccount.fullName.split(/\s+/)[0]
          : shortHandle;
      }
      renderProfileAvatars();
      showToast('Display name updated');
    } catch (err) {
      showToast(err.message || 'Could not update name.');
    } finally {
      btnSaveDisplayName.disabled = false;
      btnSaveDisplayName.textContent = 'Save name';
    }
  });
}

// Change Password Form
if (changePasswordForm) {
  changePasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentAccount) return;

    const oldPassword = cpOldPassword ? cpOldPassword.value.trim() : '';
    const newPassword = cpNewPassword ? cpNewPassword.value.trim() : '';
    const confirmPassword = cpConfirmPassword ? cpConfirmPassword.value.trim() : '';

    const showCpNotice = (msg, ok = false) => {
      if (!cpErrorNotice) return showToast(msg);
      cpErrorNotice.textContent = msg;
      cpErrorNotice.classList.toggle('is-success', ok);
      cpErrorNotice.classList.remove('hidden');
    };

    if (!oldPassword || !newPassword || !confirmPassword) {
      return showCpNotice('Please fill in all three password fields.');
    }
    if (newPassword.length < 8) {
      return showCpNotice('New password must be at least 8 characters long.');
    }
    if (newPassword !== confirmPassword) {
      return showCpNotice('New password and confirm password do not match.');
    }
    if (oldPassword === newPassword) {
      return showCpNotice('New password must be different from your current password.');
    }

    if (btnChangePasswordSubmit) {
      btnChangePasswordSubmit.disabled = true;
      btnChangePasswordSubmit.textContent = 'Updating...';
    }

    try {
      const res = await fetch('/api/account/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ oldPassword, newPassword, confirmPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update password.');
      }

      delete currentAccount.password;
      delete currentAccount.token;
      persistCurrentAccount(currentAccount);
      saveRecentAccount(currentAccount);

      changePasswordForm.reset();
      showCpNotice('Password updated successfully!', true);
      showToast('Password updated successfully');
    } catch (err) {
      showCpNotice(err.message || 'Could not update password.');
    } finally {
      if (btnChangePasswordSubmit) {
        btnChangePasswordSubmit.disabled = false;
        btnChangePasswordSubmit.textContent = 'Update password';
      }
    }
  });
}

// Sender Blocklist CRUD
function renderBlocklist(list) {
  if (!blocklistItems) return;
  if (!Array.isArray(list) || list.length === 0) {
    blocklistItems.innerHTML = '<div class="blocklist-empty">No blocked senders yet.</div>';
    return;
  }
  blocklistItems.innerHTML = '';
  list.forEach(entry => {
    const row = document.createElement('div');
    row.className = 'blocklist-row';
    row.innerHTML = `
      <span class="blocklist-addr">${escapeHtml(entry)}</span>
      <button type="button" class="settings-outline-btn settings-sm-btn">Unblock</button>
    `;
    const unblockBtn = row.querySelector('button');
    unblockBtn.addEventListener('click', async () => {
      unblockBtn.disabled = true;
      try {
        const res = await fetch(`/api/account/blocklist?entry=${encodeURIComponent(entry)}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: authHeaders()
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) throw new Error(data.error || 'Could not unblock.');
        renderBlocklist(data.blocked || []);
        showToast(`Unblocked ${entry}`);
      } catch (err) {
        showToast(err.message || 'Could not unblock.');
        unblockBtn.disabled = false;
      }
    });
    blocklistItems.appendChild(row);
  });
}

async function loadBlocklist() {
  if (!currentAccount || !blocklistItems) return;
  try {
    const res = await fetch('/api/account/blocklist', {
      credentials: 'same-origin',
      headers: authHeaders()
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      renderBlocklist(data.blocked || []);
    }
  } catch (e) {}
}

if (blocklistForm) {
  blocklistForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentAccount) return;
    const entry = blocklistInput ? blocklistInput.value.trim() : '';
    if (!entry) return showToast('Enter an email address or domain to block.');

    if (btnAddBlocklist) {
      btnAddBlocklist.disabled = true;
      btnAddBlocklist.textContent = 'Blocking...';
    }
    try {
      const res = await fetch('/api/account/blocklist', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ entry })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not block sender.');
      if (blocklistInput) blocklistInput.value = '';
      renderBlocklist(data.blocked || []);
      showToast(data.message || `Blocked ${entry}`);
    } catch (err) {
      showToast(err.message || 'Could not block sender.');
    } finally {
      if (btnAddBlocklist) {
        btnAddBlocklist.disabled = false;
        btnAddBlocklist.textContent = 'Block';
      }
    }
  });
}

// Delete Account Permanently
if (deleteAccountForm) {
  deleteAccountForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentAccount) return;

    const showDelNotice = (msg) => {
      if (!deleteAccountNotice) return showToast(msg);
      deleteAccountNotice.textContent = msg;
      deleteAccountNotice.classList.remove('hidden');
    };

    const password = deleteConfirmPassword ? deleteConfirmPassword.value.trim() : '';
    const confirmed = deleteConfirmCheckbox ? deleteConfirmCheckbox.checked : false;

    if (!password) return showDelNotice('Please enter your current password.');
    if (!confirmed) return showDelNotice('Please check the confirmation box first.');

    if (!confirm(`Permanently delete ${currentAccount.address} and ALL its emails? This cannot be undone.`)) {
      return;
    }

    if (btnDeleteAccountSubmit) {
      btnDeleteAccountSubmit.disabled = true;
      btnDeleteAccountSubmit.textContent = 'Deleting...';
    }

    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ password, confirm: true })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not delete account.');

      const deletedAddr = currentAccount.address.toLowerCase();
      try {
        const updated = getSavedAccountsList().filter(a => a.address.toLowerCase() !== deletedAddr);
        localStorage.setItem('mailtm_recent_accounts', JSON.stringify(updated));
        localStorage.removeItem(getCacheKeyMessages(deletedAddr));
      } catch (err) {}

      signOut();
      showToast('Account permanently deleted.');
    } catch (err) {
      showDelNotice(err.message || 'Could not delete account.');
    } finally {
      if (btnDeleteAccountSubmit) {
        btnDeleteAccountSubmit.disabled = false;
        btnDeleteAccountSubmit.textContent = 'Delete account permanently';
      }
    }
  });
}

// ==========================================================================
// PROFILE PHOTO UPLOAD & REMOVE
// ==========================================================================
const dropdownAvatarBtn = document.getElementById('dropdownAvatarBtn');
const dropdownAvatarContent = document.getElementById('dropdownAvatarContent');
const avatarFileInput = document.getElementById('avatarFileInput');
const btnUploadAvatar = document.getElementById('btnUploadAvatar');
const btnRemoveAvatar = document.getElementById('btnRemoveAvatar');

function renderProfileAvatars() {
  if (!currentAccount) return;
  const displayName = currentAccount.fullName || getShortName(currentAccount.address) || 'U';
  const initial = (displayName.replace(/[^a-zA-Z0-9]/g, '').charAt(0) || 'U').toUpperCase();
  const url = currentAccount.avatarUrl || '';

  if (navAvatar) {
    if (url) {
      navAvatar.innerHTML = `<img src="${escapeHtml(url)}" alt="Profile photo" />`;
    } else {
      navAvatar.textContent = initial;
    }
  }
  if (dropdownAvatarContent) {
    if (url) {
      dropdownAvatarContent.innerHTML = `<img src="${escapeHtml(url)}" alt="Profile photo" />`;
    } else {
      dropdownAvatarContent.textContent = initial;
    }
  }
  if (btnUploadAvatar) {
    btnUploadAvatar.textContent = url ? 'Change photo' : 'Upload photo';
  }
  if (btnRemoveAvatar) {
    btnRemoveAvatar.classList.toggle('hidden', !url);
  }
  if (settingsUploadAvatarBtn) {
    settingsUploadAvatarBtn.textContent = url ? 'Change photo' : 'Upload photo';
  }
  if (settingsRemoveAvatarBtn) {
    settingsRemoveAvatarBtn.classList.toggle('hidden', !url);
  }
}

function triggerAvatarPicker(e) {
  if (e) e.stopPropagation();
  if (!currentAccount || !avatarFileInput) return;
  avatarFileInput.value = '';
  avatarFileInput.click();
}

if (dropdownAvatarBtn) dropdownAvatarBtn.addEventListener('click', triggerAvatarPicker);
if (btnUploadAvatar) btnUploadAvatar.addEventListener('click', triggerAvatarPicker);

// Instant client-side resize + WebP conversion (cuts 3-10 MB photos down to ~10-35 KB before upload)
async function convertImageToWebP(file, size = 512, quality = 0.82) {
  return new Promise((resolve) => {
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const sw = img.naturalWidth || img.width;
          const sh = img.naturalHeight || img.height;
          if (!sw || !sh) {
            URL.revokeObjectURL(objectUrl);
            return resolve(file);
          }
          // Center-crop square source
          const side = Math.min(sw, sh);
          const sx = Math.floor((sw - side) / 2);
          const sy = Math.floor((sh - side) / 2);
          const target = Math.min(size, side);

          const canvas = document.createElement('canvas');
          canvas.width = target;
          canvas.height = target;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            return resolve(file);
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);

          canvas.toBlob((blob) => {
            URL.revokeObjectURL(objectUrl);
            if (blob && blob.type === 'image/webp' && blob.size > 0) {
              const baseName = (file.name || 'avatar').replace(/\.[^.]+$/, '');
              resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
            } else {
              resolve(file);
            }
          }, 'image/webp', quality);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    } catch (e) {
      resolve(file);
    }
  });
}

if (avatarFileInput) {
  avatarFileInput.addEventListener('change', async () => {
    if (!currentAccount || !avatarFileInput.files || !avatarFileInput.files[0]) return;
    const rawFile = avatarFileInput.files[0];
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes((rawFile.type || '').toLowerCase())) {
      showToast('Please choose a JPG, PNG, WebP, or GIF image.');
      return;
    }
    if (rawFile.size > 10 * 1024 * 1024) {
      showToast('Image must be smaller than 10 MB.');
      return;
    }

    if (dropdownAvatarBtn) dropdownAvatarBtn.classList.add('is-uploading');
    if (btnUploadAvatar) {
      btnUploadAvatar.disabled = true;
      btnUploadAvatar.textContent = 'Optimizing...';
    }

    try {
      const optimizedFile = await convertImageToWebP(rawFile, 512, 0.82);
      if (optimizedFile.size > 3 * 1024 * 1024) {
        throw new Error('Image is still larger than 3 MB after compression. Please pick a smaller image.');
      }

      if (btnUploadAvatar) btnUploadAvatar.textContent = 'Uploading...';
      const fd = new FormData();
      fd.append('file', optimizedFile, optimizedFile.name || 'avatar.webp');
      const res = await fetch('/api/account/avatar', {
        method: 'POST',
        credentials: 'same-origin',
        body: fd
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.avatarUrl) {
        throw new Error(data.error || 'Could not upload profile photo.');
      }

      currentAccount.avatarUrl = data.avatarUrl;
      persistCurrentAccount(currentAccount);
      saveRecentAccount(currentAccount);
      renderProfileAvatars();
      showToast('Profile photo updated');
    } catch (err) {
      showToast(err.message || 'Could not upload profile photo.');
    } finally {
      if (dropdownAvatarBtn) dropdownAvatarBtn.classList.remove('is-uploading');
      if (btnUploadAvatar) {
        btnUploadAvatar.disabled = false;
        btnUploadAvatar.textContent = currentAccount && currentAccount.avatarUrl ? 'Change photo' : 'Upload photo';
      }
    }
  });
}

if (btnRemoveAvatar) {
  btnRemoveAvatar.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!currentAccount || !currentAccount.avatarUrl) return;

    btnRemoveAvatar.disabled = true;
    try {
      const res = await fetch('/api/account/avatar', {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not remove photo.');
      }

      currentAccount.avatarUrl = null;
      persistCurrentAccount(currentAccount);
      saveRecentAccount(currentAccount);
      renderProfileAvatars();
      showToast('Profile photo removed');
    } catch (err) {
      showToast(err.message || 'Could not remove photo.');
    } finally {
      btnRemoveAvatar.disabled = false;
    }
  });
}

// =========================================================================
// v5.38: Mobile Gmail-style Hamburger Drawer + Pull-to-Refresh
// =========================================================================
(function setupMobileNavigationAndPTR() {
  const menuBtn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileNavDrawer');
  const backdrop = document.getElementById('mobileNavBackdrop');
  const closeBtn = document.getElementById('mobileDrawerCloseBtn');
  const dInbox = document.getElementById('mobileDrawerInbox');
  const dSent = document.getElementById('mobileDrawerSent');
  const dDrafts = document.getElementById('mobileDrawerDrafts');
  const dTrash = document.getElementById('mobileDrawerTrash');
  const dSettings = document.getElementById('mobileDrawerSettings');
  const dInboxCount = document.getElementById('mobileDrawerInboxCount');
  const dSentCount = document.getElementById('mobileDrawerSentCount');
  const dDraftsCount = document.getElementById('mobileDrawerDraftsCount');
  const dTrashCount = document.getElementById('mobileDrawerTrashCount');

  const tabInboxEl = document.getElementById('tabInbox');
  const tabSentEl = document.getElementById('tabSent');
  const tabDraftsEl = document.getElementById('tabDrafts');
  const tabTrashEl = document.getElementById('tabTrash');
  const unreadBadgeEl = document.getElementById('unreadBadge');
  const sentBadgeEl = document.getElementById('sentBadge');
  const draftsBadgeEl = document.getElementById('draftsBadge');
  const trashBadgeEl = document.getElementById('trashBadge');
  const settingsBtnEl = document.getElementById('dropdownSettingsBtn');
  const refreshBtnEl = document.getElementById('manualRefreshBtn');

  function syncDrawerState() {
    if (dInbox && tabInboxEl) {
      dInbox.classList.toggle('active', tabInboxEl.classList.contains('active'));
    }
    if (dSent && tabSentEl) {
      dSent.classList.toggle('active', tabSentEl.classList.contains('active'));
    }
    if (dDrafts && tabDraftsEl) {
      dDrafts.classList.toggle('active', tabDraftsEl.classList.contains('active'));
    }
    if (dTrash && tabTrashEl) {
      dTrash.classList.toggle('active', tabTrashEl.classList.contains('active'));
    }
    if (dInboxCount && unreadBadgeEl) {
      dInboxCount.textContent = unreadBadgeEl.textContent || '0';
      dInboxCount.classList.toggle('hidden', unreadBadgeEl.classList.contains('hidden'));
    }
    if (dSentCount && sentBadgeEl) {
      dSentCount.textContent = sentBadgeEl.textContent || '0';
      dSentCount.classList.toggle('hidden', sentBadgeEl.classList.contains('hidden'));
    }
    if (dDraftsCount && draftsBadgeEl) {
      dDraftsCount.textContent = draftsBadgeEl.textContent || '0';
      dDraftsCount.classList.toggle('hidden', draftsBadgeEl.classList.contains('hidden'));
    }
    if (dTrashCount && trashBadgeEl) {
      dTrashCount.textContent = trashBadgeEl.textContent || '0';
      dTrashCount.classList.toggle('hidden', trashBadgeEl.classList.contains('hidden'));
    }
  }

  function openDrawer() {
    if (!drawer || !backdrop) return;
    syncDrawerState();
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    backdrop.setAttribute('aria-hidden', 'false');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    if (!drawer || !backdrop) return;
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('aria-hidden', 'true');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  if (menuBtn) menuBtn.addEventListener('click', openDrawer);
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (backdrop) backdrop.addEventListener('click', closeDrawer);

  // Bulletproof outside click/tap close anywhere outside the open drawer
  document.addEventListener('click', (e) => {
    if (!drawer || !drawer.classList.contains('open')) return;
    if (drawer.contains(e.target)) return;
    if (menuBtn && menuBtn.contains(e.target)) return;
    closeDrawer();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) {
      closeDrawer();
    }
  });

  if (dInbox) {
    dInbox.addEventListener('click', () => {
      closeDrawer();
      if (document.documentElement.classList.contains('viewing-settings')) {
        const backBtn = document.getElementById('settingsBackBtn');
        if (backBtn) backBtn.click();
      }
      if (tabInboxEl) tabInboxEl.click();
      syncDrawerState();
    });
  }

  if (dSent) {
    dSent.addEventListener('click', () => {
      closeDrawer();
      if (document.documentElement.classList.contains('viewing-settings')) {
        const backBtn = document.getElementById('settingsBackBtn');
        if (backBtn) backBtn.click();
      }
      if (tabSentEl) tabSentEl.click();
      syncDrawerState();
    });
  }

  if (dDrafts) {
    dDrafts.addEventListener('click', () => {
      closeDrawer();
      if (document.documentElement.classList.contains('viewing-settings')) {
        const backBtn = document.getElementById('settingsBackBtn');
        if (backBtn) backBtn.click();
      }
      if (tabDraftsEl) tabDraftsEl.click();
      syncDrawerState();
    });
  }

  if (dTrash) {
    dTrash.addEventListener('click', () => {
      closeDrawer();
      if (document.documentElement.classList.contains('viewing-settings')) {
        const backBtn = document.getElementById('settingsBackBtn');
        if (backBtn) backBtn.click();
      }
      if (tabTrashEl) tabTrashEl.click();
      syncDrawerState();
    });
  }

  if (dSettings) {
    dSettings.addEventListener('click', () => {
      closeDrawer();
      if (settingsBtnEl) settingsBtnEl.click();
    });
  }

  // Keep drawer badges and active folder synced automatically with desktop tabs
  const observer = new MutationObserver(syncDrawerState);
  [tabInboxEl, tabSentEl, tabDraftsEl, tabTrashEl, unreadBadgeEl, sentBadgeEl, draftsBadgeEl, trashBadgeEl].forEach((el) => {
    if (el) observer.observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
  });
  syncDrawerState();

  // Gmail-style Pull-to-Refresh for mobile inbox sidebar
  const sidebarEl = document.querySelector('.inbox-sidebar.mf-sidebar');
  const listEl = document.getElementById('messagesContainer');
  const ptrIndicator = document.getElementById('pullRefreshIndicator');
  const ptrIcon = document.getElementById('pullRefreshIcon');

  if (sidebarEl && ptrIndicator && refreshBtnEl) {
    let startY = 0;
    let pullDist = 0;
    let pulling = false;
    let refreshing = false;
    const THRESHOLD = 58;
    const MAX_PULL = 92;

    function canPull() {
      if (window.innerWidth > 768) return false;
      if (refreshing) return false;
      if (!document.documentElement.classList.contains('has-session')) return false;
      if (document.documentElement.classList.contains('viewing-settings')) return false;
      if (document.body.classList.contains('mobile-viewing-message')) return false;
      if (drawer && drawer.classList.contains('open')) return false;
      if (document.querySelector('.modal-overlay:not(.hidden)')) return false;
      if (listEl && listEl.scrollTop > 1) return false;
      return true;
    }

    sidebarEl.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      if (!canPull()) return;
      startY = e.touches[0].clientY;
      pullDist = 0;
      pulling = true;
      ptrIndicator.classList.add('dragging');
    }, { passive: true });

    sidebarEl.addEventListener('touchmove', (e) => {
      if (!pulling || !e.touches || e.touches.length !== 1) return;
      if (listEl && listEl.scrollTop > 1) {
        pulling = false;
        ptrIndicator.classList.remove('dragging');
        ptrIndicator.style.opacity = '';
        ptrIndicator.style.transform = '';
        return;
      }
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        pullDist = 0;
        ptrIndicator.style.opacity = '0';
        ptrIndicator.style.transform = 'translateY(-48px)';
        return;
      }
      pullDist = Math.min(MAX_PULL, dy * 0.55);
      const progress = Math.min(1, pullDist / THRESHOLD);
      ptrIndicator.style.opacity = String(progress);
      ptrIndicator.style.transform = `translateY(${Math.round(-36 + pullDist)}px)`;
      if (ptrIcon) {
        ptrIcon.style.transform = `rotate(${Math.round(progress * 270)}deg)`;
      }
    }, { passive: true });

    function endPull() {
      if (!pulling) return;
      pulling = false;
      ptrIndicator.classList.remove('dragging');

      if (pullDist >= THRESHOLD) {
        refreshing = true;
        ptrIndicator.style.opacity = '';
        ptrIndicator.style.transform = '';
        if (ptrIcon) ptrIcon.style.transform = '';
        ptrIndicator.classList.add('refreshing');
        refreshBtnEl.click();
        setTimeout(() => {
          ptrIndicator.classList.remove('refreshing');
          refreshing = false;
        }, 780);
      } else {
        ptrIndicator.style.opacity = '';
        ptrIndicator.style.transform = '';
        if (ptrIcon) ptrIcon.style.transform = '';
      }
      pullDist = 0;
    }

    sidebarEl.addEventListener('touchend', endPull, { passive: true });
    sidebarEl.addEventListener('touchcancel', endPull, { passive: true });
  }

  // Below-the-fold SEO CTA button (moved out of inline script for strict CSP)
  const seoCreateBtn = document.getElementById('mfSeoCreateBtn');
  if (seoCreateBtn) {
    seoCreateBtn.addEventListener('click', () => {
      const switchBtn = document.getElementById('mfSwitchBtn');
      const nameField = document.getElementById('mfNameField');
      if (nameField && nameField.hidden && switchBtn) switchBtn.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        const target = document.getElementById('mfName') || document.getElementById('mfEmail');
        if (target) target.focus({ preventScroll: true });
      }, 260);
    });
  }
})();
