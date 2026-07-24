/**
 * Research Graph — knowledge graph + timeline + filters
 */
(function () {
  let svg, g, sim, nodes = [], edges = [], adjacency = new Map();
  const tip = document.getElementById('modal-tooltip');
  const searchInput = document.getElementById('research-search');
  const filtersEl = document.getElementById('entity-filters');
  let activeFilter = 'all';
  let focusedId = null;
  let infoPanel = null;

  // Normaliza (sin acentos/puntuacion) para comparar entidades escritas distinto
  // ("Aprendizaje de refuerzo" vs "aprendizaje por refuerzo") sin depender de un
  // match exacto de string.
  function normalizeText(s) {
    return (s || '')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '')
      .toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function tokenSet(s) {
    return new Set(normalizeText(s).split(' ').filter(w => w.length > 2));
  }

  // Coeficiente de solapamiento (interseccion / tamano del set mas chico): a
  // diferencia de Jaccard, sigue detectando coincidencia cuando una frase es
  // un subconjunto de otra mas larga ("Demanda" vs "Demanda estocastica").
  const ENTITY_SIMILARITY_THRESHOLD = 0.6;
  function tokenOverlap(a, b) {
    if (!a.size || !b.size) return 0;
    let shared = 0;
    a.forEach(t => { if (b.has(t)) shared++; });
    return shared / Math.min(a.size, b.size);
  }

  // Busca un nodo existente del mismo tipo cuyo texto se parezca lo suficiente
  // y lo reusa (sumando la mencion) en vez de crear un nodo duplicado.
  function findOrCreateEntityNode(type, item, color, nodesByType) {
    const tokens = tokenSet(item);
    const candidates = nodesByType.get(type) || [];
    for (const n of candidates) {
      if (tokenOverlap(tokens, n._tokens) >= ENTITY_SIMILARITY_THRESHOLD) {
        n._mentions++;
        n.size = Math.min(10 + (n._mentions - 1) * 1.5, 20);
        if (item.length > n.label.length) n.label = item;
        return n;
      }
    }
    const node = { id: `${type}_${nodes.length}`, label: item, type, color, size: 10, _tokens: tokens, _mentions: 1 };
    nodes.push(node);
    candidates.push(node);
    nodesByType.set(type, candidates);
    return node;
  }

  function buildAdjacency() {
    adjacency = new Map();
    nodes.forEach(n => adjacency.set(n.id, new Set()));
    edges.forEach(e => {
      const s = typeof e.source === 'object' ? e.source.id : e.source;
      const t = typeof e.target === 'object' ? e.target.id : e.target;
      if (adjacency.has(s)) adjacency.get(s).add(t);
      if (adjacency.has(t)) adjacency.get(t).add(s);
    });
  }

  function build(data) {
    const container = document.getElementById('research-graph');
    container.innerHTML = '';
    container.style.position = 'relative';
    const w = container.clientWidth || 600;
    const h = container.clientHeight - 20 || 400;

    focusedId = null;
    infoPanel = document.createElement('div');
    infoPanel.className = 'panel';
    infoPanel.style.cssText = 'position:absolute;top:12px;right:12px;width:260px;max-height:calc(100% - 24px);overflow-y:auto;z-index:50;display:none;box-shadow:var(--shadow)';
    container.appendChild(infoPanel);

    svg = d3.select('#research-graph')
      .append('svg').attr('width', w).attr('height', h);
    const zoom = d3.zoom().scaleExtent([0.1, 4]).on('zoom', e => g.attr('transform', e.transform));
    svg.call(zoom);
    svg.on('click', () => { if (focusedId) clearFocus(); });
    g = svg.append('g');

    // build nodes + edges from papers
    const papers = data.research.papers;
    const colors = data.research.entity_colors;
    nodes = []; edges = []; const nodesByType = new Map();

    papers.forEach((p, pi) => {
      nodes.push({ id: p.id, label: `P${pi + 1}: ${p.title}`, type: 'paper', color: colors.paper, size: 22 });
      Object.entries(p.entities).forEach(([type, items]) => {
        items.forEach(item => {
          const node = findOrCreateEntityNode(type, item, colors[type] || '#888', nodesByType);
          edges.push({ source: p.id, target: node.id, color: '#555' });
        });
      });
    });

    // schema relationships
    data.research.relationships.forEach(r => {
      const srcs = nodes.filter(n => n.type === r.source);
      const tgts = nodes.filter(n => n.type === r.target);
      srcs.forEach(s => tgts.slice(0, 2).forEach(t => {
        if (s.id !== t.id) edges.push({ source: s.id, target: t.id, color: '#999' });
      }));
    });

    buildAdjacency();

    sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d => d.id).distance(d => d.type === 'paper' ? 80 : 50))
      .force('charge', d3.forceManyBody().strength(-100))
      .force('center', d3.forceCenter(w / 2, h / 2));

    const link = g.append('g').selectAll('line').data(edges).join('line')
      .attr('stroke', d => d.color).attr('stroke-width', 0.8).attr('stroke-opacity', 0.3);

    const node = g.append('g').selectAll('circle').data(nodes).join('circle')
      .attr('r', d => d.size).attr('fill', d => d.color)
      .attr('stroke', '#fff').attr('stroke-width', 1).attr('stroke-opacity', 0.3)
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; })
      );

    node.on('mouseover', (e, d) => {
      tip.style.display = 'block';
      tip.innerHTML = `<div class="tt-title">${d.label}</div><div class="tt-type">${d.type}</div>`;
    }).on('mousemove', e => {
      tip.style.left = (e.pageX + 16) + 'px'; tip.style.top = (e.pageY - 20) + 'px';
    }).on('mouseout', () => tip.style.display = 'none');

    node.on('click', (e, d) => {
      e.stopPropagation();
      if (focusedId === d.id) clearFocus(); else focusNode(d);
    });

    function focusNode(d) {
      focusedId = d.id;
      const neighborIds = adjacency.get(d.id) || new Set();
      const activeSet = new Set([d.id, ...neighborIds]);
      node.attr('opacity', n => activeSet.has(n.id) ? 1 : 0.06);
      link.attr('opacity', l => {
        const s = typeof l.source === 'object' ? l.source.id : l.source;
        const t = typeof l.target === 'object' ? l.target.id : l.target;
        return s === d.id || t === d.id ? 0.85 : 0.03;
      }).attr('stroke-width', l => {
        const s = typeof l.source === 'object' ? l.source.id : l.source;
        const t = typeof l.target === 'object' ? l.target.id : l.target;
        return s === d.id || t === d.id ? 1.6 : 0.8;
      });
      showInfoPanel(d, neighborIds);
    }

    function clearFocus() {
      focusedId = null;
      link.attr('stroke-width', 0.8);
      applyFilters(data);
      hideInfoPanel();
    }

    function showInfoPanel(d, neighborIds) {
      const neighborNodes = nodes.filter(n => neighborIds.has(n.id));
      const grouped = {};
      neighborNodes.forEach(n => { (grouped[n.type] = grouped[n.type] || []).push(n.label); });
      let html = `<div class="panel-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;line-height:1.4">
        <span>${d.label}</span>
        <button class="btn small icon" id="research-panel-close" style="flex-shrink:0">×</button>
      </div><div class="panel-body" style="font-size:12px">`;
      html += `<div style="color:var(--text-muted);text-transform:uppercase;font-size:10px;margin-bottom:8px">${d.type} · ${neighborNodes.length} relacionados</div>`;
      if (!neighborNodes.length) {
        html += '<div style="color:var(--text-muted)">Sin conexiones directas.</div>';
      } else {
        Object.entries(grouped).forEach(([type, labels]) => {
          html += `<div style="margin-bottom:8px"><div style="font-size:10px;text-transform:capitalize;color:var(--text-muted);margin-bottom:4px">${type.replace('_',' ')}</div>`;
          labels.forEach(l => html += `<div style="padding:2px 0">${l}</div>`);
          html += '</div>';
        });
      }
      html += '</div>';
      infoPanel.innerHTML = html;
      infoPanel.style.display = 'block';
      infoPanel.querySelector('#research-panel-close').onclick = clearFocus;
    }

    function hideInfoPanel() {
      if (infoPanel) infoPanel.style.display = 'none';
    }

    // Auto-fit: encuadra todo el grafo en el contenedor a cualquier tamaño de ventana.
    let fitted = false;
    function fitView() {
      const b = g.node().getBBox();
      if (!b.width || !b.height) return;
      const pad = 48;
      const scale = Math.min((w - pad) / b.width, (h - pad) / b.height, 1.4);
      const tx = w / 2 - (b.x + b.width / 2) * scale;
      const ty = h / 2 - (b.y + b.height / 2) * scale;
      svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
    }

    sim.on('tick', () => {
      link.attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      node.attr('cx', d => d.x).attr('cy', d => d.y);
      if (!fitted && sim.alpha() < 0.05) { fitted = true; fitView(); }
    });
    sim.on('end', fitView);

    // filters
    renderFilters(data);
    // timeline
    renderTimeline(data);
    // search
    searchInput.oninput = () => applySearch(searchInput.value, data);
  }

  function renderFilters(data) {
    filtersEl.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.className = 'chip active'; allBtn.textContent = 'Todos';
    allBtn.onclick = () => { activeFilter = 'all'; applyFilters(data); filtersEl.querySelectorAll('.chip').forEach(c => c.classList.remove('active')); allBtn.classList.add('active'); };
    filtersEl.appendChild(allBtn);

    data.research.entity_types.forEach(type => {
      const cnt = data.research.entity_counts[type] || 0;
      if (cnt === 0) return;
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.innerHTML = `${type.replace('_',' ')} <span class="count">${cnt}</span>`;
      btn.onclick = () => {
        activeFilter = type; applyFilters(data);
        filtersEl.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
      };
      filtersEl.appendChild(btn);
    });
  }

  function applyFilters(data) {
    if (!g) return;
    g.selectAll('circle').attr('opacity', d => activeFilter === 'all' || d.type === activeFilter ? 1 : 0.08);
    g.selectAll('line').attr('opacity', d => {
      const src = d.source, tgt = d.target;
      return activeFilter === 'all' || src.type === activeFilter || tgt.type === activeFilter ? 0.4 : 0.03;
    });
  }

  function applySearch(query, data) {
    if (!g) return;
    const q = query.toLowerCase();
    g.selectAll('circle').attr('opacity', d => {
      if (!q) return activeFilter === 'all' || d.type === activeFilter ? 1 : 0.08;
      return d.label.toLowerCase().includes(q) ? 1 : 0.08;
    });
    g.selectAll('line').attr('opacity', 0.15);
  }

  function renderTimeline(data) {
    const el = document.getElementById('timeline');
    if (!data.research.timeline.length) { el.innerHTML = '<div style="color:var(--text-muted);padding:16px;font-size:12px">No papers yet</div>'; return; }
    const events = data.research.timeline.sort((a, b) => a.year - b.year);
    const years = [...new Set(events.map(e => e.year))].sort();
    let html = '<div style="position:relative;padding:16px 0">';
    // axis line
    html += `<div style="position:absolute;top:28px;left:20px;right:20px;height:2px;background:var(--border)"></div>`;
    years.forEach((y, yi) => {
      const evts = events.filter(e => e.year === y);
      const left = `${(yi / Math.max(years.length - 1, 1)) * 80 + 10}%`;
      html += `<div style="position:absolute;top:22px;left:${left};transform:translateX(-50%)">
        <div style="width:12px;height:12px;border-radius:50%;background:var(--accent);border:2px solid var(--bg);margin:0 auto"></div>
        <div style="font-size:10px;color:var(--text-muted);text-align:center;margin-top:4px">${y}</div>
      </div>`;
      evts.forEach((e, ei) => {
        const top = 60 + ei * 28;
        html += `<div style="position:absolute;top:${top}px;left:${left};transform:translateX(-50%);font-size:11px;white-space:nowrap;cursor:pointer;padding:2px 8px;border-radius:4px;background:var(--bg);border:1px solid var(--border)" title="${e.title}">${e.title.slice(0,30)}</div>`;
      });
    });
    const maxTop = 60 + Math.max(...years.map(y => events.filter(e => e.year === y).length)) * 28 + 30;
    html += `<div style="height:${maxTop}px"></div></div>`;
    el.innerHTML = html;
  }

  window.addEventListener('data-loaded', e => {
    if (document.getElementById('view-research').classList.contains('active')) build(e.detail.data);
  });
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'research' && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
  window.addEventListener('resize', () => {
    if (document.getElementById('view-research').classList.contains('active') && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
})();