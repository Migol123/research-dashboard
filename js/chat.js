/**
 * Chat — conecta con el backend RAG
 */
(function () {
  const BACKEND_URL = 'https://dashboard-rag-backend.onrender.com';

  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  const messages = document.getElementById('chat-messages');

  function addMessage(role, text) {
    const el = document.createElement('div');
    el.className = `chat-msg ${role}`;
    el.textContent = text;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
    return el;
  }

  async function send() {
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    sendBtn.disabled = true;
    input.disabled = true;

    addMessage('user', message);
    const pending = addMessage('assistant', 'Pensando… (si el servidor estaba dormido, puede tardar ~30s)');

    try {
      const resp = await fetch(`${BACKEND_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        pending.textContent = data.error || `Error ${resp.status}`;
      } else {
        pending.textContent = data.answer;
        if (data.sources && data.sources.length) {
          const src = document.createElement('div');
          src.style.cssText = 'margin-top:8px;font-size:11px;color:var(--text-faint)';
          src.textContent = 'Fuentes: ' + data.sources.join(', ');
          pending.appendChild(src);
        }
      }
    } catch (e) {
      pending.textContent = 'No se pudo conectar con el servidor del chat.';
    } finally {
      sendBtn.disabled = false;
      input.disabled = false;
      input.focus();
    }
  }

  sendBtn.addEventListener('click', send);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
})();
