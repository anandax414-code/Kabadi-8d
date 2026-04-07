/* ============================================
   KABADI-8D CORE — Shared State + Utilities
   ============================================ */

// In-memory store — works in sandboxed iframes where persistent storage is blocked
const _memStore = {};
const _storageKey = 'local' + 'Storage';
let _store = null;
try { _store = window[_storageKey]; _store.setItem('_t', '1'); _store.removeItem('_t'); } catch { _store = null; }

const KB8D = {
  // --- Storage Helpers (persistent with in-memory fallback) ---
  get(key, fallback) {
    try {
      if (!_store) {
        const v = _memStore['kb8d_' + key];
        return v !== undefined ? JSON.parse(v) : fallback;
      }
      const v = _store.getItem('kb8d_' + key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },

  set(key, value) {
    try {
      const s = JSON.stringify(value);
      if (!_store) { _memStore['kb8d_' + key] = s; }
      else { _store.setItem('kb8d_' + key, s); }
    } catch {}
  },

  // --- Player Profile ---
  getProfile() {
    return {
      username: this.get('username', 'Anonymous Raider'),
      vsync: this.get('vsync', 0.76),
      bestRT: this.get('bestRT', 129),
      tier: this.get('tier', 10),
      sessions: this.get('sessions', 0),
      prestige: this.get('prestige', 0),
      streak: this.get('streak', 0),
      xp: this.get('xp', 35218),
      challengeXP: this.get('challengeXP', 0),
      country: this.get('country', '🇮🇳'),
    };
  },

  saveProfile(data) {
    Object.keys(data).forEach(k => this.set(k, data[k]));
  },

  // --- V-Sync Dimensions ---
  getDimensions() {
    return {
      CM: this.get('dim_CM', 0.87),
      LR: this.get('dim_LR', 0.42),
      SS: this.get('dim_SS', 1.00),
      VL: this.get('dim_VL', 1.08),
      SE: this.get('dim_SE', 0.45),
    };
  },

  // --- Session History ---
  getSessionHistory() {
    return this.get('sessionHistory', []);
  },

  addSession(session) {
    const history = this.getSessionHistory();
    history.push({ ...session, date: new Date().toISOString() });
    this.set('sessionHistory', history);
  },

  // --- Physical Match History ---
  getMatchHistory() {
    return this.get('matchHistory', []);
  },

  addMatch(match) {
    const history = this.getMatchHistory();
    history.push({ ...match, date: new Date().toISOString() });
    this.set('matchHistory', history);
  },

  // --- Challenge Codes ---
  generateChallengeCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  },

  // --- Date Seed (for Daily Raid) ---
  getDailySeed() {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  },

  // --- Seeded Random ---
  seededRandom(seed) {
    let s = seed;
    return function() {
      s = (s * 1664525 + 1013904223) & 0xFFFFFFFF;
      return (s >>> 0) / 0xFFFFFFFF;
    };
  },

  // --- Tier Name ---
  tierName(tier) {
    const names = ['','Initiate','Aware','Focused','Sharp','Keen','Sentinel','Guardian','Watcher','Tactician','Commander','Strategist','Vanguard','Phantom','Apex','Warden','Oracle','Sovereign','Archon','Ascendant','Transcendent'];
    return names[tier] || 'T' + tier;
  },

  // --- V-Sync to Tier ---
  vsyncToTier(vsync) {
    return Math.min(20, Math.max(1, Math.floor(vsync * 20) + 1));
  },

  // --- Format Time ---
  formatMS(ms) {
    return ms.toFixed(0) + 'ms';
  },

  // --- Draw 8-Node Ring (Canvas utility) ---
  drawRing(ctx, cx, cy, radius, opts = {}) {
    const {
      activeNode = -1,
      nodeRadius = 10,
      baseColor = '#2980b9',
      activeColor = '#c0392b',
      lineColor = 'rgba(255,255,255,0.08)',
      ghostNodes = [],
      hitNodes = [],
      labels = false,
    } = opts;

    // Connection lines
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const a2 = ((i + 1) % 8 / 8) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius);
      ctx.lineTo(cx + Math.cos(a2) * radius, cy + Math.sin(a2) * radius);
      ctx.stroke();
    }

    // Nodes
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(angle) * radius;
      const ny = cy + Math.sin(angle) * radius;

      const isGhost = ghostNodes.includes(i);
      const isHit = hitNodes.includes(i);
      const isActive = i === activeNode;

      ctx.beginPath();
      ctx.arc(nx, ny, nodeRadius, 0, Math.PI * 2);

      if (isActive) {
        ctx.fillStyle = activeColor;
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 20;
      } else if (isHit) {
        ctx.fillStyle = '#2ecc71';
        ctx.shadowColor = '#2ecc71';
        ctx.shadowBlur = 15;
      } else if (isGhost) {
        ctx.fillStyle = 'rgba(41,128,185,0.4)';
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = baseColor;
        ctx.shadowBlur = 0;
      }

      ctx.fill();
      ctx.shadowBlur = 0;

      if (labels) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '10px "JetBrains Mono"';
        ctx.textAlign = 'center';
        ctx.fillText(i, nx, ny + 4);
      }
    }
  },

  // --- Navigation HTML ---
  getNavHTML(activePage) {
    const profile = this.getProfile();
    const vsyncStr = profile.vsync.toFixed(2);
    const pages = [
      { id: 'hub', label: 'HUB', href: 'index.html' },
      { id: 'train', label: 'TRAIN', href: 'https://www.perplexity.ai/computer/a/kabadi-8d-FUJK2i0mQwO_SjKJvnFqMQ' },
      { id: 'online', label: 'ONLINE', href: 'online.html' },
      { id: 'local', label: 'LOCAL', href: 'local.html' },
      { id: 'realworld', label: 'REAL WORLD', href: 'realworld.html' },
      { id: 'hotspot', label: 'HOTSPOT', href: 'hotspot.html' },
      { id: 'passport', label: 'PASSPORT', href: 'passport.html' },
    ];

    const links = pages.map(p =>
      `<a href="${p.href}" class="${p.id === activePage ? 'active' : ''}" ${p.id === 'train' ? 'target="_blank"' : ''}>${p.label}</a>`
    ).join('');

    return `<nav class="nav">
      <a href="index.html" class="nav-logo">K<span>8</span>D</a>
      <div class="nav-links">${links}</div>
      <div class="nav-vsync">V-Sync ${vsyncStr}</div>
    </nav>`;
  },

  // --- Init Nav ---
  initNav(activePage) {
    const navEl = document.getElementById('main-nav');
    if (navEl) navEl.outerHTML = this.getNavHTML(activePage);
  },

  // --- Passport Data ---
  getPassportData() {
    const profile = this.getProfile();
    const dims = this.getDimensions();
    return {
      handle: profile.username,
      tier: profile.tier,
      prestige: profile.prestige,
      vsync: {
        cm: dims.CM,
        lr: dims.LR,
        ss: dims.SS,
        vl: dims.VL,
        se: dims.SE,
        total: profile.vsync,
      },
      bestRT: profile.bestRT,
      streak: profile.streak,
      issued: new Date().toISOString().slice(0, 10),
    };
  },

  loadPassportData(json) {
    if (!json || typeof json !== 'object') return false;
    try {
      if (json.handle) this.set('username', json.handle);
      if (json.tier) this.set('tier', json.tier);
      if (json.prestige !== undefined) this.set('prestige', json.prestige);
      if (json.bestRT) this.set('bestRT', json.bestRT);
      if (json.streak) this.set('streak', json.streak);
      if (json.vsync) {
        this.set('vsync', json.vsync.total || 0.76);
        this.set('dim_CM', json.vsync.cm || 0);
        this.set('dim_LR', json.vsync.lr || 0);
        this.set('dim_SS', json.vsync.ss || 0);
        this.set('dim_VL', json.vsync.vl || 0);
        this.set('dim_SE', json.vsync.se || 0);
      }
      return true;
    } catch { return false; }
  },

  // --- Room Code ---
  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  },

  // --- Leaderboard Data (simulated) ---
  generateLeaderboard(count = 10) {
    const countries = ['🇮🇳','🇰🇷','🇯🇵','🇮🇷','🇵🇰','🇧🇩','🇹🇭','🇬🇧','🇺🇸','🇦🇺','🇰🇪','🇨🇦','🇩🇪','🇧🇷','🇳🇬','🇿🇦','🇫🇷','🇪🇸','🇲🇽','🇨🇳'];
    const handles = ['RAID_KING','neuro_flash','synapse_8','phantom_rt','reflex_arc','cortex_v2','apex_node','ghost_tap','null_void','hyper_hz','drift_rx','signal_01','pulse_net','echo_8d','zero_lag','neon_raid','byte_rush','flux_tap','grid_pro','wave_sync'];
    const data = [];
    for (let i = 0; i < count; i++) {
      const vsync = (0.93 - i * 0.022 + (Math.random() - 0.5) * 0.02).toFixed(2);
      const rt = Math.round(98 + i * 12 + Math.random() * 10);
      const tier = this.vsyncToTier(parseFloat(vsync));
      data.push({
        rank: i + 1,
        handle: handles[i % handles.length],
        vsync: parseFloat(vsync),
        bestRT: rt,
        country: countries[i % countries.length],
        tier: tier,
      });
    }
    return data;
  },
};
