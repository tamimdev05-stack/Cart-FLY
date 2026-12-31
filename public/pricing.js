(function () {
  var PADDLE_CLIENT_TOKEN = 'live_6874454ae9843ed5d01580ca8ff';
  var PRICE_IDS = {
    monthly: 'pri_01mb6q7dsr751bxg4ekzprrb7a',
    annual: 'pri_01mb6q7rh7r3yn9xn6n14kfm5m'
  };

  var selectedCycle = 'monthly';
  var currentAccount = null;
  var paddleReady = false;

  var btnMonthly = document.getElementById('billMonthlyBtn');
  var btnAnnual = document.getElementById('billAnnualBtn');
  var priceAmount = document.getElementById('proPriceAmount');
  var pricePeriod = document.getElementById('proPricePeriod');
  var priceAlt = document.getElementById('proPriceAlt');
  var btnUpgrade = document.getElementById('btnUpgradePro');
  var statusNote = document.getElementById('pricingActionStatus');

  function setStatus(text, isError) {
    if (!statusNote) return;
    if (!text) {
      statusNote.textContent = '';
      statusNote.hidden = true;
      return;
    }
    statusNote.textContent = text;
    statusNote.className = 'pricing-action-status' + (isError ? ' is-error' : '');
    statusNote.hidden = false;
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
            setStatus('Payment received! Your Coveset Pro plan will activate within a moment.', false);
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
          if (currentAccount.plan === 'pro' && btnUpgrade) {
            btnUpgrade.textContent = 'Pro plan active';
            btnUpgrade.disabled = true;
            setStatus('Your mailbox ' + currentAccount.address + ' is already on Coveset Pro.', false);
          } else {
            setStatus('Upgrading mailbox: ' + currentAccount.address, false);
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
      setStatus('', false);
      if (!currentAccount || !currentAccount.address) {
        setStatus('Please sign in to your @coveset.com mailbox first so Pro links directly to your account.', true);
        window.setTimeout(function () {
          window.location.href = '/signin';
        }, 900);
        return;
      }
      if (!initPaddle()) {
        setStatus('Checkout could not load right now. Please refresh or disable blockers for cdn.paddle.com.', true);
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
        setStatus('Could not open checkout. Please try again in a moment.', true);
      }
    });
  }

  renderCycle();
  loadSession();
  if (typeof window.Paddle !== 'undefined') initPaddle();
})();
