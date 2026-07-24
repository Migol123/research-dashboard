/**
 * Knowledge Table — tablas de papers, metodologías, gaps, etc.
 */
(function () {
  const subtabsEl = document.getElementById('knowledge-subtabs');
  const tableContainer = document.getElementById('table-container');
  let currentTable = 'papers';

  function build(data) {
    const k = data.knowledge;
    // subtabs
    subtabsEl.innerHTML = '';
    const tables = [
      { id: 'papers', label: `Papers (${data.research.papers.length})` },
      { id: 'folders', label: `Folders (${Object.keys(k.folders).length})` },
    ];
    tables.forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'tab' + (t.id === currentTable ? ' active' : '');
      btn.textContent = t.label;
      btn.onclick = () => { currentTable = t.id; renderTable(data); };
      subtabsEl.appendChild(btn);
    });
    renderTable(data);
  }

  function renderTable(data) {
    const k = data.knowledge;
    if (currentTable === 'papers') {
      const papers = [...data.research.papers].sort((a, b) => (b.final_score || 0) - (a.final_score || 0));
      let html = '<div class="panel"><div class="panel-header">Papers</div><div class="table-wrapper"><table><thead><tr><th>Score</th><th>Title</th><th>Year</th><th>Authors</th><th>PDF</th></tr></thead><tbody>';
      papers.forEach(p => {
        const score = typeof p.final_score === 'number' ? p.final_score.toFixed(2) : '—';
        const isDoi = /^10\.\d{4,9}\//.test(p.doi || '');
        const pdfHref = p.pdf_local || p.pdf_url || p.url || (isDoi ? `https://doi.org/${p.doi}` : '');
        const pdfBtn = pdfHref ? `<a class="btn small" href="${pdfHref}" target="_blank" rel="noopener">Abrir PDF</a>` : '<span style="color:var(--text-faint)">—</span>';
        html += `<tr><td>${score}</td><td class="truncate">${p.title}</td><td>${p.year}</td><td class="truncate">${(p.authors || '').slice(0,40)}</td><td>${pdfBtn}</td></tr>`;
      });
      html += '</tbody></table></div></div>';
      tableContainer.innerHTML = html || '<div style="padding:20px;color:var(--text-muted)">No papers yet</div>';
    } else {
      let html = '<div class="panel"><div class="panel-header">Knowledge Folders</div><div class="table-wrapper"><table><thead><tr><th>Folder</th><th>Files</th><th>Samples</th></tr></thead><tbody>';
      Object.entries(k.folders).forEach(([name, info]) => {
        html += `<tr><td><strong>${name}/</strong></td><td>${info.count}</td><td class="truncate">${info.files.slice(0,5).join(', ')}</td></tr>`;
      });
      html += '</tbody></table></div></div>';
      tableContainer.innerHTML = html;
    }
  }

  window.addEventListener('data-loaded', e => {
    if (document.getElementById('view-knowledge').classList.contains('active')) build(e.detail.data);
  });
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'knowledge' && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
})();