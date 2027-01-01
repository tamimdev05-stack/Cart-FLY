/* =====================================================================
 * Coveset Pro Tools (v5.74)
 * 1. Hide-My-Email Aliases (Pro & Business)
 * 2. Custom Email Signature (Pro & Business)
 * 3. Scheduled Send / Send Later (All plans via D1 + 5-min Cron)
 * 4. Custom Domains (Business $15/mo with DNS-over-HTTPS verification)
 * ===================================================================== */
(function () {
  'use strict';

  function esc(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg) {
    if (typeof showToast === 'function') showToast(msg);
  }

  function apiHeaders(extra) {
    if (typeof authHeaders === 'function') return authHeaders(extra || {});
    return Object.assign({}, extra || {});
  }

  function formatDateTime(isoOrMs) {
    if (!isoOrMs) return '';
    var d = new Date(isoOrMs);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function toLocalDatetimeValue(dateObj) {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return dateObj.getFullYear() + '-' + pad(dateObj.getMonth() + 1) + '-' + pad(dateObj.getDate()) +
      'T' + pad(dateObj.getHours()) + ':' + pad(dateObj.getMinutes());
  }

  /* ---------------- 1. EMAIL ALIASES ---------------- */
  async function loadAliases() {
    var listEl = document.getElementById('aliasesList');
    var lockEl = document.getElementById('aliasesLockNote');
    var formEl = document.getElementById('aliasCreateForm');
    var quotaEl = document.getElementById('aliasesQuotaBadge');
    if (!listEl) return;
    try {
      var res = await fetch('/api/aliases', { credentials: 'same-origin', headers: apiHeaders() });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not load aliases');
      var limit = Number(data.limit || 0);
      var aliases = Array.isArray(data.aliases) ? data.aliases : [];
      var unlocked = (data.plan === 'pro' || data.plan === 'business') && limit > 0;
      if (quotaEl) quotaEl.textContent = unlocked ? (aliases.length + ' / ' + limit) : 'Pro / Business';
      if (lockEl) lockEl.classList.toggle('hidden', unlocked);
      if (formEl) formEl.classList.toggle('hidden', !unlocked);
      if (!unlocked) {
        listEl.innerHTML = '<div class="blocklist-empty">Create throwaway @coveset.com aliases to hide your real inbox and pause spam in 1 click.</div>';
        return;
      }
      if (aliases.length === 0) {
        listEl.innerHTML = '<div class="blocklist-empty">No aliases yet. Create your first alias above.</div>';
        return;
      }
      listEl.innerHTML = aliases.map(function (a) {
        return '<div class="pro-tool-row" data-alias-id="' + esc(a.id) + '">' +
          '<div class="pro-tool-row-main">' +
            '<div class="pro-tool-addr-line">' +
              '<code class="pro-tool-code">' + esc(a.address) + '</code>' +
              '<span class="pro-tool-chip ' + (a.enabled ? 'is-ok' : 'is-muted') + '">' + (a.enabled ? 'Active' : 'Paused') + '</span>' +
              (a.receivedCount > 0 ? '<span class="pro-tool-chip is-muted">' + a.receivedCount + ' mail</span>' : '') +
            '</div>' +
            (a.label ? '<div class="pro-tool-sub">' + esc(a.label) + '</div>' : '') +
          '</div>' +
          '<div class="pro-tool-actions">' +
            '<button type="button" class="settings-outline-btn settings-sm-btn" data-alias-copy="' + esc(a.address) + '">Copy</button>' +
            '<button type="button" class="settings-outline-btn settings-sm-btn" data-alias-toggle="' + esc(a.id) + '" data-next="' + (a.enabled ? '0' : '1') + '">' + (a.enabled ? 'Pause' : 'Resume') + '</button>' +
            '<button type="button" class="settings-outline-btn settings-sm-btn pro-btn-del" data-alias-del="' + esc(a.id) + '">Delete</button>' +
          '</div>' +
        '</div>';
      }).join('');
    } catch (e) {
      listEl.innerHTML = '<div class="blocklist-empty">Failed to load aliases.</div>';
    }
  }

  /* ---------------- 2. CUSTOM SIGNATURE ---------------- */
  async function loadSignature() {
    var lockEl = document.getElementById('signatureLockNote');
    var formEl = document.getElementById('signatureForm');
    var enEl = document.getElementById('signatureEnabledToggle');
    var txtEl = document.getElementById('signatureTextInput');
    var badgeEl = document.getElementById('signaturePlanBadge');
    if (!formEl) return;
    try {
      var res = await fetch('/api/signature', { credentials: 'same-origin', headers: apiHeaders() });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.success) return;
      var allowed = Boolean(data.allowed);
      if (badgeEl) badgeEl.textContent = allowed ? 'Unlocked' : 'Pro / Business';
      if (lockEl) lockEl.classList.toggle('hidden', allowed);
      formEl.classList.toggle('hidden', !allowed);
      if (enEl) enEl.checked = Boolean(data.signature && data.signature.enabled);
      if (txtEl) txtEl.value = (data.signature && data.signature.text) || '';
    } catch (e) {}
  }

  /* ---------------- 3. SCHEDULED EMAILS ---------------- */
  async function loadScheduled() {
    var listEl = document.getElementById('scheduledList');
    var quotaEl = document.getElementById('scheduledQuotaBadge');
    if (!listEl) return;
    try {
      var res = await fetch('/api/scheduled', { credentials: 'same-origin', headers: apiHeaders() });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not load scheduled emails');
      var items = Array.isArray(data.scheduled) ? data.scheduled : [];
      var pendingCount = items.filter(function (x) { return x.status === 'pending'; }).length;
      if (quotaEl) quotaEl.textContent = pendingCount + ' / ' + (data.limit || 5) + ' pending';
      if (items.length === 0) {
        listEl.innerHTML = '<div class="blocklist-empty">No scheduled emails yet. Use the Schedule button inside Compose to send later.</div>';
        return;
      }
      listEl.innerHTML = items.map(function (it) {
        var chipCls = it.status === 'sent' ? 'is-ok' : (it.status === 'failed' ? 'is-err' : 'is-warn');
        return '<div class="pro-tool-row">' +
          '<div class="pro-tool-row-main">' +
            '<div class="pro-tool-addr-line">' +
              '<strong>' + esc(it.subject || '(No Subject)') + '</strong>' +
              '<span class="pro-tool-chip ' + chipCls + '">' + esc(it.status) + '</span>' +
              (it.hasAttachments ? '<span class="pro-tool-chip is-muted">' + it.attachmentCount + ' file</span>' : '') +
            '</div>' +
            '<div class="pro-tool-sub">To: ' + esc(it.to) + ' · Send at: ' + esc(formatDateTime(it.sendAt)) + (it.error ? (' · ' + esc(it.error)) : '') + '</div>' +
          '</div>' +
          '<div class="pro-tool-actions">' +
            (it.status === 'pending'
              ? '<button type="button" class="settings-outline-btn settings-sm-btn" data-sched-send="' + esc(it.id) + '">Send now</button>' +
                '<button type="button" class="settings-outline-btn settings-sm-btn pro-btn-del" data-sched-cancel="' + esc(it.id) + '">Cancel</button>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');
    } catch (e) {
      listEl.innerHTML = '<div class="blocklist-empty">Failed to load scheduled queue.</div>';
    }
  }

  /* ---------------- 4. CUSTOM DOMAINS (BUSINESS) ---------------- */
  async function loadCustomDomains() {
    var listEl = document.getElementById('customDomainsList');
    var lockEl = document.getElementById('customDomainsLockNote');
    var formEl = document.getElementById('customDomainForm');
    var quotaEl = document.getElementById('customDomainsQuotaBadge');
    if (!listEl) return;
    try {
      var res = await fetch('/api/custom-domains', { credentials: 'same-origin', headers: apiHeaders() });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not load domains');
      var limit = Number(data.limit || 0);
      var domains = Array.isArray(data.domains) ? data.domains : [];
      var unlocked = data.plan === 'business' && limit > 0;
      updateComposeFromSelector(unlocked ? domains : []);
      if (quotaEl) quotaEl.textContent = unlocked ? (domains.length + ' / ' + limit) : 'Business ($15/mo)';
      if (lockEl) lockEl.classList.toggle('hidden', unlocked);
      if (formEl) formEl.classList.toggle('hidden', !unlocked);
      if (!unlocked) {
        listEl.innerHTML = '<div class="blocklist-empty">Connect your own brand domain (e.g. you@yourbrand.com) with TXT, MX, and SPF verification on Coveset Business.</div>';
        return;
      }
      if (domains.length === 0) {
        listEl.innerHTML = '<div class="blocklist-empty">No custom domains connected yet.</div>';
        return;
      }
      listEl.innerHTML = domains.map(function (d) {
        var domName = String(d.domain || '');
        var rowsData = [
          {
            type: 'TXT',
            purpose: 'Ownership',
            host: '_coveset-verify',
            value: 'coveset-verify=' + String(d.verifyToken || ''),
            priority: '-',
            ok: Boolean(d.dnsTxtOk)
          },
          {
            type: 'MX',
            purpose: 'Incoming mail',
            host: '@',
            value: 'route1.mx.cloudflare.net',
            priority: '41',
            ok: Boolean(d.dnsMxOk)
          },
          {
            type: 'MX',
            purpose: 'Incoming backup',
            host: '@',
            value: 'route2.mx.cloudflare.net',
            priority: '55',
            ok: Boolean(d.dnsMxOk)
          },
          {
            type: 'TXT',
            purpose: 'SPF (sending)',
            host: '@',
            value: 'v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all',
            priority: '-',
            ok: Boolean(d.dnsSpfOk)
          }
        ];

        var renderRows = function (list) {
          return list.map(function (rec) {
            return '<tr>' +
              '<td><span class="pro-tool-chip is-muted">' + esc(rec.type) + '</span><div class="pro-dns-purpose">' + esc(rec.purpose) + '</div></td>' +
              '<td class="pro-dns-host-col"><div class="pro-dns-cell"><code class="pro-dns-val pro-dns-val-nowrap">' + esc(rec.host) + '</code><button type="button" class="pro-copy-mini" data-dns-copy="' + esc(rec.host) + '" title="Copy Host">Copy</button></div></td>' +
              '<td><div class="pro-dns-cell"><code class="pro-dns-val">' + esc(rec.value) + '</code><button type="button" class="pro-copy-mini" data-dns-copy="' + esc(rec.value) + '" title="Copy Value">Copy</button></div></td>' +
              '<td class="pro-dns-prio">' + esc(rec.priority) + '</td>' +
              '<td><span class="pro-tool-chip ' + (rec.ok ? 'is-ok' : 'is-muted') + '">' + (rec.ok ? 'Verified' : 'Pending') + '</span></td>' +
            '</tr>';
          }).join('');
        };

        var renderPendingGuide = function (list, dName) {
          if (!list.length) return '';
          var cards = list.map(function (rec, idx) {
            var fullHost = rec.host === '@' ? dName : (rec.host + '.' + dName);
            var isMx = rec.type === 'MX';
            return '<div class="pro-pending-guide-card">' +
              '<div class="pro-pending-guide-head">' +
                '<span class="pro-pending-step-num">' + (idx + 1) + '</span>' +
                '<strong>' + esc(rec.type) + ' Record: ' + esc(rec.purpose) + '</strong>' +
                '<span class="pro-tool-chip is-muted">Pending</span>' +
              '</div>' +
              '<div class="pro-pending-kv-grid">' +
                '<div class="pro-kv-row"><span class="pro-kv-key">Type</span><div class="pro-kv-val"><code class="pro-dns-val">' + esc(rec.type) + '</code></div></div>' +
                '<div class="pro-kv-row"><span class="pro-kv-key">Name / Host</span><div class="pro-kv-val"><code class="pro-dns-val pro-dns-val-nowrap">' + esc(rec.host) + '</code><button type="button" class="pro-copy-mini" data-dns-copy="' + esc(rec.host) + '">Copy</button>' + (rec.host !== '@' ? '<span class="pro-kv-note">or full: <code class="pro-dns-val">' + esc(fullHost) + '</code> <button type="button" class="pro-copy-mini" data-dns-copy="' + esc(fullHost) + '">Copy</button></span>' : '<span class="pro-kv-note">(means root domain ' + esc(dName) + ')</span>') + '</div></div>' +
                '<div class="pro-kv-row"><span class="pro-kv-key">' + (isMx ? 'Mail server' : 'Content / Value') + '</span><div class="pro-kv-val"><code class="pro-dns-val">' + esc(rec.value) + '</code><button type="button" class="pro-copy-mini" data-dns-copy="' + esc(rec.value) + '">Copy</button></div></div>' +
                '<div class="pro-kv-row"><span class="pro-kv-key">Priority</span><div class="pro-kv-val"><code class="pro-dns-val">' + esc(isMx ? rec.priority : 'Not required (leave blank)') + '</code></div></div>' +
                '<div class="pro-kv-row"><span class="pro-kv-key">TTL</span><div class="pro-kv-val"><code class="pro-dns-val">Auto (or 3600 / 1 hour)</code></div></div>' +
              '</div>' +
            '</div>';
          }).join('');

          var providerWalkthrough = '<details class="pro-dns-howto-fold" open>' +
            '<summary>Step-by-step instructions (Cloudflare, Namecheap, GoDaddy &amp; troubleshooting)</summary>' +
            '<div class="pro-howto-grid">' +
              '<div class="pro-howto-box">' +
                '<strong>Cloudflare</strong>' +
                '<ol>' +
                  '<li>Sign in at dash.cloudflare.com and click <strong>' + esc(dName) + '</strong>.</li>' +
                  '<li>Go to <strong>DNS → Records</strong> and click <strong>+ Add record</strong>.</li>' +
                  '<li>Paste Type, Name, and Content from the card(s) above.</li>' +
                  '<li>Leave TTL on <strong>Auto</strong> (Proxy is auto DNS only for TXT/MX) and click <strong>Save</strong>.</li>' +
                '</ol>' +
              '</div>' +
              '<div class="pro-howto-box">' +
                '<strong>Namecheap</strong>' +
                '<ol>' +
                  '<li>Open <strong>Domain List</strong> and click <strong>Manage</strong> next to <strong>' + esc(dName) + '</strong>.</li>' +
                  '<li>Open the <strong>Advanced DNS</strong> tab and click <strong>Add New Record</strong>.</li>' +
                  '<li>Enter Type, Host (use short name above), and Value.</li>' +
                  '<li>Set TTL to <strong>Automatic</strong> and click the green checkmark to save.</li>' +
                '</ol>' +
              '</div>' +
              '<div class="pro-howto-box">' +
                '<strong>GoDaddy / Other</strong>' +
                '<ol>' +
                  '<li>Open <strong>My Products → DNS</strong> for <strong>' + esc(dName) + '</strong>.</li>' +
                  '<li>Click <strong>Add New Record</strong> and choose the exact Type above.</li>' +
                  '<li>Paste Name and Value (Priority only for MX), then leave TTL as default.</li>' +
                  '<li>Click <strong>Save</strong> and wait 5 to 15 minutes before verifying.</li>' +
                '</ol>' +
              '</div>' +
            '</div>' +
            '<div class="pro-howto-tips">' +
              '<strong>Still showing Pending?</strong> ' +
              'Do not wrap the value in extra quotes (<code>"</code>) or add trailing spaces. Make sure Host did not duplicate your domain (avoid <code>_coveset-verify.' + esc(dName) + '.' + esc(dName) + '</code>). DNS changes usually propagate in 5 to 15 minutes (sometimes up to 1 hour), then click <strong>Verify DNS</strong> again.' +
            '</div>' +
          '</details>';

          return '<div class="pro-pending-guides">' + cards + providerWalkthrough + '</div>';
        };

        var pendingRows = rowsData.filter(function (r) { return !r.ok; });
        var verifiedRows = rowsData.filter(function (r) { return r.ok; });

        var pendingTableHtml = pendingRows.length > 0
          ? renderPendingGuide(pendingRows, domName)
          : '<div class="pro-dns-all-ok">All 4 DNS records are verified.</div>';

        var verifiedFoldHtml = verifiedRows.length > 0
          ? '<details class="pro-dns-verified-fold">' +
              '<summary>Show ' + verifiedRows.length + ' verified record' + (verifiedRows.length > 1 ? 's' : '') + ' (' + verifiedRows.map(function (r) { return r.type; }).join(', ') + ')</summary>' +
              '<div class="pro-dns-verified-chips">' +
                verifiedRows.map(function (r) {
                  return '<div class="pro-dns-verified-item">' +
                    '<span class="pro-tool-chip is-muted">' + esc(r.type) + '</span>' +
                    '<span class="pro-dns-verified-label">' + esc(r.purpose) + '</span>' +
                    '<span class="pro-tool-chip is-ok">Verified</span>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</details>'
          : '';

        var usageGuideHtml = (d.status === 'active' || d.status === 'verified')
          ? '<div class="pro-dns-usage-box">' +
              '<div class="pro-dns-usage-title">How to use ' + esc(domName) + '</div>' +
              '<div class="pro-dns-usage-grid">' +
                '<div class="pro-dns-usage-item">' +
                  '<strong>1. Receive emails here</strong>' +
                  '<p>Any email sent to <code>*@' + esc(domName) + '</code> (like <code>hello@' + esc(domName) + '</code> or <code>support@' + esc(domName) + '</code>) routes into your inbox automatically with a <code>Via:</code> label (when Cloudflare Email Routing Catch-All points to Coveset).</p>' +
                '</div>' +
                '<div class="pro-dns-usage-item">' +
                  '<strong>2. External domain forwarding</strong>' +
                  '<p>If your domain is managed in another Cloudflare/registrar account, set its Email Routing Catch-All to forward to:</p>' +
                  '<div class="pro-dns-cell" style="margin-top:4px;"><code class="pro-dns-val">' + esc((typeof currentAccount !== 'undefined' && currentAccount && currentAccount.address) || 'your@coveset.com') + '</code><button type="button" class="pro-copy-mini" data-dns-copy="' + esc((typeof currentAccount !== 'undefined' && currentAccount && currentAccount.address) || '') + '">Copy</button></div>' +
                '</div>' +
                '<div class="pro-dns-usage-item">' +
                  '<strong>3. Reply &amp; send as @' + esc(domName) + '</strong>' +
                  '<p>Open <strong>Compose</strong> to use the new <strong>From</strong> selector (e.g. <code>hello@' + esc(domName) + '</code>). Replies automatically come right back to this inbox.</p>' +
                '</div>' +
              '</div>' +
            '</div>'
          : '';

        var nextHint = d.status === 'active'
          ? 'All DNS checks passed! Follow the 3 usage cards above to receive and send mail with ' + domName + '.'
          : (d.status === 'verified'
            ? 'Ownership TXT is verified. Add the remaining pending MX/SPF records above, wait 5 to 15 minutes, then click Verify DNS.'
            : 'Add the pending TXT Ownership record above (Host: _coveset-verify). Most DNS panels (Cloudflare, Namecheap, GoDaddy) add .' + domName + ' automatically. Wait 5 to 15 minutes, then click Verify DNS.');

        return '<div class="pro-domain-card">' +
          '<div class="pro-tool-row" style="border:0;padding:0;">' +
            '<div class="pro-tool-row-main">' +
              '<div class="pro-tool-addr-line">' +
                '<strong>' + esc(domName) + '</strong>' +
                '<span class="pro-tool-chip ' + (d.status === 'active' ? 'is-ok' : (d.status === 'verified' ? 'is-warn' : 'is-muted')) + '">' + esc(d.status) + '</span>' +
                (verifiedRows.length > 0 ? '<span class="pro-tool-chip is-ok">' + verifiedRows.length + ' / 4 verified</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="pro-tool-actions">' +
              '<button type="button" class="settings-outline-btn settings-sm-btn" data-dom-verify="' + esc(d.id) + '">Verify DNS</button>' +
              '<button type="button" class="settings-outline-btn settings-sm-btn pro-btn-del" data-dom-del="' + esc(d.id) + '">Remove</button>' +
            '</div>' +
          '</div>' +
          (pendingRows.length > 0
            ? '<ol class="pro-dns-steps">' +
                '<li>Open DNS settings for <strong>' + esc(domName) + '</strong> (Cloudflare, Namecheap, GoDaddy, etc.).</li>' +
                '<li>Add the pending record' + (pendingRows.length > 1 ? 's' : '') + ' below using each <strong>Copy</strong> button (keep Cloudflare Proxy set to <strong>DNS only</strong>).</li>' +
                '<li>Wait 5 to 15 minutes for DNS propagation, then click <strong>Verify DNS</strong>.</li>' +
              '</ol>'
            : '') +
          pendingTableHtml +
          verifiedFoldHtml +
          usageGuideHtml +
          '<p class="pro-dns-hint">' + esc(nextHint) + '</p>' +
        '</div>';
      }).join('');
    } catch (e) {
      listEl.innerHTML = '<div class="blocklist-empty">Failed to load custom domains.</div>';
    }
  }

  function loadAll() {
    loadAliases();
    loadSignature();
    loadScheduled();
    loadCustomDomains();
  }

  /* ---------------- EVENT BINDINGS ---------------- */
  function bindEvents() {
    var aliasForm = document.getElementById('aliasCreateForm');
    if (aliasForm) {
      aliasForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var lblInput = document.getElementById('aliasLabelInput');
        var btn = document.getElementById('btnCreateAlias');
        if (btn) btn.disabled = true;
        try {
          var res = await fetch('/api/aliases', {
            method: 'POST',
            credentials: 'same-origin',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ label: lblInput ? lblInput.value.trim() : '' })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok || !data.success) throw new Error(data.error || 'Could not create alias');
          if (lblInput) lblInput.value = '';
          toast('Alias created: ' + data.alias.address);
          loadAliases();
        } catch (err) {
          toast(err.message);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    var aliasesList = document.getElementById('aliasesList');
    if (aliasesList) {
      aliasesList.addEventListener('click', async function (e) {
        var copyBtn = e.target.closest('[data-alias-copy]');
        if (copyBtn) {
          try { await navigator.clipboard.writeText(copyBtn.dataset.aliasCopy); toast('Alias copied!'); } catch (err) { toast('Copy failed'); }
          return;
        }
        var toggleBtn = e.target.closest('[data-alias-toggle]');
        if (toggleBtn) {
          var nextOn = toggleBtn.dataset.next === '1';
          var res = await fetch('/api/aliases/' + encodeURIComponent(toggleBtn.dataset.aliasToggle), {
            method: 'PATCH', credentials: 'same-origin',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ enabled: nextOn })
          });
          var d = await res.json().catch(function () { return {}; });
          if (res.ok && d.success) { toast(nextOn ? 'Alias resumed' : 'Alias paused'); loadAliases(); }
          else toast(d.error || 'Update failed');
          return;
        }
        var delBtn = e.target.closest('[data-alias-del]');
        if (delBtn) {
          var res2 = await fetch('/api/aliases/' + encodeURIComponent(delBtn.dataset.aliasDel), {
            method: 'DELETE', credentials: 'same-origin', headers: apiHeaders()
          });
          if (res2.ok) { toast('Alias deleted'); loadAliases(); }
          else toast('Delete failed');
        }
      });
    }

    var sigForm = document.getElementById('signatureForm');
    if (sigForm) {
      sigForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var enEl = document.getElementById('signatureEnabledToggle');
        var txtEl = document.getElementById('signatureTextInput');
        var btn = document.getElementById('btnSaveSignature');
        if (btn) btn.disabled = true;
        try {
          var textVal = txtEl ? txtEl.value.trim() : '';
          var htmlVal = textVal ? esc(textVal).replace(/\n/g, '<br>') : '';
          var res = await fetch('/api/signature', {
            method: 'PUT', credentials: 'same-origin',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ enabled: enEl ? enEl.checked : false, text: textVal, html: htmlVal })
          });
          var d = await res.json().catch(function () { return {}; });
          if (!res.ok || !d.success) throw new Error(d.error || 'Could not save signature');
          toast('Signature saved!');
        } catch (err) {
          toast(err.message);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    var schedList = document.getElementById('scheduledList');
    if (schedList) {
      schedList.addEventListener('click', async function (e) {
        var sendBtn = e.target.closest('[data-sched-send]');
        if (sendBtn) {
          sendBtn.disabled = true;
          var res = await fetch('/api/scheduled/' + encodeURIComponent(sendBtn.dataset.schedSend) + '/send-now', {
            method: 'POST', credentials: 'same-origin', headers: apiHeaders()
          });
          var d = await res.json().catch(function () { return {}; });
          if (res.ok && d.success) {
            toast('Scheduled email sent!');
            if (typeof fetchSentMessages === 'function') fetchSentMessages();
            loadScheduled();
          } else {
            toast(d.error || 'Failed to send');
            loadScheduled();
          }
          return;
        }
        var cancelBtn = e.target.closest('[data-sched-cancel]');
        if (cancelBtn) {
          var res2 = await fetch('/api/scheduled/' + encodeURIComponent(cancelBtn.dataset.schedCancel), {
            method: 'DELETE', credentials: 'same-origin', headers: apiHeaders()
          });
          if (res2.ok) { toast('Scheduled email canceled'); loadScheduled(); }
          else toast('Could not cancel');
        }
      });
    }

    var domForm = document.getElementById('customDomainForm');
    if (domForm) {
      domForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var inp = document.getElementById('customDomainInput');
        var btn = document.getElementById('btnAddCustomDomain');
        if (btn) btn.disabled = true;
        try {
          var res = await fetch('/api/custom-domains', {
            method: 'POST', credentials: 'same-origin',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ domain: inp ? inp.value.trim() : '' })
          });
          var d = await res.json().catch(function () { return {}; });
          if (!res.ok || !d.success) throw new Error(d.error || 'Could not add domain');
          if (inp) inp.value = '';
          toast('Domain added. Add DNS records and click Verify DNS.');
          loadCustomDomains();
        } catch (err) {
          toast(err.message);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    var domList = document.getElementById('customDomainsList');
    if (domList) {
      domList.addEventListener('click', async function (e) {
        var copyDnsBtn = e.target.closest('[data-dns-copy]');
        if (copyDnsBtn) {
          try {
            await navigator.clipboard.writeText(copyDnsBtn.dataset.dnsCopy);
            var orig = copyDnsBtn.textContent;
            copyDnsBtn.textContent = 'Copied';
            setTimeout(function () { copyDnsBtn.textContent = orig; }, 1200);
            toast('Copied DNS value');
          } catch (err) {
            toast('Copy failed');
          }
          return;
        }
        var verBtn = e.target.closest('[data-dom-verify]');
        if (verBtn) {
          verBtn.disabled = true;
          verBtn.textContent = 'Checking...';
          var res = await fetch('/api/custom-domains/' + encodeURIComponent(verBtn.dataset.domVerify) + '/verify', {
            method: 'POST', credentials: 'same-origin', headers: apiHeaders()
          });
          var d = await res.json().catch(function () { return {}; });
          if (res.ok && d.success) {
            toast('DNS status: ' + d.status + (d.dnsTxtOk ? ' (TXT verified)' : ' (TXT pending)'));
            loadCustomDomains();
          } else {
            toast(d.error || 'Verification failed');
            verBtn.disabled = false;
            verBtn.textContent = 'Verify DNS';
          }
          return;
        }
        var delBtn = e.target.closest('[data-dom-del]');
        if (delBtn) {
          var res2 = await fetch('/api/custom-domains/' + encodeURIComponent(delBtn.dataset.domDel), {
            method: 'DELETE', credentials: 'same-origin', headers: apiHeaders()
          });
          if (res2.ok) { toast('Domain removed'); loadCustomDomains(); }
          else toast('Remove failed');
        }
      });
    }

    /* Compose Schedule Send Bar */
    var toggleBtn = document.getElementById('composeScheduleToggleBtn');
    var bar = document.getElementById('composeScheduleBar');
    var dtInput = document.getElementById('composeScheduleInput');
    var confirmBtn = document.getElementById('composeScheduleConfirmBtn');
    var cancelSchedBtn = document.getElementById('composeScheduleCancelBtn');
    var btn1h = document.getElementById('schedPreset1h');
    var btnTom = document.getElementById('schedPresetTomorrow');

    if (toggleBtn && bar) {
      toggleBtn.addEventListener('click', function () {
        var opening = bar.classList.contains('hidden');
        bar.classList.toggle('hidden', !opening);
        if (opening && dtInput && !dtInput.value) {
          dtInput.value = toLocalDatetimeValue(new Date(Date.now() + 60 * 60 * 1000));
        }
      });
    }
    if (cancelSchedBtn && bar) {
      cancelSchedBtn.addEventListener('click', function () { bar.classList.add('hidden'); });
    }
    if (btn1h && dtInput) {
      btn1h.addEventListener('click', function () {
        dtInput.value = toLocalDatetimeValue(new Date(Date.now() + 60 * 60 * 1000));
      });
    }
    if (btnTom && dtInput) {
      btnTom.addEventListener('click', function () {
        var tm = new Date(Date.now() + 24 * 60 * 60 * 1000);
        tm.setHours(9, 0, 0, 0);
        dtInput.value = toLocalDatetimeValue(tm);
      });
    }
    if (confirmBtn) {
      confirmBtn.addEventListener('click', async function () {
        if (typeof currentAccount === 'undefined' || !currentAccount) {
          return toast('Please sign in first.');
        }
        var toVal = (document.getElementById('composeToInput') || {}).value || '';
        var ccVal = (document.getElementById('composeCcInput') || {}).value || '';
        var bccVal = (document.getElementById('composeBccInput') || {}).value || '';
        var subjVal = (document.getElementById('composeSubjectInput') || {}).value || '';
        var textVal = typeof getComposePlainText === 'function' ? getComposePlainText() : '';
        var htmlVal = typeof getComposeHtml === 'function' ? getComposeHtml() : '';
        var dtVal = dtInput ? dtInput.value : '';
        if (!toVal.trim() || !toVal.includes('@')) return toast('Please enter a valid To email address.');
        if (!dtVal) return toast('Pick a date and time to schedule.');
        var sendAtMs = new Date(dtVal).getTime();
        if (!isFinite(sendAtMs) || sendAtMs < Date.now() + 60 * 1000) {
          return toast('Schedule time must be at least 1 minute in the future.');
        }
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Scheduling...';
        try {
          var res;
          if (typeof composeAttachments !== 'undefined' && Array.isArray(composeAttachments) && composeAttachments.length > 0) {
            var fd = new FormData();
            fd.append('to', toVal.trim());
            if (ccVal.trim()) fd.append('cc', ccVal.trim());
            if (bccVal.trim()) fd.append('bcc', bccVal.trim());
            fd.append('subject', subjVal.trim());
            fd.append('text', textVal);
            if (htmlVal) fd.append('html', htmlVal);
            fd.append('sendAt', String(sendAtMs));
            composeAttachments.forEach(function (f) { fd.append('attachments', f, f.name); });
            res = await fetch('/api/scheduled', { method: 'POST', credentials: 'same-origin', headers: apiHeaders(), body: fd });
          } else {
            res = await fetch('/api/scheduled', {
              method: 'POST', credentials: 'same-origin',
              headers: apiHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({ to: toVal.trim(), cc: ccVal.trim(), bcc: bccVal.trim(), subject: subjVal.trim(), text: textVal, html: htmlVal, sendAt: sendAtMs })
            });
          }
          var d = await res.json().catch(function () { return {}; });
          if (!res.ok || !d.success) throw new Error(d.error || 'Could not schedule email');
          if (bar) bar.classList.add('hidden');
          toast('Scheduled for ' + formatDateTime(sendAtMs));
          var closeBtn = document.getElementById('composeCancelBtn');
          if (typeof activeDraftId !== 'undefined' && activeDraftId && typeof deleteDraftById === 'function') {
            var oldId = activeDraftId;
            activeDraftId = null;
            await deleteDraftById(oldId, true);
          }
          var form = document.getElementById('composeForm');
          if (form) form.reset();
          if (typeof setComposeContent === 'function') setComposeContent('', '');
          if (typeof resetComposeAttachments === 'function') resetComposeAttachments();
          var modal = document.getElementById('composeModal');
          if (modal) modal.classList.add('hidden');
          loadScheduled();
        } catch (err) {
          toast(err.message);
        } finally {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Schedule send';
        }
      });
    }
  }

  function updateComposeFromSelector(domains) {
    var row = document.getElementById('composeCustomFromField');
    var sel = document.getElementById('composeFromDomainSelect');
    var localInp = document.getElementById('composeFromLocalInput');
    if (!row || !sel) return;
    var activeDomains = (domains || []).filter(function (d) { return d && (d.status === 'active' || d.status === 'verified'); });
    var primary = (typeof currentAccount !== 'undefined' && currentAccount && currentAccount.address) ? currentAccount.address : '';
    if (!primary || activeDomains.length === 0) {
      row.classList.add('hidden');
      sel.innerHTML = '';
      if (localInp) localInp.classList.add('hidden');
      return;
    }
    var opts = '<option value="primary">' + esc(primary) + '</option>' +
      activeDomains.map(function (d) { return '<option value="' + esc(d.domain) + '">@' + esc(d.domain) + '</option>'; }).join('');
    sel.innerHTML = opts;
    row.classList.remove('hidden');
    if (localInp) localInp.classList.toggle('hidden', sel.value === 'primary');
    if (!sel.dataset.boundFrom) {
      sel.dataset.boundFrom = '1';
      sel.addEventListener('change', function () {
        if (localInp) localInp.classList.toggle('hidden', sel.value === 'primary');
      });
    }
  }

  function getSelectedFrom() {
    var row = document.getElementById('composeCustomFromField');
    var sel = document.getElementById('composeFromDomainSelect');
    var localInp = document.getElementById('composeFromLocalInput');
    if (!row || row.classList.contains('hidden') || !sel || sel.value === 'primary') return '';
    var dom = String(sel.value || '').trim().toLowerCase();
    var local = String((localInp && localInp.value) || 'hello').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'hello';
    return dom ? (local + '@' + dom) : '';
  }

  window.CovesetProTools = { loadAll: loadAll, loadAliases: loadAliases, loadSignature: loadSignature, loadScheduled: loadScheduled, loadCustomDomains: loadCustomDomains, getSelectedFrom: getSelectedFrom };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})();
