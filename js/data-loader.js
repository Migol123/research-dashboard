/**
 * Data Loader — Carga y auto-refresh del dashboard-data.json
 */
class DataLoader {
  constructor() {
    this.data = null;
    this.listeners = new Set();
    this.refreshInterval = null;
    this.refreshMs = 0;
    this.lastFetch = null;
  }

  async load() {
    if (window.DASHBOARD_DATA) {
      this.data = window.DASHBOARD_DATA;
      this.lastFetch = new Date();
      this.notify();
      return this.data;
    }
    try {
      const resp = await fetch('data/dashboard-data.json?t=' + Date.now());
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      this.data = await resp.json();
      this.lastFetch = new Date();
      this.notify();
      return this.data;
    } catch (e) {
      console.error('DataLoader error:', e);
      throw e;
    }
  }

  async refresh() {
    if (!this.data) return;
    if (window.DASHBOARD_DATA && location.protocol === 'file:') return;
    try {
      const resp = await fetch('data/dashboard-data.json?t=' + Date.now());
      if (!resp.ok) return;
      const newData = await resp.json();
      // Comparar para detectar cambios
      const changed = JSON.stringify(newData) !== JSON.stringify(this.data);
      this.data = newData;
      this.lastFetch = new Date();
      this.notify(changed);
      if (changed) this.showToast('Datos actualizados', 'success');
    } catch (e) {
      console.error('Auto-refresh failed:', e);
    }
  }

  setAutoRefresh(ms) {
    this.refreshMs = ms;
    if (this.refreshInterval) clearInterval(this.refreshInterval);
    if (ms > 0) {
      this.refreshInterval = setInterval(() => this.refresh(), ms);
    }
  }

  onChange(cb) { this.listeners.add(cb); }
  offChange(cb) { this.listeners.delete(cb); }
  notify(changed = false) { this.listeners.forEach(cb => cb(this.data, changed)); }

  getData() { return this.data; }
  getLastFetch() { return this.lastFetch; }

  showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
}

window.DataLoader = DataLoader;
window.dataLoader = new DataLoader();
