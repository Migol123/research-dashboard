/**
 * Agent Console — run agents from dashboard
 */
(function () {
  const select = document.getElementById('console-agent-select');
  const input = document.getElementById('console-input');
  const runBtn = document.getElementById('console-run');
  const output = document.getElementById('console-output');
  const history = document.getElementById('console-history');
  let historyList = JSON.parse(localStorage.getItem('console_history') || '[]');

  function build(data) {
    const c = data.project.console;
    const agents = data.project.pipeline;
    const tools = data.project.external_tools;
    select.innerHTML = '';

    const grp1 = document.createElement('optgroup'); grp1.label = 'Pipeline Agents';
    agents.forEach(a => {
      const o = document.createElement('option'); o.value = a.id; o.textContent = a.name; grp1.appendChild(o);
    });
    select.appendChild(grp1);

    const grp2 = document.createElement('optgroup'); grp2.label = 'External Tools';
    c.external_tools.forEach(tid => {
      const tool = tools.find(t => t.id === tid);
      if (tool) { const o = document.createElement('option'); o.value = tool.id; o.textContent = tool.name; grp2.appendChild(o); }
    });
    select.appendChild(grp2);

    renderHistory();
  }

  function getCmd(agentId, query) {
    const cmds = {
      literature: `python -m agents.literature_agent.literature_agent "${query}"`,
      methodology: `python -m agents.literature_agent.methodology_agent "${query}"`,
      analyst: `python -m agents.research_analyst_agent.research_analyst_agent "${query}"`,
      gap_finder: `python -m agents.gap_finder_agent.gap_finder_agent "${query}"`,
      planner: `python -m agents.research_planner_agent.research_planner_agent "${query}"`,
      writing: `python -m agents.scientific_writing_agent.scientific_writing_agent "${query}"`,
      feynman_lit: `feynman lit "${query}"`,
      feynman_deepresearch: `feynman deepresearch "${query}"`,
      feynman_audit: `feynman audit "${query}"` + (query ? ` "${query}"` : ''),
      paper_circle: `cd agents/paper_circle && python backend/fast_discovery_api.py`,
      watch_papers: `python scripts/watch_papers.py`,
      rag_agent: `python -m agents.literature_agent.rag_agent "${query}"`,
      arxiv_search: `python -m agents.literature_agent.arxiv_search "${query}"`,
    };
    return cmds[agentId] || `python -m agents.literature_agent.literature_agent "${query}"`;
  }

  async function run() {
    const agent = select.value;
    const query = input.value.trim() || 'humanitarian logistics facility location';
    const cmd = getCmd(agent, query);

    output.innerHTML = `<div style="padding:12px;color:var(--text-muted)">Running: <code style="color:var(--accent)">${cmd}</code></div>
      <div style="padding:12px;color:var(--warning)">⚠ Console only shows command preview. Run in terminal.</div>
      <div style="padding:12px;border-top:1px solid var(--border)">
        <strong style="font-size:11px;color:var(--text-muted)">OPEN TERMINAL AND RUN:</strong>
        <div style="margin-top:8px;background:var(--bg);padding:12px;border-radius:6px;font-family:monospace;font-size:12px;color:var(--accent);user-select:all">${cmd}</div>
      </div>`;

    // add to history
    historyList.unshift({ agent, query, cmd, time: new Date().toLocaleString() });
    if (historyList.length > 20) historyList.pop();
    localStorage.setItem('console_history', JSON.stringify(historyList));
    renderHistory();
    input.value = '';
  }

  function renderHistory() {
    if (!historyList.length) { history.innerHTML = '<div style="padding:12px;font-size:11px;color:var(--text-muted)">No history yet</div>'; return; }
    let html = '';
    historyList.slice(0, 10).forEach(h => {
      html += `<div style="padding:8px 12px;border-bottom:1px solid var(--border);font-size:11px">
        <span style="color:var(--accent)">${h.agent}</span>
        <span style="color:var(--text-muted)">${h.time}</span>
        <div style="color:var(--text);margin-top:2px;font-size:11px">${h.query.slice(0,60)}</div>
      </div>`;
    });
    history.innerHTML = html;
  }

  runBtn.addEventListener('click', run);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });

  window.addEventListener('data-loaded', e => {
    if (document.getElementById('view-console').classList.contains('active')) build(e.detail.data);
  });
  window.addEventListener('tab-changed', e => {
    if (e.detail === 'console' && window.dataLoader.getData()) build(window.dataLoader.getData());
  });
})();