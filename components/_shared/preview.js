/* 预览外壳交互：换主题色、弹窗演示、标签页演示（零依赖原生 JS） */
(function () {
  var root = document.documentElement;

  /* 主题色圆点 */
  document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
    var theme = btn.getAttribute('data-set-theme');
    var sync = function () {
      btn.setAttribute('aria-pressed', String((root.getAttribute('data-theme') || 'yellow') === theme));
    };
    btn.addEventListener('click', function () {
      if (theme === 'yellow') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', theme);
      try { localStorage.setItem('nb-theme', theme); } catch (e) {}
      document.querySelectorAll('[data-set-theme]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
    sync();
  });

  /* 弹窗：<dialog> */
  document.querySelectorAll('[data-open-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dlg = document.getElementById(btn.getAttribute('data-open-modal'));
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });

  document.querySelectorAll('dialog.nb-modal').forEach(function (dlg) {
    dlg.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () { dlg.close('ok'); });
    });
    /* 点击遮罩关闭（点击坐标落在 dialog 矩形之外） */
    dlg.addEventListener('click', function (e) {
      var r = dlg.getBoundingClientRect();
      var outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) dlg.close('backdrop');
    });
  });

  /* 标签页：完整键盘支持（方向键切换） */
  document.querySelectorAll('[data-tabgroup]').forEach(function (group) {
    var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
    var activate = function (tab) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activate(next); next.focus(); }
      });
    });
  });
})();
