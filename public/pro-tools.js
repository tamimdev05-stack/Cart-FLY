/* =====================================================================
 * Coveset Pro Tools (v5.81)
 * 1. Hide-My-Email Aliases (Pro: 10, Business/Ultimate: 50)
 * 2. Custom Email Signature (Pro & Business/Ultimate)
 * 3. Scheduled Send / Send Later (Free: 5, Pro: 50, Business: 100)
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
      if (quotaEl) quotaEl.textContent = unlocked ? (aliases.length + ' / ' + limit) : 'Pro / Ultimate';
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
      if (badgeEl) badgeEl.textContent = allowed ? 'Unlocked' : 'Pro / Ultimate';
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

  function loadAll() {
    loadAliases();
    loadSignature();
    loadScheduled();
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
            method: 'POST', credentials: 'same-origin',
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

  window.CovesetProTools = { loadAll: loadAll, loadAliases: loadAliases, loadSignature: loadSignature, loadScheduled: loadScheduled };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})();
