// OVERSWARM Cloud Save & Account Client — Aenrox Studios 2026
// Connects to Render PostgreSQL-backed API (https://overswarm-api.onrender.com)

const DEFAULT_API = 'https://overswarm-accounts.onrender.com';
const TOKEN_KEY = 'overswarm_auth_token';
const USER_KEY = 'overswarm_auth_user';

export class CloudClient {
  constructor() {
    this.apiBase = (typeof localStorage !== 'undefined' && localStorage.getItem('overswarm_api_url')) || DEFAULT_API;
    this.token = '';
    this.user = null;
    this.syncing = false;
    this.lastSyncStatus = 'offline';
    this._loadSession();
  }

  _loadSession() {
    try {
      this.token = localStorage.getItem(TOKEN_KEY) || '';
      const u = localStorage.getItem(USER_KEY);
      this.user = u ? JSON.parse(u) : null;
    } catch {}
  }

  _saveSession(user, token) {
    this.user = user || null;
    this.token = token || '';
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {}
  }

  isLoggedIn() {
    return !!(this.token && this.user);
  }

  async _req(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(`${this.apiBase}${path}`, { ...opts, headers, signal: ctrl.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async signup(username, email, password) {
    const data = await this._req('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    this._saveSession(data.user, data.token);
    return data.user;
  }

  async login(login, password) {
    const data = await this._req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login, password }),
    });
    this._saveSession(data.user, data.token);
    return data.user;
  }

  logout() {
    this._saveSession(null, '');
    this.lastSyncStatus = 'offline';
  }

  async verifySession() {
    if (!this.token) return null;
    try {
      const data = await this._req('/auth/me');
      this._saveSession(data.user, this.token);
      return data.user;
    } catch (e) {
      if (String(e.message).includes('401') || String(e.message).includes('Invalid token')) {
        this.logout();
      }
      return null;
    }
  }

  async pushSave(saveData) {
    if (!this.isLoggedIn()) return null;
    this.syncing = true;
    try {
      const world = Math.floor(((saveData.level || 1) - 1) / 5);
      const payload = {
        slot: 0,
        level: saveData.level || 1,
        world,
        coins: saveData.coins || 0,
        xp: (saveData.maxUnlocked || 1) * 100,
        squad_size: 1 + (saveData.upgrades?.startSquad || 0),
        weapon_tier: 0,
        upgrades: saveData.upgrades || {},
        stats: {
          maxUnlocked: saveData.maxUnlocked || 1,
          bestStars: saveData.bestStars || {},
          muted: !!saveData.muted,
        },
      };
      const res = await this._req('/save', { method: 'POST', body: JSON.stringify(payload) });
      this.lastSyncStatus = 'synced';
      return res;
    } catch (e) {
      this.lastSyncStatus = 'error';
      throw e;
    } finally {
      this.syncing = false;
    }
  }

  async pullSave() {
    if (!this.isLoggedIn()) return null;
    const data = await this._req('/save?slot=0');
    this.lastSyncStatus = 'synced';
    return data.save || null;
  }

  async ackGifts(giftIds) {
    if (!this.isLoggedIn() || !giftIds.length) return;
    await this._req('/gifts/ack', {
      method: 'POST',
      body: JSON.stringify({ giftIds }),
    });
  }

  async fetchLeaderboard() {
    const data = await this._req('/leaderboard?limit=25');
    return data.leaderboard || [];
  }
}

export const cloud = new CloudClient();
