'use strict';
// Point d'entree : assemble les modules et demarre.
(function () {
  GT.state.settings = GT.storage.settings();
  GT.render.refreshColors();

  const panel = new GT.Panel(document.getElementById('panel-0'));
  GT.state.panels = [panel];
  GT.drawInput.attach(panel);          // AVANT interaction : il peut prendre le geste
  GT.interaction.attach(panel);

  const saved = GT.storage.get('last', null);
  const last = {
    sym: saved && GT.util.validSymbol(saved.sym) ? saved.sym : 'GC=F',
    tf: saved && GT.TFS.some(function (t) { return t.id === saved.tf; }) ? saved.tf : '1d'
  };

  function go(sym, tf) {
    GT.storage.set('last', { sym: sym, tf: tf });
    GT.topbar.setTf(tf);
    GT.topbar.setAsset(sym, '');
    panel.load(sym, tf);
  }

  panel.onLoaded = function (p) {
    GT.topbar.setAsset(p.sym, p.meta.name);
    GT.drawEdit.validate(p);
    GT.toolbox.refresh();
  };
  GT.drawings.onChange(function (sym) {
    GT.state.panels.forEach(function (p) {
      if (p.sym !== sym) return;
      GT.drawEdit.validate(p);
      GT.render.schedule(p);
    });
    GT.toolbox.refresh();
  });
  panel.onStatus = function (ok) { GT.topbar.setConn(ok); };

  GT.topbar.init({
    onSymbol: function (sym) { go(sym, panel.tf); },
    onTf: function (tf) { go(panel.sym || last.sym, tf); },
    onType: GT.settings.openType,
    onSettings: GT.settings.openSettings
  });
  GT.topbar.setType(GT.settings.typeLabel());
  GT.toolbox.init();

  go(last.sym, last.tf);
  GT.live.start(function () { return GT.state.panels; }, 5000);
  GT.pwa.init();
})();
