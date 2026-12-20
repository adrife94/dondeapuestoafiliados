/*!
 * Mensajes de juego responsable y prohibicion a menores
 * Resolucion de 18 de septiembre de 2026 de la DGOJ (BOE-A-2026-20745)
 *
 * - Rota de forma equitativa las tres formulas oficiales.
 * - Aviso emergente al acceder al sitio (>= 15 % del area visible, >= 5 s o hasta cierre).
 * - Banda de advertencia inferior (>= 15 % de alto, 100 % de ancho) en cada tarjeta/banner de casa de apuestas.
 * - Mensaje rotatorio en el footer ([data-jr-footer]).
 *
 * No depende de jQuery.
 */
(function () {
  'use strict';

  var JUEGO_SEGURO_URL = 'https://www.juegoseguro.es';
  var JUEGO_SEGURO_TXT = 'www.juegoseguro.es';
  var AGE_TXT = 'Solo para mayores de 18 años';
  var MIN_VISIBLE_MS = 5000;

  // Las tres formulas oficiales. "lines" es el texto partido para el aviso emergente.
  var MESSAGES = [
    {
      text: 'La ludopatía es un riesgo del juego',
      lines: ['La ludopatía', 'es un riesgo del juego']
    },
    {
      text: 'La probabilidad de ser un jugador que pierde dinero es del 75 %',
      lines: ['La probabilidad de ser un jugador', 'que pierde dinero es del 75 %']
    },
    {
      text: 'Las pérdidas del total de jugadores superan en 4 veces sus ganancias',
      lines: ['Las pérdidas del total de jugadores', 'superan en 4 veces sus ganancias']
    }
  ];

  // ---- Almacenamiento (puede fallar en modo privado / cookies bloqueadas) ----
  function safeGet(store, key) {
    try { return window[store].getItem(key); } catch (e) { return null; }
  }
  function safeSet(store, key, value) {
    try { window[store].setItem(key, value); } catch (e) { /* ignorar */ }
  }

  // Indice de rotacion: avanza una posicion en cada carga de pagina, de modo que
  // los tres mensajes se alternan a partes iguales.
  var previous = parseInt(safeGet('localStorage', 'jr_idx'), 10);
  var baseIdx = isNaN(previous) ? Math.floor(Math.random() * MESSAGES.length) : (previous + 1) % MESSAGES.length;
  safeSet('localStorage', 'jr_idx', String(baseIdx));

  function msg(offset) {
    return MESSAGES[(baseIdx + (offset || 0)) % MESSAGES.length];
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined) { node.textContent = text; }
    return node;
  }

  function openJuegoSeguro(e) {
    // Imprescindible dentro de tarjetas que ya son un <a>: evita navegar al enlace de afiliado.
    e.preventDefault();
    e.stopPropagation();
    window.open(JUEGO_SEGURO_URL, '_blank', 'noopener');
  }

  // ------------------------------------------------------------------
  // 1. Aviso emergente
  // ------------------------------------------------------------------
  function showModal() {
    if (safeGet('sessionStorage', 'jr_modal_seen') === '1') { return; }
    safeSet('sessionStorage', 'jr_modal_seen', '1');

    var m = msg(0);
    var previousFocus = document.activeElement;

    var overlay = el('div', 'jr-overlay');
    var box = el('div', 'jr-modal');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'jr-modal-risk');

    // Linea 1-2: mensaje de riesgo
    var risk = el('div', 'jr-modal-risk');
    risk.id = 'jr-modal-risk';
    m.lines.forEach(function (line) { risk.appendChild(el('div', 'jr-modal-line', line)); });

    // Linea 3: prohibicion a menores
    var age = el('div', 'jr-modal-age');
    age.appendChild(el('span', 'jr-badge-18', '+18'));
    age.appendChild(el('span', null, AGE_TXT));

    // Linea 4: URL de juego seguro
    var linkLine = el('div', 'jr-modal-url');
    var link = el('a', null, JUEGO_SEGURO_TXT);
    link.href = JUEGO_SEGURO_URL;
    link.target = '_blank';
    link.rel = 'noopener';
    linkLine.appendChild(link);

    var close = el('button', 'jr-modal-close');
    close.type = 'button';
    close.disabled = true;

    box.appendChild(risk);
    box.appendChild(age);
    box.appendChild(linkLine);
    box.appendChild(close);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.body.classList.add('jr-modal-open');

    // El aviso no puede cerrarse antes de 5 s.
    var remaining = Math.ceil(MIN_VISIBLE_MS / 1000);
    var closable = false;
    close.textContent = 'Cerrar (' + remaining + ')';
    var timer = setInterval(function () {
      remaining -= 1;
      if (remaining > 0) {
        close.textContent = 'Cerrar (' + remaining + ')';
        return;
      }
      clearInterval(timer);
      closable = true;
      close.disabled = false;
      close.textContent = 'Cerrar';
      close.focus();
    }, 1000);

    function dismiss() {
      if (!closable) { return; }
      document.removeEventListener('keydown', onKey, true);
      document.body.classList.remove('jr-modal-open');
      if (overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
      if (previousFocus && previousFocus.focus) { try { previousFocus.focus(); } catch (e) { /* ignorar */ } }
    }
    function onKey(e) {
      if (e.key === 'Escape' || e.keyCode === 27) { dismiss(); return; }
      // Mantener el foco dentro del dialogo.
      if (e.key === 'Tab' || e.keyCode === 9) {
        var focusables = [link];
        if (!close.disabled) { focusables.push(close); }
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    }
    close.addEventListener('click', dismiss);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) { dismiss(); } });
    document.addEventListener('keydown', onKey, true);
    link.focus();
  }

  // ------------------------------------------------------------------
  // 2. Banda de advertencia en banners / tarjetas de casas de apuestas
  // ------------------------------------------------------------------
  function buildBand(m) {
    var band = el('div', 'jr-band');
    band.setAttribute('role', 'note');

    band.appendChild(el('span', 'jr-badge-18', '+18'));

    var body = el('div', 'jr-band-body');
    body.appendChild(el('div', 'jr-band-risk', m.text));

    var sub = el('div', 'jr-band-sub');
    sub.appendChild(document.createTextNode(AGE_TXT + ' · '));
    var link = el('span', 'jr-band-link', JUEGO_SEGURO_TXT);
    link.setAttribute('role', 'link');
    link.tabIndex = 0;
    link.addEventListener('click', openJuegoSeguro);
    link.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.keyCode === 13) { openJuegoSeguro(e); }
    });
    sub.appendChild(link);
    body.appendChild(sub);

    band.appendChild(body);
    return band;
  }

  function addBands() {
    var cards = document.querySelectorAll('.bet-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].querySelector('.jr-band')) { continue; }
      cards[i].classList.add('jr-has-band');
      // Cada tarjeta consecutiva muestra la siguiente formula: reparto equitativo.
      cards[i].appendChild(buildBand(msg(i)));
    }
  }

  // ------------------------------------------------------------------
  // 3. Footer
  // ------------------------------------------------------------------
  function fillFooter() {
    var nodes = document.querySelectorAll('[data-jr-footer] .jr-footer-risk');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = msg(0).text;
    }
  }

  function init() {
    addBands();
    fillFooter();
    showModal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
