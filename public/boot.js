(function() {
  try {
    var t = localStorage.getItem('mailflux-theme');
    if (t === 'dark' || t === 'light') {
      document.documentElement.dataset.theme = t;
    } else {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light';
    }
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
  try {
    var s = localStorage.getItem('mailtm_current_account') || sessionStorage.getItem('mailtm_current_account');
    if (s) {
      var a = JSON.parse(s);
      if (a && a.address && a.token) {
        document.documentElement.classList.add('has-session');
        if (/\/settings\/?$/i.test(location.pathname || '')) {
          document.documentElement.classList.add('viewing-settings');
        }
      }
    }
  } catch (e) {}
})();
