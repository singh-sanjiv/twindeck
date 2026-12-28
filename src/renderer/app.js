const ICONS = {
  play: `<svg class="icon-sm" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.6v12.8c0 .9 1 1.4 1.7.9l10-6.4c.7-.4.7-1.4 0-1.8l-10-6.4c-.7-.5-1.7 0-1.7.9z"/></svg>`,
  pin: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
  trash: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  plus: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  folder: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`,
  appFallback: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 9h6v6H9z"/></svg>`,
  info: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
  external: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`,
  shield: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  bolt: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
};

const SPACE_COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4'];

const store = {
  view: 'launchpad',
  selectedSpaceId: 'all',
  search: '',
  state: { spaces: [], instances: [], sharedFolders: [], settings: { autoCheckUpdates: true } },
  icons: {},
  catalog: [],
  running: {},
  appInfo: { version: '1.0.0', isPackaged: false, repoUrl: 'https://github.com/singh-sanjiv/twindeck', electronVersion: '' },
  updater: { state: 'idle', message: 'Ready to check for updates.' }
};

// DOM Refs
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(title, msg, type = 'info') {
  const stack = $('toastStack');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <div>
      <div class="toast-title">${escapeHtml(title)}</div>
      ${msg ? `<div class="toast-msg">${escapeHtml(msg)}</div>` : ''}
    </div>
  `;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 160ms ease, transform 160ms ease';
    setTimeout(() => el.remove(), 180);
  }, 4200);
}

async function refreshAll() {
  const [statePayload, catalog, running, appInfo, updater] = await Promise.all([
    window.twindeck.getState(),
    window.twindeck.detectApps(),
    window.twindeck.getRunning(),
    window.twindeck.getAppInfo(),
    window.twindeck.getUpdaterStatus()
  ]);
  store.state = statePayload.state;
  store.icons = statePayload.icons || {};
  store.catalog = catalog || [];
  store.running = running || {};
  store.appInfo = appInfo || store.appInfo;
  store.updater = updater || store.updater;
  render();
}

async function refreshRunningOnly() {
  try {
    store.running = await window.twindeck.getRunning();
    if (store.view === 'launchpad') renderContent();
  } catch (_) {}
}

function getSpaceById(id) {
  return store.state.spaces.find((s) => s.id === id);
}

function renderSidebar() {
  $('navCountInstances').textContent = store.state.instances.length;
  $('navCountCatalog').textContent = store.catalog.length;
  $('navCountSpaces').textContent = store.state.spaces.length;
  $('navCountFolders').textContent = store.state.sharedFolders.length;
  const updBadge = $('navUpdateBadge');
  if (store.updater.state === 'available' || store.updater.state === 'downloaded') {
    updBadge.textContent = 'New';
    updBadge.style.color = '#6EE7B7';
    updBadge.style.background = 'rgba(16, 185, 129, 0.18)';
  } else {
    updBadge.textContent = `v${store.appInfo.version}`;
    updBadge.style.color = '';
    updBadge.style.background = '';
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === store.view);
  });

  const list = $('sidebarSpacesList');
  if (!store.state.spaces.length) {
    list.innerHTML = `<div style="padding:8px 10px;font-size:12px;color:var(--text-muted)">No spaces yet</div>`;
    return;
  }

  list.innerHTML = store.state.spaces
    .map((sp) => {
      const isSelected = store.view === 'launchpad' && store.selectedSpaceId === sp.id;
      const modeTag = sp.mode === 'os_user' ? 'OS' : 'Fast';
      return `
        <button class="space-nav-btn ${isSelected ? 'active' : ''}" data-space-id="${escapeHtml(sp.id)}">
          <span class="space-dot" style="background:${escapeHtml(sp.color || '#3B82F6')}"></span>
          <span class="space-nav-label">${escapeHtml(sp.name)}</span>
          <span class="space-mode-mini">${modeTag}</span>
        </button>
      `;
    })
    .join('');

  list.querySelectorAll('.space-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.view = 'launchpad';
      store.selectedSpaceId = store.selectedSpaceId === btn.dataset.spaceId ? 'all' : btn.dataset.spaceId;
      render();
    });
  });
}

function renderHeader() {
  const titleEl = $('viewTitle');
  const subEl = $('viewSubtitle');
  const actionsEl = $('viewActions');
  const filterBar = $('spaceFilterBar');

  if (store.view === 'launchpad') {
    titleEl.textContent = 'Launchpad';
    subEl.textContent = 'Run multiple accounts of any Windows app side-by-side with full isolation.';
    actionsEl.innerHTML = `
      <button id="btnActionNewSpace" class="btn btn-secondary">${ICONS.plus}<span>New Space</span></button>
      <button id="btnActionAddApp" class="btn btn-primary">${ICONS.plus}<span>Add App</span></button>
    `;
    $('btnActionNewSpace').onclick = () => openCreateSpaceDrawer();
    $('btnActionAddApp').onclick = () => openAddAppDrawer();

    filterBar.classList.remove('hidden');
    const pills = [
      `<button class="filter-pill ${store.selectedSpaceId === 'all' ? 'active' : ''}" data-filter="all">All Spaces (${store.state.instances.length})</button>`,
      ...store.state.spaces.map((sp) => {
        const count = store.state.instances.filter((i) => i.spaceId === sp.id).length;
        return `
          <button class="filter-pill ${store.selectedSpaceId === sp.id ? 'active' : ''}" data-filter="${escapeHtml(sp.id)}">
            <span class="space-dot" style="background:${escapeHtml(sp.color || '#3B82F6')}"></span>
            ${escapeHtml(sp.name)} (${count})
          </button>
        `;
      })
    ];
    filterBar.innerHTML = pills.join('');
    filterBar.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.onclick = () => {
        store.selectedSpaceId = pill.dataset.filter;
        render();
      };
    });
  } else if (store.view === 'catalog') {
    titleEl.textContent = 'Installed Apps';
    subEl.textContent = 'Auto-detected apps on this Windows PC — click any app to clone it into a Space.';
    actionsEl.innerHTML = `
      <button id="btnBrowseAnyExe" class="btn btn-primary">${ICONS.plus}<span>Browse Any .exe</span></button>
    `;
    $('btnBrowseAnyExe').onclick = async () => {
      const picked = await window.twindeck.browseExe();
      if (picked) openAddAppDrawer(picked);
    };
    filterBar.classList.add('hidden');
  } else if (store.view === 'spaces') {
    titleEl.textContent = 'Spaces';
    subEl.textContent = 'Isolated account environments — OS-Level Windows Users or zero-UAC Fast Profiles.';
    actionsEl.innerHTML = `
      <button id="btnCreateSpaceTop" class="btn btn-primary">${ICONS.plus}<span>New Space</span></button>
    `;
    $('btnCreateSpaceTop').onclick = () => openCreateSpaceDrawer();
    filterBar.classList.add('hidden');
  } else if (store.view === 'folders') {
    titleEl.textContent = 'Shared Folders';
    subEl.textContent = 'Code & project folders granted write access across all OS-Isolated Spaces.';
    actionsEl.innerHTML = `
      <button id="btnAddFolderTop" class="btn btn-primary">${ICONS.plus}<span>Share Folder</span></button>
    `;
    $('btnAddFolderTop').onclick = handleAddSharedFolder;
    filterBar.classList.add('hidden');
  } else if (store.view === 'settings') {
    titleEl.textContent = 'Updates & Settings';
    subEl.textContent = `TwinDeck v${store.appInfo.version} — Open-source multi-account engine powered by GitHub Releases auto-update.`;
    actionsEl.innerHTML = `
      <button id="btnOpenRepoTop" class="btn btn-secondary">${ICONS.external}<span>GitHub Repo</span></button>
      <button id="btnCheckUpdatesTop" class="btn btn-primary"><span>Check for Updates</span></button>
    `;
    $('btnOpenRepoTop').onclick = () => window.twindeck.openExternal(store.appInfo.repoUrl);
    $('btnCheckUpdatesTop').onclick = handleCheckUpdates;
    filterBar.classList.add('hidden');
  }
}

function renderContent() {
  const area = $('contentArea');
  const q = store.search.trim().toLowerCase();

  if (store.view === 'launchpad') {
    let items = store.state.instances.slice();
    if (store.selectedSpaceId !== 'all') {
      items = items.filter((i) => i.spaceId === store.selectedSpaceId);
    }
    if (q) {
      items = items.filter((i) => {
        const sp = getSpaceById(i.spaceId);
        return (
          i.name.toLowerCase().includes(q) ||
          (i.appName || '').toLowerCase().includes(q) ||
          (i.exePath || '').toLowerCase().includes(q) ||
          (sp?.name || '').toLowerCase().includes(q)
        );
      });
    }

    if (!items.length) {
      area.innerHTML = `
        <div class="empty-state">
          <h3>${q ? 'No matching app instances' : 'No multi-account apps added yet'}</h3>
          <p>${q ? 'Try a different search filter or switch to All Spaces.' : 'Add Antigravity, Chrome, Brave, VS Code, Discord, or any Windows .exe into an isolated Space to launch multiple accounts side-by-side.'}</p>
          <div class="empty-actions">
            <button id="btnEmptyAddApp" class="btn btn-primary">${ICONS.plus}<span>Add App to Space</span></button>
            <button id="btnEmptyBrowseCatalog" class="btn btn-secondary">Browse Installed Apps</button>
          </div>
        </div>
      `;
      $('btnEmptyAddApp').onclick = () => openAddAppDrawer();
      $('btnEmptyBrowseCatalog').onclick = () => { store.view = 'catalog'; render(); };
      return;
    }

    const rowsHtml = items
      .map((inst) => {
        const sp = getSpaceById(inst.spaceId);
        const iconUrl = store.icons[inst.id] || '';
        const procKey = (inst.processName || '').toLowerCase();
        const procCount = store.running[procKey] || 0;
        const modeBadge =
          inst.mode === 'os_user'
            ? `<span class="badge badge-os">${ICONS.shield}<span>OS Isolated · ${escapeHtml(sp?.userName || 'User')}</span></span>`
            : `<span class="badge badge-fast">${ICONS.bolt}<span>Fast Profile</span></span>`;
        const runBadge =
          procCount > 0
            ? `<span class="badge badge-running"><span class="badge-dot"></span>Active (${procCount})</span>`
            : '';

        return `
          <div class="list-row" data-inst-id="${escapeHtml(inst.id)}">
            <div class="app-icon-box">
              ${iconUrl ? `<img src="${iconUrl}" alt="" />` : ICONS.appFallback}
            </div>
            <div class="row-main">
              <div class="row-title-line">
                <span class="row-title">${escapeHtml(inst.name)}</span>
                ${modeBadge}
                ${runBadge}
              </div>
              <div class="row-meta">
                <span>${escapeHtml(sp?.name || 'Unknown Space')}</span>
                <span class="path-code" title="${escapeHtml(inst.exePath)}">${escapeHtml(inst.exePath)}</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="btn btn-primary btn-sm act-launch" data-id="${escapeHtml(inst.id)}">${ICONS.play}<span>Launch</span></button>
              <button class="btn btn-secondary btn-sm act-pin" data-id="${escapeHtml(inst.id)}" title="Create 1-click Desktop Shortcut">${ICONS.pin}<span>Pin</span></button>
              <button class="btn btn-danger-ghost btn-sm act-del" data-id="${escapeHtml(inst.id)}" title="Remove from TwinDeck">${ICONS.trash}</button>
            </div>
          </div>
        `;
      })
      .join('');

    area.innerHTML = `<div class="list-panel">${rowsHtml}</div>`;

    area.querySelectorAll('.act-launch').forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const inst = store.state.instances.find((i) => i.id === btn.dataset.id);
          await window.twindeck.launchInstance(btn.dataset.id);
          showToast(`Launched ${inst?.name || 'App'}`, inst?.mode === 'os_user' ? 'Running in isolated Windows user context on this desktop.' : 'Running with isolated profile directory.', 'success');
          setTimeout(refreshRunningOnly, 1800);
        } catch (err) {
          showToast('Launch failed', err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      };
    });

    area.querySelectorAll('.act-pin').forEach((btn) => {
      btn.onclick = async () => {
        try {
          const res = await window.twindeck.pinShortcut(btn.dataset.id);
          showToast('Desktop Shortcut Created', res.shortcutPath, 'success');
        } catch (err) {
          showToast('Shortcut error', err.message, 'error');
        }
      };
    });

    area.querySelectorAll('.act-del').forEach((btn) => {
      btn.onclick = async () => {
        const inst = store.state.instances.find((i) => i.id === btn.dataset.id);
        store.state = await window.twindeck.deleteInstance(btn.dataset.id);
        showToast('Removed from Launchpad', `${inst?.name || 'App'} removed (installed files untouched).`);
        render();
      };
    });
    return;
  }

  if (store.view === 'catalog') {
    let apps = store.catalog.slice();
    if (q) {
      apps = apps.filter((a) => a.name.toLowerCase().includes(q) || a.exePath.toLowerCase().includes(q) || a.category.toLowerCase().includes(q));
    }

    const tip = `
      <div class="info-strip">
        ${ICONS.info}
        <div><strong>Universal compatibility:</strong> Machine apps in <code>Program Files</code> work in OS-Isolated Spaces instantly. Chromium browsers &amp; IDEs also support zero-Admin <strong>Fast Profiles</strong>.</div>
      </div>
    `;

    const rows = apps
      .map((app, idx) => {
        const scopeBadge =
          app.installScope === 'machine'
            ? `<span class="badge badge-os">Program Files · Instant OS-Isolation</span>`
            : `<span class="badge badge-warn">Per-User App · Separate Install for OS-Space</span>`;
        const fastBadge = app.supportsFastProfile
          ? `<span class="badge badge-fast">Fast Profile Ready</span>`
          : '';

        return `
          <div class="list-row">
            <div class="app-icon-box">
              ${app.icon ? `<img src="${app.icon}" alt="" />` : ICONS.appFallback}
            </div>
            <div class="row-main">
              <div class="row-title-line">
                <span class="row-title">${escapeHtml(app.name)}</span>
                <span class="badge badge-neutral">${escapeHtml(app.category)}</span>
                ${fastBadge}
                ${scopeBadge}
              </div>
              <div class="row-meta">
                <span class="path-code">${escapeHtml(app.exePath)}</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="btn btn-secondary btn-sm act-clone-catalog" data-idx="${idx}">${ICONS.plus}<span>Add to Space</span></button>
            </div>
          </div>
        `;
      })
      .join('');

    area.innerHTML = `${tip}<div class="list-panel">${rows || '<div class="list-row"><span style="color:var(--text-muted)">No installed apps matched your search.</span></div>'}</div>`;

    area.querySelectorAll('.act-clone-catalog').forEach((btn) => {
      btn.onclick = () => openAddAppDrawer(apps[Number(btn.dataset.idx)]);
    });
    return;
  }

  if (store.view === 'spaces') {
    const tip = `
      <div class="info-strip">
        ${ICONS.info}
        <div><strong>OS-Isolated Space</strong> creates a native Windows Standard User (separate Credential Manager, cookies, &amp; AppData — works with Antigravity, Slack, Discord). <strong>Fast Profile</strong> uses <code>--user-data-dir</code> with zero Admin prompt (great for Chrome, Brave, VS Code).</div>
      </div>
    `;

    const rows = store.state.spaces
      .map((sp) => {
        const count = store.state.instances.filter((i) => i.spaceId === sp.id).length;
        const badge =
          sp.mode === 'os_user'
            ? `<span class="badge badge-os">OS-Isolated · ${escapeHtml(sp.userName)}</span>`
            : `<span class="badge badge-fast">Fast Profile · No Admin</span>`;
        const detail = sp.mode === 'os_user' ? `Windows User: .\\${sp.userName}` : `Profile Dir: ${sp.profileDir}`;

        return `
          <div class="list-row">
            <div class="app-icon-box" style="border-color:${escapeHtml(sp.color || '#3B82F6')}55">
              <span class="space-dot" style="width:12px;height:12px;background:${escapeHtml(sp.color || '#3B82F6')}"></span>
            </div>
            <div class="row-main">
              <div class="row-title-line">
                <span class="row-title">${escapeHtml(sp.name)}</span>
                ${badge}
                <span class="badge badge-neutral">${count} ${count === 1 ? 'app' : 'apps'}</span>
              </div>
              <div class="row-meta">
                <span class="path-code">${escapeHtml(detail)}</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="btn btn-secondary btn-sm act-space-add" data-id="${escapeHtml(sp.id)}">${ICONS.plus}<span>Add App</span></button>
              <button class="btn btn-danger-ghost btn-sm act-space-del" data-id="${escapeHtml(sp.id)}" title="Delete Space">${ICONS.trash}</button>
            </div>
          </div>
        `;
      })
      .join('');

    area.innerHTML = `${tip}<div class="list-panel">${rows}</div>`;

    area.querySelectorAll('.act-space-add').forEach((btn) => {
      btn.onclick = () => openAddAppDrawer(null, btn.dataset.id);
    });
    area.querySelectorAll('.act-space-del').forEach((btn) => {
      btn.onclick = () => openDeleteSpaceDrawer(btn.dataset.id);
    });
    return;
  }

  if (store.view === 'folders') {
    const tip = `
      <div class="info-strip">
        ${ICONS.info}
        <div>OS-Isolated Spaces cannot edit files inside your private Desktop folder by default. Add any project folder here to grant read/write access across all Spaces safely.</div>
      </div>
    `;

    const rows = store.state.sharedFolders
      .map((f) => `
        <div class="list-row">
          <div class="app-icon-box">${ICONS.folder}</div>
          <div class="row-main">
            <div class="row-title-line">
              <span class="row-title">${escapeHtml(f.label)}</span>
              <span class="badge badge-os">Shared Read/Write</span>
            </div>
            <div class="row-meta"><span class="path-code">${escapeHtml(f.path)}</span></div>
          </div>
          <div class="row-actions">
            <button class="btn btn-secondary btn-sm act-open-folder" data-path="${escapeHtml(f.path)}">${ICONS.external}<span>Open</span></button>
            <button class="btn btn-danger-ghost btn-sm act-rm-folder" data-id="${escapeHtml(f.id)}">${ICONS.trash}</button>
          </div>
        </div>
      `)
      .join('');

    area.innerHTML = `${tip}<div class="list-panel">${rows || '<div class="list-row"><span style="color:var(--text-muted)">No shared folders configured yet. Click "Share Folder" above.</span></div>'}</div>`;

    area.querySelectorAll('.act-open-folder').forEach((btn) => {
      btn.onclick = () => window.twindeck.openPath(btn.dataset.path);
    });
    area.querySelectorAll('.act-rm-folder').forEach((btn) => {
      btn.onclick = async () => {
        store.state = await window.twindeck.removeSharedFolder(btn.dataset.id);
        render();
      };
    });
    return;
  }

  if (store.view === 'settings') {
    const autoCheck = store.state.settings?.autoCheckUpdates !== false;
    const u = store.updater;
    const statusBadgeClass =
      u.state === 'available' || u.state === 'downloaded' || u.state === 'up-to-date'
        ? 'badge-os'
        : u.state === 'error'
          ? 'badge-warn'
          : 'badge-neutral';

    let updateActionBtn = `<button id="btnSettingsCheck" class="btn btn-secondary btn-sm">Check Now</button>`;
    if (u.state === 'available') {
      updateActionBtn = `<button id="btnSettingsDownload" class="btn btn-primary btn-sm">Download v${escapeHtml(u.availableVersion)}</button>`;
    } else if (u.state === 'downloaded') {
      updateActionBtn = `<button id="btnSettingsInstall" class="btn btn-primary btn-sm">Restart &amp; Install</button>`;
    } else if (u.state === 'checking' || u.state === 'downloading') {
      updateActionBtn = `<button class="btn btn-secondary btn-sm" disabled>${u.state === 'downloading' ? `${u.percent || 0}%` : 'Checking...'}</button>`;
    }

    area.innerHTML = `
      <div class="settings-stack">
        <div>
          <div class="settings-section-title">Software Updates (GitHub Releases)</div>
          <div class="list-panel">
            <div class="list-row">
              <div class="row-main">
                <div class="row-title-line">
                  <span class="row-title">TwinDeck v${escapeHtml(store.appInfo.version)}</span>
                  <span class="badge ${statusBadgeClass}">${escapeHtml(u.state)}</span>
                </div>
                <div class="row-meta"><span>${escapeHtml(u.message)}</span></div>
              </div>
              <div class="row-actions">${updateActionBtn}</div>
            </div>
            <div class="list-row">
              <div class="row-main">
                <div class="row-title">Automatic Update Checks</div>
                <div class="row-meta"><span>Check GitHub Releases automatically when TwinDeck launches.</span></div>
              </div>
              <div class="row-actions">
                <button id="toggleAutoUpdate" class="toggle-switch ${autoCheck ? 'on' : ''}" role="switch" aria-checked="${autoCheck}" aria-label="Automatic Update Checks"></button>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div class="settings-section-title">Security &amp; Open-Source Architecture</div>
          <div class="list-panel">
            <div class="list-row">
              <div class="row-main">
                <div class="row-title">Zero Telemetry · Local Windows DPAPI Encryption</div>
                <div class="row-meta"><span>All Space credentials stay encrypted on your machine via Windows DPAPI and never leave your PC.</span></div>
              </div>
              <span class="badge badge-os">MIT License</span>
            </div>
            <div class="list-row">
              <div class="row-main">
                <div class="row-title">Runtime Environment</div>
                <div class="row-meta"><span class="path-code">Electron ${escapeHtml(store.appInfo.electronVersion)} · ${store.appInfo.isPackaged ? 'Packaged Build' : 'Development Build'} · ${escapeHtml(store.appInfo.repoUrl)}</span></div>
              </div>
              <div class="row-actions">
                <button id="btnSettingsOpenGitHub" class="btn btn-secondary btn-sm">${ICONS.external}<span>Open GitHub</span></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if ($('btnSettingsCheck')) $('btnSettingsCheck').onclick = handleCheckUpdates;
    if ($('btnSettingsDownload')) $('btnSettingsDownload').onclick = () => window.twindeck.downloadUpdate();
    if ($('btnSettingsInstall')) $('btnSettingsInstall').onclick = () => window.twindeck.installUpdate();
    $('btnSettingsOpenGitHub').onclick = () => window.twindeck.openExternal(store.appInfo.repoUrl);
    $('toggleAutoUpdate').onclick = async () => {
      store.state = await window.twindeck.updateSettings({ autoCheckUpdates: !autoCheck });
      render();
    };
  }
}

function renderUpdateBanner() {
  const banner = $('updateBanner');
  const u = store.updater;
  if (!u || !['available', 'downloading', 'downloaded'].includes(u.state)) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }

  banner.classList.remove('hidden');
  banner.classList.toggle('ready', u.state === 'downloaded');

  if (u.state === 'available') {
    banner.innerHTML = `
      <span><strong>Update available:</strong> TwinDeck v${escapeHtml(u.availableVersion)} is ready on GitHub Releases.</span>
      <button id="btnBannerDownload" class="btn btn-primary btn-sm">Download Update</button>
    `;
    $('btnBannerDownload').onclick = () => window.twindeck.downloadUpdate();
  } else if (u.state === 'downloading') {
    banner.innerHTML = `
      <span>Downloading TwinDeck update (${u.percent || 0}%)...</span>
      <div class="update-progress-track"><div class="update-progress-fill" style="width:${u.percent || 0}%"></div></div>
    `;
  } else if (u.state === 'downloaded') {
    banner.innerHTML = `
      <span><strong>TwinDeck v${escapeHtml(u.availableVersion)} ready!</strong> Restart to apply the update.</span>
      <button id="btnBannerInstall" class="btn btn-primary btn-sm">Restart &amp; Install</button>
    `;
    $('btnBannerInstall').onclick = () => window.twindeck.installUpdate();
  }
}

async function handleCheckUpdates() {
  try {
    const status = await window.twindeck.checkForUpdates();
    store.updater = status;
    render();
    showToast('Update Check', status.message, status.state === 'error' ? 'error' : 'info');
  } catch (err) {
    showToast('Update Check Failed', err.message, 'error');
  }
}

function render() {
  renderUpdateBanner();
  renderSidebar();
  renderHeader();
  renderContent();
}

// Drawer helpers
function openDrawer({ title, subtitle, bodyHtml, footerHtml }) {
  $('drawerTitle').textContent = title;
  $('drawerSubtitle').textContent = subtitle || '';
  $('drawerBody').innerHTML = bodyHtml;
  $('drawerFooter').innerHTML = footerHtml;
  $('drawerBackdrop').classList.remove('hidden');
  $('drawerPanel').classList.remove('hidden');
}

function closeDrawer() {
  $('drawerBackdrop').classList.add('hidden');
  $('drawerPanel').classList.add('hidden');
}

function openCreateSpaceDrawer() {
  let mode = 'os_user';
  let color = SPACE_COLORS[store.state.spaces.length % SPACE_COLORS.length];

  const renderDrawerContent = () => {
    openDrawer({
      title: 'Create New Space',
      subtitle: 'Choose full OS isolation or an instant browser/IDE profile.',
      bodyHtml: `
        <div class="field">
          <label>Isolation Engine</label>
          <div class="mode-grid">
            <button type="button" class="mode-option ${mode === 'os_user' ? 'selected' : ''}" data-mode="os_user">
              <div class="mode-option-title">OS-Isolated Space</div>
              <div class="mode-option-desc">Separate Windows Standard User &amp; Credential Manager. Works with ANY app (Antigravity, Discord, Slack).</div>
            </button>
            <button type="button" class="mode-option ${mode === 'fast_profile' ? 'selected' : ''}" data-mode="fast_profile">
              <div class="mode-option-title">Fast Profile</div>
              <div class="mode-option-desc">Instant isolated <code>--user-data-dir</code>. Zero Admin UAC. Ideal for Chrome, Brave, Edge, VS Code, Cursor.</div>
            </button>
          </div>
        </div>

        <div class="field">
          <label for="spName">Space Name</label>
          <input id="spName" type="text" placeholder="${mode === 'os_user' ? 'e.g. Friend Account, Work Account 3' : 'e.g. Client Browser Profile'}" />
        </div>

        ${
          mode === 'os_user'
            ? `
          <div class="field">
            <label for="spUser">Windows Local Username (Standard User)</label>
            <input id="spUser" type="text" placeholder="e.g. TwinSpace3" />
            <div class="field-hint">Created as a non-admin Standard User. Windows UAC will ask permission once.</div>
          </div>
          <div class="field">
            <label for="spPass">Local Account Password</label>
            <input id="spPass" type="password" value="Twin@2026" />
            <div class="field-hint">Encrypted locally via Windows DPAPI for 1-click launching.</div>
          </div>
        `
            : ''
        }

        <div class="field">
          <label>Accent Dot</label>
          <div class="color-row">
            ${SPACE_COLORS.map((c) => `<button type="button" class="color-swatch ${c === color ? 'selected' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}
          </div>
        </div>
      `,
      footerHtml: `
        <button id="btnCancelDrawer" class="btn btn-ghost">Cancel</button>
        <button id="btnSubmitSpace" class="btn btn-primary">${mode === 'os_user' ? 'Create OS Space (UAC)' : 'Create Fast Space'}</button>
      `
    });

    $('btnCancelDrawer').onclick = closeDrawer;
    document.querySelectorAll('.mode-option').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.mode;
        renderDrawerContent();
      };
    });
    document.querySelectorAll('.color-swatch').forEach((sw) => {
      sw.onclick = () => {
        color = sw.dataset.color;
        document.querySelectorAll('.color-swatch').forEach((el) => el.classList.toggle('selected', el === sw));
      };
    });

    $('btnSubmitSpace').onclick = async () => {
      const btn = $('btnSubmitSpace');
      const name = $('spName').value.trim();
      if (!name) return showToast('Name required', 'Enter a name for this Space.', 'error');
      btn.disabled = true;
      btn.textContent = mode === 'os_user' ? 'Creating (Check UAC)...' : 'Creating...';
      try {
        const res = await window.twindeck.createSpace({
          name,
          mode,
          userName: $('spUser')?.value.trim() || '',
          password: $('spPass')?.value || '',
          color
        });
        store.state = res.state;
        closeDrawer();
        showToast('Space Created', `"${res.space.name}" is ready to run apps.`, 'success');
        render();
      } catch (err) {
        showToast('Could not create Space', err.message, 'error');
        btn.disabled = false;
        btn.textContent = mode === 'os_user' ? 'Create OS Space (UAC)' : 'Create Fast Space';
      }
    };
  };

  renderDrawerContent();
}

function openAddAppDrawer(prefillApp = null, prefillSpaceId = null) {
  if (!store.state.spaces.length) {
    showToast('Create a Space first', 'Add an OS-Isolated or Fast Profile Space before assigning apps.');
    return openCreateSpaceDrawer();
  }

  let selectedApp = prefillApp
    ? { ...prefillApp }
    : store.catalog[0]
      ? { ...store.catalog[0] }
      : { name: '', exePath: '', installerPath: '', installScope: 'machine', supportsFastProfile: false, extraArgs: '', relExe: '' };

  let spaceId = prefillSpaceId || store.state.spaces[0].id;

  const renderDrawerContent = () => {
    const space = getSpaceById(spaceId) || store.state.spaces[0];
    const needsInstaller = space.mode === 'os_user' && selectedApp.installScope === 'user';
    const warnFastCompat = space.mode === 'fast_profile' && selectedApp.exePath && !selectedApp.supportsFastProfile;

    openDrawer({
      title: 'Add App to Space',
      subtitle: 'Assign any installed app or custom .exe to an isolated Space.',
      bodyHtml: `
        <div class="field">
          <label>Target Space</label>
          <select id="addSpaceSelect">
            ${store.state.spaces
              .map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === spaceId ? 'selected' : ''}>${escapeHtml(s.name)} (${s.mode === 'os_user' ? 'OS Isolated' : 'Fast Profile'})</option>`)
              .join('')}
          </select>
        </div>

        <div class="field">
          <label>Quick Pick Installed App</label>
          <div class="quick-apps-list">
            ${store.catalog
              .map(
                (a, i) => `
              <button type="button" class="quick-app-item ${selectedApp.exePath === a.exePath ? 'selected' : ''}" data-cidx="${i}">
                ${a.icon ? `<img src="${a.icon}" alt="" />` : ICONS.appFallback}
                <span class="quick-app-name">${escapeHtml(a.name)}</span>
                <span class="badge ${a.supportsFastProfile ? 'badge-fast' : 'badge-neutral'}">${a.supportsFastProfile ? 'Fast OK' : a.installScope === 'machine' ? 'Machine' : 'Per-User'}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="field">
          <label for="addExePath">Application Executable (.exe)</label>
          <div class="input-row">
            <input id="addExePath" type="text" value="${escapeHtml(selectedApp.exePath || '')}" placeholder="C:\\Path\\To\\App.exe" />
            <button id="btnBrowseAppExe" type="button" class="btn btn-secondary">Browse</button>
          </div>
        </div>

        <div class="field">
          <label for="addDisplayName">Display Label</label>
          <input id="addDisplayName" type="text" value="${escapeHtml(selectedApp.name ? `${selectedApp.name} — ${space.name}` : '')}" placeholder="e.g. Chrome — Work" />
        </div>

        ${
          warnFastCompat
            ? `<div class="info-strip" style="margin:0;border-color:rgba(245,158,11,0.35)">${ICONS.info}<div>This app may ignore <code>--user-data-dir</code>. For guaranteed account separation, switch Target Space to an <strong>OS-Isolated Space</strong>.</div></div>`
            : ''
        }

        ${
          needsInstaller
            ? `
          <div class="field">
            <label for="addInstallerPath">Per-User App Installer (.exe) — Optional 1-Click Install into ${escapeHtml(space.userName)}</label>
            <div class="input-row">
              <input id="addInstallerPath" type="text" value="${escapeHtml(selectedApp.installerPath || '')}" placeholder="Select installer.exe if not yet installed in ${escapeHtml(space.userName)}" />
              <button id="btnBrowseInstaller" type="button" class="btn btn-secondary">Browse</button>
            </div>
            <div class="field-hint">Apps under AppData need their own copy inside <code>C:\\Users\\${escapeHtml(space.userName)}</code>. Provide the installer to install it automatically, or leave blank if already installed.</div>
          </div>
        `
            : ''
        }
      `,
      footerHtml: `
        <button id="btnCancelAdd" class="btn btn-ghost">Cancel</button>
        <button id="btnConfirmAdd" class="btn btn-primary">${needsInstaller && selectedApp.installerPath ? 'Install & Add App' : 'Add to Launchpad'}</button>
      `
    });

    $('btnCancelAdd').onclick = closeDrawer;
    $('addSpaceSelect').onchange = (e) => {
      spaceId = e.target.value;
      renderDrawerContent();
    };

    document.querySelectorAll('.quick-app-item').forEach((btn) => {
      btn.onclick = () => {
        selectedApp = { ...store.catalog[Number(btn.dataset.cidx)] };
        renderDrawerContent();
      };
    });

    $('btnBrowseAppExe').onclick = async () => {
      const picked = await window.twindeck.browseExe('Select Application .exe');
      if (picked) {
        selectedApp = { ...picked, installerPath: '', extraArgs: '' };
        renderDrawerContent();
      }
    };

    if ($('btnBrowseInstaller')) {
      $('btnBrowseInstaller').onclick = async () => {
        const picked = await window.twindeck.browseExe('Select Official App Installer .exe');
        if (picked) {
          selectedApp.installerPath = picked.exePath;
          $('addInstallerPath').value = picked.exePath;
        }
      };
    }

    $('btnConfirmAdd').onclick = async () => {
      const btn = $('btnConfirmAdd');
      const exePath = $('addExePath').value.trim();
      const displayName = $('addDisplayName').value.trim();
      const installerPath = $('addInstallerPath')?.value.trim() || '';
      if (!exePath) return showToast('Executable required', 'Select or browse an .exe file.', 'error');

      btn.disabled = true;
      btn.textContent = installerPath ? 'Installing (Check UAC)...' : 'Adding...';
      try {
        await window.twindeck.addInstance({
          spaceId,
          displayName,
          appName: selectedApp.name,
          exePath,
          installerPath,
          extraArgs: selectedApp.extraArgs || '',
          relExe: selectedApp.relExe || ''
        });
        await refreshAll();
        closeDrawer();
        store.view = 'launchpad';
        store.selectedSpaceId = spaceId;
        render();
        showToast('App Ready', `"${displayName || selectedApp.name}" added to Launchpad.`, 'success');
      } catch (err) {
        showToast('Failed to add app', err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Add to Launchpad';
      }
    };
  };

  renderDrawerContent();
}

function openDeleteSpaceDrawer(spaceId) {
  const sp = getSpaceById(spaceId);
  if (!sp) return;

  openDrawer({
    title: `Remove "${sp.name}"`,
    subtitle: 'All app entries linked to this Space will be removed from TwinDeck.',
    bodyHtml: `
      <div class="info-strip" style="margin:0">
        ${ICONS.info}
        <div>Mode: <strong>${sp.mode === 'os_user' ? `OS-Isolated Windows User (${escapeHtml(sp.userName)})` : 'Fast Profile Directory'}</strong></div>
      </div>
      ${
        sp.mode === 'os_user'
          ? `
        <label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;font-size:12.5px;color:var(--text-primary)">
          <input id="chkDelWinUser" type="checkbox" style="margin-top:3px" />
          <span>Also delete Windows local user <code>${escapeHtml(sp.userName)}</code> and all its isolated app data (requires UAC). Leave unchecked to only unlink from TwinDeck.</span>
        </label>
      `
          : `<p class="field-hint">Deleting this Fast Profile Space will remove its isolated profile folder at <code>${escapeHtml(sp.profileDir)}</code>.</p>`
      }
    `,
    footerHtml: `
      <button id="btnCancelDelSp" class="btn btn-ghost">Cancel</button>
      <button id="btnConfirmDelSp" class="btn btn-primary" style="background:var(--danger)">Delete Space</button>
    `
  });

  $('btnCancelDelSp').onclick = closeDrawer;
  $('btnConfirmDelSp').onclick = async () => {
    const btn = $('btnConfirmDelSp');
    btn.disabled = true;
    btn.textContent = 'Removing...';
    try {
      const removeWinUser = Boolean($('chkDelWinUser')?.checked);
      store.state = await window.twindeck.deleteSpace({ spaceId, removeWindowsAccount: removeWinUser });
      if (store.selectedSpaceId === spaceId) store.selectedSpaceId = 'all';
      closeDrawer();
      showToast('Space Removed', `"${sp.name}" was deleted.`, 'success');
      render();
    } catch (err) {
      showToast('Delete failed', err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Delete Space';
    }
  };
}

async function handleAddSharedFolder() {
  const folder = await window.twindeck.browseFolder('Choose Folder to Share Across Spaces');
  if (!folder) return;
  try {
    store.state = await window.twindeck.addSharedFolder(folder);
    showToast('Folder Shared', `Granted cross-space access to ${folder}`, 'success');
    render();
  } catch (err) {
    showToast('Could not share folder', err.message, 'error');
  }
}

// Event Wiring
$('btnMin').onclick = () => window.twindeck.minimize();
$('btnMax').onclick = () => window.twindeck.maximize();
$('btnClose').onclick = () => window.twindeck.close();
$('btnCloseDrawer').onclick = closeDrawer;
$('drawerBackdrop').onclick = closeDrawer;
$('btnSidebarNewSpace').onclick = () => openCreateSpaceDrawer();

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    store.view = btn.dataset.view;
    render();
  });
});

$('globalSearch').addEventListener('input', (e) => {
  store.search = e.target.value;
  renderContent();
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('globalSearch').focus();
    $('globalSearch').select();
  } else if (e.key === 'Escape') {
    closeDrawer();
  }
});

// Boot
window.twindeck.onUpdaterStatus((status) => {
  store.updater = status;
  renderUpdateBanner();
  renderSidebar();
  if (store.view === 'settings') renderContent();
});

refreshAll();
setInterval(refreshRunningOnly, 6000);
