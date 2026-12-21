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

  var copyLinks = document.querySelectorAll('[data-copy]');
  Array.prototype.forEach.call(copyLinks, function (el) {
    el.addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(el.getAttribute('data-copy')).catch(function () {});
      }
    });
  });
})();