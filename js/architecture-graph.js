/**
 * Architecture Graph - RepoMap-derived project architecture.
 */
(function () {
  let svg, g, sim, w, h;
  const tip = document.getElementById('modal-tooltip');

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function build(data) {
    const arch = data.architecture || {};
    const container = document.getElementById('architecture-graph');
    container.innerHTML = '';
    w = container.clientWidth || 900;
    h = container.clientHeight || 500;

    const nodes = (arch.nodes || []).map(d => ({ ...d }));
    const edges = (arch.edges || []).map(d => ({ ...d }));
    if (!nodes.length) {
      container.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text-muted)">Sin datos de arquitectura. Ejecuta scripts/generate_dashboard_data.py</div>';
      return;
    }

    svg = d3.select('#architecture-graph')
      .append('svg').attr('width', w).attr('height', h)
      .style('background', '#0a0c10');

    svg.append('defs').append('marker')
      .attr('id', 'arch-arrow').attr('viewBox', '0 -5 10 10').attr('refX', 28).attr('refY', 0)
      .attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto')
      .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', '#555');

    const zoom = d3.zoom().scaleExtent([0.2, 3]).on('zoom', e => g.attr('transform', e.transform));
    svg.call(zoom);
    g = svg.append('g');

    sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d => d.id).distance(d => d.label === 'clave' ? 80 : 150))
      .force('charge', d3.forceManyBody().strength(d => d.group === 'file' ? -90 : -320))
      .force('x', d3.forceX(w / 2).strength(0.06))
      .force('y', d3.forceY(h / 2).strength(0.06));

    const link = g.append('g')
      .selectAll('line').data(edges).join('line')
      .attr('stroke', '#555').attr('stroke-width', d => d.label === 'clave' ? 1 : 1.6)
      .attr('stroke-opacity', d => d.label === 'clave' ? 0.22 : 0.42)
      .attr('marker-end', 'url(#arch-arrow)');

    const node = g.append('g')
      .selectAll('g').data(nodes).join('g')
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; })
      );

    node.append('circle')
      .attr('r', d => d.group === 'file' ? 13 : Math.max(22, Math.min(42, 18 + Math.sqrt(d.files || 1) * 3)))
      .attr('fill', d => d.color || '#8b949e')
      .attr('stroke', '#fff').attr('stroke-width', 1.4)
      .attr('stroke-opacity', d => d.group === 'file' ? 0.18 : 0.34);

    node.append('text')
      .text(d => d.group === 'file' ? 'F' : d.label.charAt(0))
      .attr('text-anchor', 'middle').attr('dy', 4)
      .attr('fill', '#0a0c10').attr('font-size', 12).attr('font-weight', 700);

    node.append('text')
      .text(d => d.label.length > 22 ? d.label.slice(0, 21) + '...' : d.label)
      .attr('text-anchor', 'middle').attr('dy', d => d.group === 'file' ? 28 : 48)
      .attr('fill', '#c9d1d9').attr('font-size', 10).attr('font-weight', 500);

    node.on('mouseover', (e, d) => {
      tip.style.display = 'block';
      const size = d.size ? `${Math.round(d.size / 1024)} KB` : '';
      tip.innerHTML = `<div class="tt-title">${esc(d.label)}</div>
        <div class="tt-type">${esc(d.group === 'file' ? d.subsystem || 'file' : 'subsystem')}</div>
        <div class="tt-desc">${d.files || 1} archivos ${size ? '- ' + esc(size) : ''}</div>
        ${d.id && d.group === 'file' ? `<div class="tt-meta">${esc(d.id)}</div>` : ''}`;
    }).on('mousemove', e => {
      tip.style.left = (e.pageX + 16) + 'px';
      tip.style.top = (e.pageY - 20) + 'px';
    }).on('mouseout', () => tip.style.display = 'none');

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
      node.attr('transform', d => `translate(${d.x},${d.y})`);
      if (!fitted && sim.alpha() < 0.05) { fitted = true; fitView(); }
    });
    sim.on('end', fitView);
  }

  window.addEventListener('data-loaded', e => {
    if (document.getElementById('view-architecture').classList.contains('active')) build(e.detail.data);
  });
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'architecture' && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
  window.addEventListener('resize', () => {
    if (document.getElementById('view-architecture').classList.contains('active') && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
})();
