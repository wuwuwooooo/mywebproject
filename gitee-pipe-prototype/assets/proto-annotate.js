/**
 * Gitee Pipe 原型批注系统
 * 用法：页面内定义 window.PROTO_ANNOTATIONS 数组，并为元素添加 data-annot="key"
 */
(function () {
  const ANNOTATIONS = window.PROTO_ANNOTATIONS || [];

  function ensureMarkers() {
    ANNOTATIONS.forEach(function (item) {
      const el = document.querySelector('[data-annot="' + item.key + '"]');
      if (!el || el.querySelector('.annot-marker')) return;

      el.classList.add('annot-target');
      const marker = document.createElement('span');
      marker.className = 'annot-marker';
      marker.textContent = String(item.id);
      marker.title = item.label;
      marker.dataset.annotId = String(item.id);
      marker.addEventListener('click', function (e) {
        e.stopPropagation();
        activateAnnotation(item.id);
      });
      el.appendChild(marker);
    });
  }

  function renderPanel() {
    let panel = document.getElementById('annot-panel');
    if (!panel) {
      panel = document.createElement('aside');
      panel.id = 'annot-panel';
      panel.className = 'annot-panel';
      panel.innerHTML =
        '<div class="annot-panel__head">' +
        '<div class="annot-panel__title">需求批注</div>' +
        '<div class="annot-panel__desc">点击序号定位 UI 区域 · 共 ' +
        ANNOTATIONS.length +
        ' 条</div></div>' +
        '<div class="annot-panel__list" id="annot-list"></div>';
      document.body.appendChild(panel);
    }

    const list = document.getElementById('annot-list');
    list.innerHTML = ANNOTATIONS.map(function (item) {
      const tagClass = item.type ? ' annot-card__tag--' + item.type : '';
      const ruleHtml = item.rule
        ? '<div class="annot-card__rule"><strong>交互规则：</strong>' + item.rule + '</div>'
        : '';
      return (
        '<div class="annot-card" data-annot-card="' +
        item.id +
        '">' +
        '<div class="annot-card__head">' +
        '<span class="annot-card__num">' +
        item.id +
        '</span>' +
        '<span class="annot-card__label">' +
        item.label +
        '</span>' +
        (item.type ? '<span class="annot-card__tag' + tagClass + '">' + item.type + '</span>' : '') +
        '</div>' +
        '<div class="annot-card__body">' +
        item.content +
        ruleHtml +
        '</div></div>'
      );
    }).join('');

    list.querySelectorAll('.annot-card').forEach(function (card) {
      card.addEventListener('click', function () {
        activateAnnotation(Number(card.dataset.annotCard));
      });
    });
  }

  function activateAnnotation(id) {
    const item = ANNOTATIONS.find(function (a) {
      return a.id === id;
    });
    if (!item) return;

    document.querySelectorAll('.annot-target').forEach(function (el) {
      el.classList.remove('annot-target--highlight');
    });
    document.querySelectorAll('.annot-card').forEach(function (c) {
      c.classList.remove('annot-card--active');
    });

    const target = document.querySelector('[data-annot="' + item.key + '"]');
    if (target) {
      target.classList.add('annot-target--highlight');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const card = document.querySelector('[data-annot-card="' + id + '"]');
    if (card) {
      card.classList.add('annot-card--active');
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function setAnnotMode(on) {
    document.body.classList.toggle('annot-mode', on);
    document.body.classList.toggle('annot-panel-open', on);
    const btn = document.getElementById('toggle-annot');
    if (btn) btn.classList.toggle('proto-bar__btn--active', on);
  }

  function initToggle() {
    const btn = document.getElementById('toggle-annot');
    if (!btn) return;
    let open = true;
    setAnnotMode(open);
    btn.addEventListener('click', function () {
      open = !open;
      setAnnotMode(open);
      btn.textContent = open ? '隐藏批注' : '显示批注';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    ensureMarkers();
    renderPanel();
    initToggle();
  });
})();
