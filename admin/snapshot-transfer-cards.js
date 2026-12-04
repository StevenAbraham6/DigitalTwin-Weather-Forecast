(() => {
  function create(root, titleText, progressLabel) {
    const shell = document.createElement('div'); shell.className = 'upload-card-shell';
    const inner = document.createElement('div'); inner.className = 'upload-card-inner';
    const card = document.createElement('section'); card.className = 'panel upload-card';
    const header = document.createElement('div'); header.className = 'upload-card-heading';
    const title = document.createElement('h2'); title.textContent = titleText;
    const date = document.createElement('span'); header.append(title, date);
    const bar = document.createElement('progress'); bar.className = 'upload-card-progress';
    bar.max = 100; bar.setAttribute('aria-label', progressLabel);
    const indeterminate = document.createElement('div'); indeterminate.className = 'upload-card-indeterminate';
    indeterminate.setAttribute('role', 'progressbar'); indeterminate.setAttribute('aria-label', progressLabel);
    const message = document.createElement('p'); message.className = 'upload-card-message'; message.setAttribute('role', 'status');
    const actions = document.createElement('div'); actions.className = 'upload-card-actions';
    card.append(header, message, bar, indeterminate, actions); inner.append(card); shell.append(inner);
    root.hidden = false;
    root.append(shell);
    requestAnimationFrame(() => shell.classList.add('expanded'));
    return { shell, date, bar, indeterminate, message, actions };
  }

  function collapse(root, { shell }) {
    shell.classList.remove('expanded');
    setTimeout(() => {
      shell.remove();
      if (!root.children.length) root.hidden = true;
    }, 330);
  }

  const downloadMessages = {
    queued: 'Queued for download…',
    'pressure-queued': 'Waiting for the CDS account to clear before requesting pressure levels…',
    'pressure-waiting': 'Waiting for the pressure-level file at CDS…',
    'pressure-downloading': 'Downloading the pressure-level file…',
    'single-queued': 'Waiting for the CDS account to clear before requesting single levels…',
    'single-waiting': 'Waiting for the single-level file at CDS…',
    'single-downloading': 'Downloading the single-level file…',
    checking: 'Verifying both files…',
    preparing: 'Preparing snapshot for the pipeline…',
    syncing: 'Syncing and verifying snapshot with online nodes…',
    complete: 'Snapshot complete.',
    stopping: 'Stopping and cleaning up…',
  };

  function downloadRenderer(root, stop) {
    const cards = new Map();
    return items => {
      for (const item of items) {
        const { key, initializationTime } = item;
        const card = cards.get(key) || create(root, 'Snapshot Download', 'Snapshot download progress');
        cards.set(key, card);
        card.date.textContent = `${initializationTime.slice(0, 10)} · 00:00 UTC`;
        const stage = item.stopping ? 'stopping' : item.stage;
        const error = stage === 'error';
        const complete = stage === 'complete';
        const message = error ? item.error || 'Snapshot download failed.' : downloadMessages[stage] || downloadMessages.queued;
        if (card.message.textContent !== message) card.message.textContent = message;
        card.message.classList.toggle('error', error);
        card.bar.hidden = !complete;
        card.indeterminate.hidden = complete || error;
        if (complete) {
          card.bar.value = 100;
          card.bar.setAttribute('data-complete', '');
        }
        if (card.stage !== stage) {
          card.stage = stage;
          card.actions.replaceChildren();
          card.actions.hidden = complete;
          if (!complete) {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'quiet-button';
            button.textContent = error ? 'Dismiss' : stage === 'stopping' ? 'Stopping…' : 'Stop';
            button.disabled = stage === 'stopping';
            button.addEventListener('click', () => stop(item));
            card.actions.append(button);
          }
        }
      }
      const visible = new Set(items.map(item => item.key));
      for (const [key, card] of cards) {
        if (visible.has(key)) continue;
        cards.delete(key);
        collapse(root, card);
      }
    };
  }

  window.snapshotTransferCards = { create, collapse, downloadRenderer };
})();
