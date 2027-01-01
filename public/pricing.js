(function () {
  var PADDLE_CLIENT_TOKEN = 'live_6874454ae9843ed5d01580ca8ff';
  var PRICE_IDS = {
    monthly: 'pri_01mb6q7dsr751bxg4ekzprrb7a',
    annual: 'pri_01mb6q7rh7r3yn9xn6n14kfm5m'
  };
  // Paddle Billing (Live) Business / Ultimate price IDs
  var BUSINESS_PRICE_IDS = {
    monthly: 'pri_01mb9ht1ka75xh0w8rbpny98k6',
    annual: 'pri_01mb9htw5684mfqt5ayk9qt2n7'
  };

  var selectedCycle = 'monthly';
  var currentAccount = null;
  var paddleReady = false;

  var btnMonthly = document.getElementById('billMonthlyBtn');
  var btnAnnual = document.getElementById('billAnnualBtn');
  var priceAmount = document.getElementById('proPriceAmount');
  var pricePeriod = document.getElementById('proPricePeriod');
  var priceAlt = document.getElementById('proPriceAlt');
  var bizPriceAmount = document.getElementById('bizPriceAmount');
  var bizPricePeriod = document.getElementById('bizPricePeriod');
  var bizPriceAlt = document.getElementById('bizPriceAlt');
  var btnUpgrade = document.getElementById('btnUpgradePro');
  var btnUpgradeBiz = document.getElementById('btnUpgradeBusiness');
  var statusNote = document.getElementById('pricingActionStatus');
  var bizStatusNote = document.getElementById('bizActionStatus');

  function setStatus(el, text, isError) {
    if (!el) return;
    if (!text) {
      el.textContent = '';
      el.hidden = true;
      return;
    }
    el.textContent = text;
    el.className = 'pricing-action-status' + (isError ? ' is-error' : '');
    el.hidden = false;
  }

  function renderCycle() {
    var isAnnual = selectedCycle === 'annual';
    if (btnMonthly) {
      btnMonthly.classList.toggle('active', !isAnnual);
      btnMonthly.setAttribute('aria-pressed', String(!isAnnual));
    }
    if (btnAnnual) {
      btnAnnual.classList.toggle('active', isAnnual);
      btnAnnual.setAttribute('aria-pressed', String(isAnnual));
    }
    if (priceAmount) priceAmount.textContent = isAnnual ? '$48' : '$5';
    if (pricePeriod) pricePeriod.textContent = isAnnual ? ' / year' : ' / month';
    if (priceAlt) {
      priceAlt.textContent = isAnnual
        ? 'Equivalent to $4 / month (save 20%)'
        : 'Or $48 / year (save 20%)';
    }
    if (bizPriceAmount) bizPriceAmount.textContent = isAnnual ? '$144' : '$15';
    if (bizPricePeriod) bizPricePeriod.textContent = isAnnual ? ' / year' : ' / month';
    if (bizPriceAlt) {
      bizPriceAlt.textContent = isAnnual
        ? 'Equivalent to $12 / month (save 20%)'
        : 'Or $144 / year (save 20%)';
    }
  }

  function initPaddle() {
    if (paddleReady) return true;
    if (typeof window.Paddle === 'undefined' || !window.Paddle.Initialize) {
      return false;
    }
    try {
      window.Paddle.Initialize({
        token: PADDLE_CLIENT_TOKEN,
        eventCallback: function (ev) {
          if (ev && ev.name === 'checkout.completed') {
            setStatus(statusNote, 'Payment received! Your plan will activate within a moment.', false);
          }
        }
      });
      paddleReady = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadSession() {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.authenticated && data.account && data.account.address) {
          currentAccount = data.account;
          if (currentAccount.plan === 'business') {
            if (btnUpgradeBiz) { btnUpgradeBiz.textContent = 'Ultimate active'; btnUpgradeBiz.disabled = true; }
            if (btnUpgrade) { btnUpgrade.textContent = 'Included in Ultimate'; btnUpgrade.disabled = true; }
            setStatus(bizStatusNote, 'Your mailbox ' + currentAccount.address + ' is on Coveset Business (Ultimate).', false);
          } else if (currentAccount.plan === 'pro' && btnUpgrade) {
            btnUpgrade.textContent = 'Pro plan active';
            btnUpgrade.disabled = true;
            setStatus(statusNote, 'Your mailbox ' + currentAccount.address + ' is already on Coveset Pro.', false);
          } else {
            setStatus(statusNote, 'Upgrading mailbox: ' + currentAccount.address, false);
          }
        }
      })
      .catch(function () {});
  }

  if (btnMonthly) {
    btnMonthly.addEventListener('click', function () {
      selectedCycle = 'monthly';
      renderCycle();
    });
  }
  if (btnAnnual) {
    btnAnnual.addEventListener('click', function () {
      selectedCycle = 'annual';
      renderCycle();
    });
  }

  if (btnUpgrade) {
    btnUpgrade.addEventListener('click', function () {
      setStatus(statusNote, '', false);
      if (!currentAccount || !currentAccount.address) {
        setStatus(statusNote, 'Please sign in to your @coveset.com mailbox first so Pro links directly to your account.', true);
        window.setTimeout(function () { window.location.href = '/signin'; }, 900);
        return;
      }
      if (!initPaddle()) {
        setStatus(statusNote, 'Checkout could not load right now. Please refresh or disable blockers for cdn.paddle.com.', true);
        return;
      }
      var priceId = PRICE_IDS[selectedCycle] || PRICE_IDS.monthly;
      try {
        window.Paddle.Checkout.open({
          items: [{ priceId: priceId, quantity: 1 }],
          customer: { email: currentAccount.address },
          customData: { accountEmail: currentAccount.address },
          settings: {
            displayMode: 'overlay',
            theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
            locale: 'en'
          }
        });
      } catch (e) {
        setStatus(statusNote, 'Could not open checkout. Please try again in a moment.', true);
      }
    });
  }

  if (btnUpgradeBiz) {
    btnUpgradeBiz.addEventListener('click', function () {
      var bizPriceId = BUSINESS_PRICE_IDS[selectedCycle] || BUSINESS_PRICE_IDS.monthly;
      if (bizPriceId) {
        if (!currentAccount || !currentAccount.address) {
          setStatus(bizStatusNote, 'Please sign in first so Ultimate links to your mailbox.', true);
          window.setTimeout(function () { window.location.href = '/signin'; }, 900);
          return;
        }
        if (!initPaddle()) {
          setStatus(bizStatusNote, 'Checkout could not load right now. Please refresh.', true);
          return;
        }
        window.Paddle.Checkout.open({
          items: [{ priceId: bizPriceId, quantity: 1 }],
          customer: { email: currentAccount.address },
          customData: { accountEmail: currentAccount.address },
          settings: {
            displayMode: 'overlay',
            theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
            locale: 'en'
          }
        });
        return;
      }
      setStatus(bizStatusNote, 'Business ($15/mo) activation is open via support@coveset.com while Paddle checkout activates.', false);
      window.location.href = 'mailto:support@coveset.com?subject=Coveset%20Business%20Ultimate%20Plan%20(%2415%2Fmo)';
    });
  }

  renderCycle();
  loadSession();
  if (typeof window.Paddle !== 'undefined') initPaddle();
})();
