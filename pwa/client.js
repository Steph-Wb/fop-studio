(() => {
  const en = document.documentElement.lang === 'en';
  const text = (de, english) => (en ? english : de);
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 20px;background:#e3efeb';
  const info = document.createElement('span');
  info.setAttribute('role', 'status');
  const install = document.createElement('button');
  install.textContent = text('App installieren', 'Install app');
  const update = document.createElement('button');
  update.textContent = text('Neue Version laden', 'Load new version');
  update.hidden = true;
  update.style.display = 'none';
  bar.append(info, install, update);
  document.querySelector('header').after(bar);
  let prompt;
  let registration;
  let reloadRequested = false;
  info.textContent = text('Offline-Nutzung wird vorbereitet …', 'Preparing offline use …');
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
  });
  window.addEventListener('appinstalled', () => {
    install.hidden = true;
  });
  if (matchMedia('(display-mode: standalone)').matches) install.hidden = true;
  install.onclick = async () => {
    if (prompt) {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result.outcome === 'accepted') install.hidden = true;
      prompt = null;
    } else
      info.textContent = text(
        'Edge/Chrome: Im Browsermenü „Apps“ / „Seite als App installieren“ wählen. Firmenrichtlinien können dies sperren.',
        'Edge/Chrome: Use Apps / Install page as app in the browser menu. Company policies may restrict installation.',
      );
  };
  update.onclick = () => {
    const check = new Event('fop-before-update', { cancelable: true });
    if (!window.dispatchEvent(check)) {
      info.textContent = text(
        'Bitte zuerst alle geänderten Projekte speichern, dann erneut aktualisieren.',
        'Save all changed projects before updating.',
      );
      return;
    }
    if (!registration?.waiting) return;
    reloadRequested = true;
    registration.waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadRequested) location.reload();
  });
  const ready = () => {
    info.textContent = text('Offline bereit · Dateien bleiben lokal', 'Ready offline · Files stay local');
  };
  const waiting = () => {
    if (registration.waiting) {
      update.hidden = false;
      update.style.display = '';
      info.textContent = text(
        'Neue Version verfügbar. Deine Sitzung bleibt geöffnet.',
        'New version available. Your session stays open.',
      );
    }
  };
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      registration = reg;
      navigator.serviceWorker.ready.then(() => {
        ready();
        waiting();
      });
      waiting();
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') waiting();
        });
      });
      window.addEventListener('focus', () => {
        reg.update().catch(() => {});
      });
    })
    .catch(() => {
      info.textContent = text(
        'Offline-Vorbereitung nicht möglich. Einzelne HTML-Datei als Alternative herunterladen.',
        'Offline setup failed. Download the standalone HTML as an alternative.',
      );
    });
})();
