(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  if (slides.length > 0) {
    slides[0].classList.add('is-active');
    if (slides.length > 1 && !prefersReducedMotion) {
      var index = 0;
      window.setInterval(function () {
        slides[index].classList.remove('is-active');
        index = (index + 1) % slides.length;
        slides[index].classList.add('is-active');
      }, 6000);
    }
  }

  var snow = document.querySelector('.fx-snow');
  if (snow && !prefersReducedMotion) {
    var isSmall = window.innerWidth < 640;
    var flakeCount = isSmall ? 26 : 48;
    for (var i = 0; i < flakeCount; i++) {
      var flake = document.createElement('span');
      flake.className = 'flake';
      var size = 3 + Math.random() * 5;
      flake.style.width = size + 'px';
      flake.style.height = size + 'px';
      flake.style.left = (Math.random() * 100) + '%';
      flake.style.opacity = (0.35 + Math.random() * 0.5).toFixed(2);
      flake.style.setProperty('--drift', Math.round(Math.random() * 80 - 40) + 'px');
      flake.style.animationDuration = (9 + Math.random() * 9).toFixed(1) + 's';
      flake.style.animationDelay = (-Math.random() * 18).toFixed(1) + 's';
      snow.appendChild(flake);
    }
  }

  var fireflies = document.querySelector('.fx-fireflies');
  if (fireflies) {
    var isSmallScreen = window.innerWidth < 640;
    var flyCount = isSmallScreen ? 8 : 14;
    for (var j = 0; j < flyCount; j++) {
      var fly = document.createElement('span');
      fly.className = 'fly';
      fly.style.left = (Math.random() * 100) + '%';
      fly.style.top = (Math.random() * 100) + '%';
      fly.style.setProperty('--dx', Math.round(Math.random() * 60 - 30) + 'px');
      fly.style.setProperty('--dy', Math.round(Math.random() * 60 - 30) + 'px');
      fly.style.animationDuration = (2.5 + Math.random() * 3).toFixed(1) + 's, ' + (8 + Math.random() * 8).toFixed(1) + 's';
      fly.style.animationDelay = (-Math.random() * 6).toFixed(1) + 's, ' + (-Math.random() * 10).toFixed(1) + 's';
      fireflies.appendChild(fly);
    }
  }

  var DL_BASE = '';
  var dlToggle = document.getElementById('dl-toggle');
  var qualityOverlay = document.getElementById('quality-overlay');
  var qualityList = document.getElementById('quality-list');
  var qualityClose = document.getElementById('quality-close');
  var qualityItems = null;

  function formatSize(bytes) {
    if (!bytes) return '';
    var gb = bytes / 1000000000;
    if (gb >= 1) return gb.toFixed(1).replace('.', ',') + ' ГБ';
    return Math.round(bytes / 1000000) + ' МБ';
  }

  function buildQualityList() {
    qualityList.innerHTML = '';
    qualityItems.forEach(function (item) {
      var option = document.createElement('button');
      option.type = 'button';
      option.className = 'quality-option';

      var badge = document.createElement('span');
      badge.className = 'quality-badge';
      badge.textContent = item.badge || 'HD';

      var name = document.createElement('span');
      name.className = 'quality-name';
      name.textContent = item.label;

      var size = document.createElement('span');
      size.className = 'quality-size';
      size.textContent = formatSize(item.bytes);

      option.appendChild(badge);
      option.appendChild(name);
      option.appendChild(size);
      option.addEventListener('click', function () {
        window.location.href = DL_BASE + '/dl?q=' + item.key;
        qualityOverlay.hidden = true;
      });
      qualityList.appendChild(option);
    });
  }

  var dlInfoPromise = null;

  function loadQualityInfo() {
    if (!dlInfoPromise) {
      dlInfoPromise = fetch(DL_BASE + '/dl/info')
        .then(function (r) { return r.json(); })
        .then(function (list) { qualityItems = Array.isArray(list) ? list : []; })
        .catch(function () { qualityItems = []; });
    }
    return dlInfoPromise;
  }

  function showQualityOverlay() {
    buildQualityList();
    qualityOverlay.hidden = false;
    qualityClose.focus();
  }

  function openQualityOverlay() {
    loadQualityInfo().then(function () {
      if (qualityItems && qualityItems.length > 0) {
        showQualityOverlay();
      } else {
        window.location.href = dlToggle.getAttribute('href');
      }
    });
  }

  if (qualityOverlay && dlToggle && qualityList && qualityClose) {
    loadQualityInfo();

    dlToggle.addEventListener('click', function (event) {
      event.preventDefault();
      openQualityOverlay();
    });

    qualityClose.addEventListener('click', function () {
      qualityOverlay.hidden = true;
    });

    qualityOverlay.addEventListener('click', function (event) {
      if (event.target === qualityOverlay) qualityOverlay.hidden = true;
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !qualityOverlay.hidden) qualityOverlay.hidden = true;
    });
  }
})();