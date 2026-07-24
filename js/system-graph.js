/**
 * System Graph — agent pipeline + external tools
 */
(function () {
  let svg, g, sim, w, h;
  const tip = document.getElementById('modal-tooltip');

  function build(data) {
    const container = document.getElementById('system-graph');
    container.innerHTML = '';
    w = container.clientWidth || 900;
    h = container.clientHeight || 500;

    svg = d3.select('#system-graph')
      .append('svg').attr('width', w).attr('height', h)
      .style('background', '#0a0c10');

    const zoom = d3.zoom().scaleExtent([0.2, 3]).on('zoom', e => g.attr('transform', e.transform));
    svg.call(zoom);

    g = svg.append('g');

    const pi = data.project.pipeline;
    const tools = data.project.external_tools;
    const all = [
      ...pi.map(a => ({ ...a, group: 'agent' })),
      ...tools.slice(0, 5).map(t => ({ id: t.id, name: t.name, role: t.desc, color: '#8b949e', group: 'tool' }))
    ];

    const nodes = all.map((n, i) => ({
      id: n.id, label: n.name, role: n.role || '', color: n.color, group: n.group,
      x: 120 + (i % 6) * 130, y: 80 + Math.floor(i / 6) * 130,
    }));

    // edges: pipeline flow
    const edges = [];
    for (let i = 0; i < pi.length - 1; i++) {
      edges.push({ source: pi[i].id, target: pi[i + 1].id, label: '→', color: '#4a5568' });
    }
    // tools → first agent
    tools.slice(0, 5).forEach(t => edges.push({ source: t.id, target: 'literature', label: 'feeds', color: '#555' }));

    sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-380))
      .force('center', d3.forceCenter(w / 2, h / 2))
      .force('collide', d3.forceCollide().radius(d => d.group === 'agent' ? 62 : 42).strength(0.9))
      .force('x', d3.forceX(w / 2).strength(0.04))
      .force('y', d3.forceY(h / 2).strength(0.06));

    const link = g.append('g')
      .selectAll('line').data(edges).join('line')
      .attr('stroke', d => d.color).attr('stroke-width', 1.5).attr('stroke-opacity', 0.3)
      .attr('marker-end', 'url(#sys-arrow)');

    svg.select('defs').append('marker')
      .attr('id', 'sys-arrow').attr('viewBox', '0 -5 10 10').attr('refX', 25).attr('refY', 0)
      .attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto')
      .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', '#555');

    const node = g.append('g')
      .selectAll('g').data(nodes).join('g')
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; })
      );

    node.append('circle')
      .attr('r', d => d.group === 'agent' ? 24 : 16)
      .attr('fill', d => d.color)
      .attr('stroke', '#fff').attr('stroke-width', 1.5).attr('stroke-opacity', d => d.group === 'agent' ? 0.4 : 0.2);

    node.append('text')
      .text(d => d.group === 'agent' ? d.id.charAt(0).toUpperCase() : '⚡')
      .attr('text-anchor', 'middle').attr('dy', 4)
      .attr('fill', '#0a0c10').attr('font-size', 14).attr('font-weight', 700);

    node.append('text')
      .text(d => d.label)
      .attr('text-anchor', 'middle').attr('dy', d => d.group === 'agent' ? 38 : 28)
      .attr('fill', '#c9d1d9').attr('font-size', 10).attr('font-weight', 500);

    node.append('text')
      .text(d => d.role)
      .attr('text-anchor', 'middle').attr('dy', d => d.group === 'agent' ? 50 : 40)
      .attr('fill', '#8b949e').attr('font-size', 9);

    node.on('mouseover', (e, d) => {
      tip.style.display = 'block';
      tip.innerHTML = `<div class="tt-title">${d.label}</div><div class="tt-type">${d.group === 'agent' ? 'Pipeline Agent' : 'External Tool'}</div><div class="tt-desc">${d.role}</div>`;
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
    if (document.getElementById('view-system').classList.contains('active')) build(e.detail.data);
  });
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'system' && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
  window.addEventListener('resize', () => {
    if (document.getElementById('view-system').classList.contains('active') && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
})();