'use strict';
// Etat d'UN panneau (actif, unite, donnees, zoom, defilement) + chargement.
GT.Panel = class Panel {
  constructor(root) {
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.msgEl = root.querySelector('.panel-msg');
    this.autoBtn = root.querySelector('.auto-btn');
    this.sym = null;
    this.tf = '1d';
    this.bars = [];
    this.meta = null;
    this.hi = 0;            // extremes de TOUTES les barres (largeur de l'axe des prix)
    this.lo = 0;
    this.bw = 8;            // largeur d'une bougie en px
    this.right = 3;         // barres vides a droite de la derniere
    this.w = 0;
    this.h = 0;
    this.plotW = 0;
    this.geo = null;
    this.vman = null;       // echelle verticale manuelle {a, b} (null = automatique)
    this.cross = null;      // viseur {x, y} (null = masque)
    this.sel = null;        // uid du dessin selectionne
    this.draft = null;      // dessin en cours de creation
    this.creating = null;   // boutons Terminer / Annuler affiches pendant la creation
    this.tmap = null;       // correspondance temps <-> indice de barre
    this.floatEl = null;
    this.failUntil = 0;     // pas de nouvel essai avant cette heure (ms) : evite de harceler le serveur
    this.fails = 0;
    this.lastErr = '';
    this.raf = 0;
    this.token = 0;         // invalide les reponses d'un chargement perime
    this.busy = false;
    this.onLoaded = null;
    this.onStatus = null;
    const self = this;
    this.autoBtn.addEventListener('click', function () {
      self.vman = null;
      GT.render.schedule(self);
    });
    new ResizeObserver(function () {
      self.w = root.clientWidth;
      self.h = root.clientHeight;
      GT.render.schedule(self);
    }).observe(root);
  }

  setMsg(text, isErr) {
    this.msgEl.hidden = !text;
    this.msgEl.textContent = text || '';
    this.msgEl.className = 'panel-msg' + (isErr ? ' err' : '');
  }

  recalcExtent() {
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i < this.bars.length; i++) {
      if (this.bars[i][2] > hi) hi = this.bars[i][2];
      if (this.bars[i][3] < lo) lo = this.bars[i][3];
    }
    this.hi = Number.isFinite(hi) ? hi : 0;
    this.lo = Number.isFinite(lo) ? lo : 0;
  }

  resetView() {
    this.bw = 8;
    this.right = 3;
    GT.render.schedule(this);
  }

  async load(sym, tf) {
    const tok = ++this.token;
    if (sym !== this.sym) { this.sel = null; this.draft = null; this.fails = 0; this.failUntil = 0; GT.drawCreate.reset(this); }
    this.sym = sym;
    this.tf = tf;
    this.busy = true;
    this.setMsg('Chargement…');
    try {
      const r = await GT.api.chart(sym, tf, false);
      if (tok !== this.token) return;
      this.bars = r.bars;
      this.meta = r.meta;
      this.sym = r.symbol;
      this.tf = r.tf;
      this.recalcExtent();
      this.vman = null;
      this.cross = null;
      this.resetView();
      this.fails = 0;
      this.failUntil = 0;
      this.setMsg(this.bars.length ? '' : 'Aucune donnée', !this.bars.length);
      if (this.onStatus) this.onStatus(true);
      if (this.onLoaded) this.onLoaded(this);
    } catch (e) {
      if (tok !== this.token) return;
      this.bars = [];
      this.meta = null;
      this.noteFailure(e);
      this.setMsg(this.retryText(), true);
      if (this.onStatus) this.onStatus(e.status !== 0);
    }
    this.busy = false;
    GT.render.schedule(this);
  }

  // Apres un echec : on attend (delai qui double : 20 s, 40 s... 5 min, ou celui du serveur).
  // Une erreur "symbole introuvable" ou "invalide" n'est jamais retentee toute seule.
  noteFailure(e) {
    this.fails++;
    this.lastErr = e.message;
    if (e.status === 404 || e.status === 400) { this.failUntil = Infinity; return; }
    const own = Math.min(300, 20 * Math.pow(2, this.fails - 1));
    this.failUntil = Date.now() + Math.max(own, e.retryAfter || 0) * 1000;
  }

  retryText() {
    if (this.failUntil === Infinity) return this.lastErr;
    const s = Math.max(1, Math.ceil((this.failUntil - Date.now()) / 1000));
    return this.lastErr + ' — nouvel essai dans ' + s + ' s';
  }

  // Mise a jour temps reel : remplace la derniere barre ou en ajoute.
  refreshLive() {
    if (!this.sym || this.busy || document.hidden) return;
    if (Date.now() < this.failUntil) {                   // en attente apres un echec
      if (!this.meta) this.setMsg(this.retryText(), true);
      return;
    }
    if (!this.meta && this.failUntil !== Infinity) { this.load(this.sym, this.tf); return; }   // nouvel essai automatique
    if (!this.meta) return;
    const tok = this.token;
    const self = this;
    GT.api.chart(this.sym, this.tf, true).then(function (r) {
      if (tok !== self.token || self.busy) return;
      const res = GT.bars.merge(self.bars, r.bars);
      self.fails = 0;
      self.failUntil = 0;
      if (self.onStatus) self.onStatus(true);
      if (!res.changed) return;
      if (res.appended && self.right < 0) self.right -= res.appended; // vue decalee : on la garde en place
      if (self.meta && r.meta && r.meta.price !== null) self.meta.price = r.meta.price;
      self.recalcExtent();
      GT.render.schedule(self);
    }).catch(function (e) {
      self.noteFailure(e);
      if (self.onStatus) self.onStatus(e.status !== 0);
    });
  }
};
