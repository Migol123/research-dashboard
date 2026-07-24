/**
 * Overview (Resumen) — landing con KPIs, distribución de entidades y timeline.
 * Todo derivado de dashboard-data.json; sin dependencias.
 */
(function () {
  const el = document.getElementById('overview');

  function num(n) { return (n || 0).toLocaleString('es'); }

  function render(data) {
    if (!el || !data) return;
    const r = data.research || {};
    const k = data.knowledge || {};
    const counts = r.entity_counts || {};
    const colors = r.entity_colors || {};

    // KPIs seleccionados: acento teal = corpus/metodo, ambar = restricciones/gaps abiertos.
    const kpis = [
      { label: 'Papers en el corpus', value: (r.papers || []).length, accent: 'var(--efficiency)', sub: 'analizados y trazados' },
      { label: 'Conceptos mapeados', value: counts.concept, accent: colors.concept || 'var(--purple)', sub: 'en el grafo de conocimiento' },
      { label: 'Metodologías', value: (k.methodologies || []).length, accent: 'var(--efficiency)', sub: 'fichas técnicas' },
      { label: 'Variables de modelo', value: counts.variable, accent: colors.variable || 'var(--green)', sub: 'de optimización' },
      { label: 'Restricciones', value: counts.constraint, accent: 'var(--equity)', sub: 'capacidad y factibilidad' },
      { label: 'Research gaps', value: counts.research_gap, accent: 'var(--equity)', sub: 'oportunidades abiertas' },
    ];

    const kpiHtml = kpis.map(kpi => `
      <div class="kpi" style="--kpi-accent:${kpi.accent}">
        <div class="kpi-label">${kpi.label}</div>
        <div class="kpi-value">${num(kpi.value)}</div>
        <div class="kpi-sub"><span class="kpi-dot"></span>${kpi.sub}</div>
      </div>`).join('');

    // Distribución de entidades (barras, orden desc). "paper" ya es su propia
    // KPI card arriba, no lo repetimos aca.
    const types = (r.entity_types || [])
      .filter(t => t !== 'paper')
      .map(t => ({ t, c: counts[t] || 0 }))
      .sort((a, b) => b.c - a.c);
    const maxCount = Math.max(1, ...types.map(x => x.c));
    const distHtml = types.map(({ t, c }) => `
      <div class="dist-row">
        <span class="dist-name">${t.replace(/_/g, ' ')}</span>
        <span class="dist-track"><span class="dist-fill" style="width:${(c / maxCount * 100).toFixed(1)}%;background:${colors[t] || 'var(--accent)'}"></span></span>
        <span class="dist-val">${num(c)}</span>
      </div>`).join('');

    // Timeline: papers por año
    const byYear = {};
    (r.timeline || []).forEach(p => { const y = p.year || '—'; byYear[y] = (byYear[y] || 0) + 1; });
    const years = Object.keys(byYear).filter(y => y !== '—').sort();
    const maxYear = Math.max(1, ...years.map(y => byYear[y]));
    const sparkHtml = years.map(y => `
      <div class="spark-col">
        <span class="spark-count">${byYear[y]}</span>
        <div class="spark-bar" style="height:${Math.max(6, byYear[y] / maxYear * 90)}px"></div>
        <span class="spark-year">${y}</span>
      </div>`).join('');

    // Pipeline
    const pipe = (data.project && data.project.pipeline) || [];
    const pipeHtml = pipe.map((a, i) => `
      ${i ? '<span class="pipe-arrow">→</span>' : ''}
      <span class="pipe-step"><span class="n">${i + 1}</span>${a.name}</span>`).join('');

    el.innerHTML = `
      <div class="overview-hero">
        <div class="overview-eyebrow">Research OS · Estado del corpus</div>
        <h1 class="overview-title">Facility Location <span class="grad">Humanitaria</span></h1>
        <p class="overview-lede">${data.project?.description || 'Base de conocimiento en logística humanitaria y facility location.'}</p>
      </div>

      <div class="kpi-grid">${kpiHtml}</div>

      <div class="ov-cards">
        <div class="panel">
          <div class="panel-header">Distribución de entidades</div>
          <div class="panel-body"><div class="dist">${distHtml}</div></div>
        </div>
        <div class="panel">
          <div class="panel-header">Papers por año</div>
          <div class="panel-body"><div class="spark">${sparkHtml || '<span style="color:var(--text-faint)">Sin datos de año</span>'}</div></div>
        </div>
      </div>

      <div class="ov-section">
        <div class="ov-section-head"><h2>Pipeline de agentes</h2><span class="hint">flujo del Research OS</span></div>
        <div class="pipe">${pipeHtml || '<span style="color:var(--text-faint)">Sin pipeline definido</span>'}</div>
      </div>
    `;
  }

  window.addEventListener('data-loaded', e => render(e.detail.data));
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'overview' && window.dataLoader.getData()) render(window.dataLoader.getData());
  });
})();
