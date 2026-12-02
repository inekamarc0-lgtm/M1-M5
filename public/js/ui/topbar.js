'use strict';
// Barre haute : actif, unites de temps, type de graphique, reglages, connexion.
GT.topbar = (function () {
  const btns = {};

  // handlers : { onSymbol(sym), onTf(tf), onType(), onSettings() }
  function init(handlers) {
    const bar = document.getElementById('tfbar');
    GT.TFS.forEach(function (t) {
      const b = GT.util.el('button', '', t.label);
      b.type = 'button';
      b.addEventListener('click', function () { handlers.onTf(t.id); });
      bar.append(b);
      btns[t.id] = b;
    });
    document.getElementById('btn-asset').addEventListener('click', function () {
      GT.sheets.openSearch(handlers.onSymbol);
    });
    document.getElementById('btn-type').addEventListener('click', handlers.onType);
    document.getElementById('btn-settings').addEventListener('click', handlers.onSettings);
  }

  function setTf(tf) {
    Object.keys(btns).forEach(function (id) {
      btns[id].classList.toggle('on', id === tf);
    });
    if (btns[tf]) btns[tf].scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  function setAsset(sym, name) {
    document.getElementById('asset-sym').textContent = sym || '…';
    document.getElementById('asset-name').textContent = name || '';
  }

  function setType(label) {
    document.getElementById('btn-type').textContent = label;
  }

  function setConn(ok) {
    document.getElementById('conn').className = 'dot ' + (ok ? 'ok' : 'ko');
  }

  return { init: init, setTf: setTf, setAsset: setAsset, setType: setType, setConn: setConn };
})();
