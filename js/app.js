/**
 * App - tabs, sidebar, refresh
 */
(function () {
  const loader = window.dataLoader;
  const tabs = document.querySelectorAll('.tab');
  const views = {
    overview: document.getElementById('view-overview'),
    system: document.getElementById('view-system'),
    architecture: document.getElementById('view-architecture'),
    research: document.getElementById('view-research'),
    knowledge: document.getElementById('view-knowledge'),
    console: document.getElementById('view-console'),
    chat: document.getElementById('view-chat'),
  };
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebarContent = document.getElementById('sidebar-content');
  const refreshSelect = document.getElementById('refresh-select');
  const lastUpdate = document.getElementById('last-update');
  const manualRefresh = document.getElementById('manual-refresh');

  let currentTab = 'overview';

  function switchTab(name) {
    currentTab = name;
    tabs.forEach(t => {
      const active = t.dataset.tab === name;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    Object.keys(views).forEach(k => views[k].classList.toggle('active', k === name));
    renderSidebar(loader.getData());
    window.dispatchEvent(new CustomEvent('tab-changed', { detail: name }));
  }

  tabs.forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    sidebarToggle.textContent = sidebar.classList.contains('collapsed') ? '▶' : '◀';
    setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
  });

  async function init() {
    try {
      await loader.load();
      onData(loader.data, false);
      renderSidebar(loader.data);
    } catch (e) {
      document.getElementById('view-overview').innerHTML = '<div style="padding:40px;text-align:center;color:var(--danger)">No se pudieron cargar los datos del dashboard.<br>Intenta recargar la página en unos minutos.</div>';
    }
  }

  function onData(data, changed) {
    lastUpdate.textContent = new Date(data.meta.generated_at).toLocaleTimeString();
    window.dispatchEvent(new CustomEvent('data-loaded', { detail: { data, changed } }));
  }

  loader.onChange((data, changed) => {
    onData(data, changed);
    renderSidebar(data);
  });

  manualRefresh.addEventListener('click', async () => {
    manualRefresh.style.transform = 'rotate(360deg)';
    loader.refresh();
    setTimeout(() => manualRefresh.style.transform = '', 400);
  });

  refreshSelect.addEventListener('change', () => {
    loader.setAutoRefresh(parseInt(refreshSelect.value));
  });

  function renderSidebar(data) {
    if (!data) return;
    if (currentTab === 'architecture') return renderArchitectureSidebar(data);

    const ec = data.research.entity_counts;
    let html = '<div style="margin-bottom:12px"><h3 style="font-size:11px;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px">Entidades</h3>';
    data.research.entity_types.forEach(type => {
      const cnt = ec[type] || 0;
      const color = data.research.entity_colors[type] || '#888';
      html += `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;font-size:12px">
        <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></span>
        <span style="text-transform:capitalize">${type.replace('_',' ')}</span>
        <span style="margin-left:auto;color:var(--text-muted);font-size:11px">${cnt}</span>
      </div>`;
    });
    html += '</div>';
    html += `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Papers</div>
      <div style="font-size:20px;font-weight:700">${data.research.papers.length}</div>
    </div>`;
    sidebarContent.innerHTML = html;
  }

  function renderArchitectureSidebar(data) {
    const arch = data.architecture || {};
    const metrics = arch.metrics || {};
    const recs = arch.recommendations || [];
    let html = '<div style="margin-bottom:12px"><h3 style="font-size:11px;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px">Arquitectura</h3>';
    html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
      <div class="panel" style="padding:10px"><div style="font-size:10px;color:var(--text-muted)">Archivos</div><div style="font-size:20px;font-weight:700">${metrics.total_files || 0}</div></div>
      <div class="panel" style="padding:10px"><div style="font-size:10px;color:var(--text-muted)">RepoMap</div><div style="font-size:20px;font-weight:700">${metrics.repomap_files || 0}</div></div>
    </div>`;
    (metrics.by_subsystem || []).slice(0, 8).forEach(item => {
      html += `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;font-size:12px">
        <span style="text-transform:capitalize">${item.name.replace('_',' ')}</span>
        <span style="margin-left:auto;color:var(--text-muted);font-size:11px">${item.count}</span>
      </div>`;
    });
    html += '</div>';
    html += '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)"><h3 style="font-size:11px;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px">Mejoras</h3>';
    recs.slice(0, 5).forEach(r => {
      const color = r.severity === 'high' ? 'var(--danger)' : r.severity === 'medium' ? 'var(--warning)' : 'var(--text)';
      html += `<div style="margin-bottom:10px;font-size:12px">
        <div style="font-weight:600;color:${color}">${r.title}</div>
        <div style="font-size:11px;color:var(--text-muted);line-height:1.4">${r.detail}</div>
      </div>`;
    });
    if (!recs.length) html += '<div style="font-size:12px;color:var(--text-muted)">Sin recomendaciones.</div>';
    html += '</div>';
    sidebarContent.innerHTML = html;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
