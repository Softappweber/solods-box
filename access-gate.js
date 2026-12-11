
/* ============================================================
   SoloDS Box — Customer Access Gate
   This file must be loaded after the main dashboard inline script.
   Premium modules and Google Identity Services are loaded only
   after the Apps Script allowlist approves the customer.
   ============================================================ */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var customerName = params.get('user') || 'test';
  var approved = false;

  function showGate(title, message) {
    var old = document.getElementById('solodsAccessGate');
    if (old) old.remove();

    var screen = document.createElement('div');
    screen.id = 'solodsAccessGate';
    screen.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:2147483000',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:24px', 'background:#0a0a0f', 'color:#f5f5f7',
      'font-family:Arial,sans-serif', 'text-align:center'
    ].join(';');

    var card = document.createElement('div');
    card.style.cssText = [
      'width:100%', 'max-width:460px', 'padding:38px 28px',
      'border:1px solid #292938', 'border-radius:22px',
      'background:#131318', 'box-shadow:0 20px 60px rgba(0,0,0,.45)'
    ].join(';');

    var mark = document.createElement('div');
    mark.textContent = 'B';
    mark.style.cssText = [
      'width:64px', 'height:64px', 'margin:0 auto 20px',
      'display:flex', 'align-items:center', 'justify-content:center',
      'border-radius:18px', 'font-size:30px', 'font-weight:800',
      'color:white', 'background:linear-gradient(135deg,#6366f1,#8b5cf6)'
    ].join(';');

    var heading = document.createElement('h1');
    heading.textContent = title;
    heading.style.cssText = 'font-size:25px;margin:0 0 12px';

    var detail = document.createElement('p');
    detail.textContent = message;
    detail.style.cssText = 'color:#a1a1aa;font-size:14px;line-height:1.65;margin:0';

    card.appendChild(mark);
    card.appendChild(heading);
    card.appendChild(detail);
    screen.appendChild(card);
    document.body.appendChild(screen);

    var main = document.getElementById('mainContent');
    var connect = document.getElementById('connectSection');
    var progress = document.getElementById('uploadProgressContainer');
    var progressText = document.getElementById('uploadProgressText');
    if (main) main.style.display = 'none';
    if (connect) connect.style.display = 'none';
    if (progress) progress.style.display = 'none';
    if (progressText) progressText.style.display = 'none';
  }

  function clearGate() {
    var screen = document.getElementById('solodsAccessGate');
    if (screen) screen.remove();
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = function () { resolve(); };
      script.onerror = function () {
        reject(new Error('A required SoloDS component could not be loaded: ' + src));
      };
      document.body.appendChild(script);
    });
  }

  function loadCustomerConfig() {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = './' + encodeURIComponent(customerName) + '/config.js';
      script.onload = function () {
        if (typeof USER_CONFIG === 'undefined' || !USER_CONFIG.apiUrl) {
          reject(new Error('Customer configuration is missing its Apps Script API URL.'));
          return;
        }
        userName = customerName;
        API_URL = USER_CONFIG.apiUrl;
        resolve(USER_CONFIG.apiUrl);
      };
      script.onerror = function () {
        reject(new Error('This customer link is not configured.'));
      };
      document.body.appendChild(script);
    });
  }

  function checkServerAccess(apiUrl) {
    return new Promise(function (resolve, reject) {
      var callback = 'solods_access_' + Date.now() + '_' +
        Math.floor(Math.random() * 100000);
      var script = document.createElement('script');
      var finished = false;
      var timeout = setTimeout(function () {
        finish(new Error('The access-check service did not respond.'));
      }, 15000);

      function finish(error, result) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        try { delete window[callback]; } catch (ignore) {}
        script.remove();
        if (error) {
          reject(error);
          return;
        }
        if (result && result.ok === true && result.approved === true) {
          resolve(true);
        } else {
          resolve(false);
        }
      }

      window[callback] = function (result) { finish(null, result); };
      script.onerror = function () {
        finish(new Error('Could not contact the access-control service.'));
      };
      script.src = apiUrl +
        '?action=checkAccess&user=' + encodeURIComponent(customerName) +
        '&callback=' + encodeURIComponent(callback) +
        '&_=' + Date.now();
      document.body.appendChild(script);
    });
  }

  async function boot() {
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(customerName)) {
      showGate('Access Denied', 'This customer link is invalid or not authorized.');
      return;
    }

    showGate('Checking access…', 'Verifying this SoloDS Box customer link.');

    try {
      var apiUrl = await loadCustomerConfig();
      approved = await checkServerAccess(apiUrl);

      if (!approved) {
        showGate(
          'Access Denied',
          'This SoloDS Box link is not authorized. If you purchased access, contact the SoloDS administrator.'
        );
        return;
      }

      // Load Google sign-in and all premium modules only after approval.
      await loadScript('https://accounts.google.com/gsi/client');

      var modules = [
        './solods-pro.js',
        './solods-sidebar.js',
        './solods-theater.js',
        './solods-themes.js',
        './solods-file-drop.js',
        './solods-live-studio.js',
        './solods-world-radio.js',
        './solods-premium-sidebar.js',
        './solods-utility-studio.js',
        './solods-learning-world.js',
        './solods-global-news.js',
        './solods-music-world.js',
        './solods-scan-pro.js',
        './solods-one-click-mail.js',
        './solods-qr-studio.js',
        './solods-digital-library.js',
        './solods-file-toolkit.js',
        './solods-developer-world.js',
        './solods-personal-workspace.js',
        './solods-world-explorer.js',
        './solods-sidebar-drive-guard.js'
      ];

      for (var i = 0; i < modules.length; i++) {
        await loadScript(modules[i]);
      }

      clearGate();
      if (typeof window.solodsStartDashboard === 'function') {
        window.solodsStartDashboard();
      } else {
        throw new Error('Dashboard startup function is unavailable.');
      }
    } catch (error) {
      console.error('SoloDS access gate:', error);
      showGate(
        'Unable to verify access',
        'SoloDS Box could not verify this customer link. Please check the customer configuration and test Apps Script deployment.'
      );
    }
  }

  boot();
})();
