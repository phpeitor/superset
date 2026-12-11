/* ================== login.js — Login de Dataset PHPeitor en dos pasos ==================
   Mismo patrón que Odonto360 y Ubuntux, con el paso 1 propio de Dataset:
     · Paso 1: «Mantén presionado para graficar». Mientras se mantiene presionado (mouse, dedo, Espacio o Enter) suben
       las barras y se traza la línea del gráfico (~1,5 s); se encienden las etapas Datos → Consulta → Gráfico. Si se
       suelta antes, el gráfico se vacía. Es una pausa de interfaz, no una barrera de seguridad: la protección real es
       la autenticación de Superset. Se pide una vez por carga de página.
     · Paso 2: POST del formulario de Flask-AppBuilder con fetch. Si la respuesta termina fuera de /login, el ingreso
       fue correcto; si no, se lee el mensaje y el token CSRF nuevo de la página devuelta.
   Personaje Rive (dataset.riv): typingBoolean, loadingBoolean, correct, wrong, jump. Si no carga, el login funciona igual. */
(function () {
  'use strict';
  var raiz = document.getElementById('ds-login');
  if (!raiz) return;

  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var K_USU = 'dataset_usuario', K_TEMA = 'dataset_login_tema';
  var quieto = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var leer = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var guardar = function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  var paso1 = $('ds-paso1'), form = $('ds-form'), user = $('username'), pass = $('password');
  var btn = $('ds-entrar'), err = $('ds-err'), recordar = $('ds-recordar');
  var BTN_HTML = btn.innerHTML;

  /* ================= Tema claro / oscuro ================= */
  $('ds-tema').addEventListener('click', function () {
    var noche = document.documentElement.classList.toggle('ds-noche');
    guardar(K_TEMA, noche ? 'noche' : 'dia');
  });

  /* ================= Personaje Rive ================= */
  var canvas = $('ds-avatar'), vm = null;
  if (window.rive && canvas) {
    try {
      rive.RuntimeLoader.setWasmUrl(raiz.dataset.wasm);
      var avatar = new rive.Rive({
        src: raiz.dataset.riv, canvas: canvas, stateMachines: 'State Machine 1', autoplay: true, autoBind: true,
        layout: new rive.Layout({ fit: rive.Fit.Contain }),
        onLoad: function () { avatar.resizeDrawingSurfaceToCanvas(); vm = avatar.viewModelInstance; }
      });
      var tRes;
      window.addEventListener('resize', function () { clearTimeout(tRes); tRes = setTimeout(function () { avatar.resizeDrawingSurfaceToCanvas(); }, 120); });
    } catch (e) { console.warn('Rive no disponible', e); }
  }
  function setBool(nombre, valor) { var p = vm && vm.boolean(nombre); if (p) p.value = valor; }
  function dispara(nombre) { var p = vm && vm.trigger(nombre); if (p) p.trigger(); }
  if (canvas) canvas.addEventListener('click', function () { dispara('jump'); });

  /* ================= Pasos ================= */
  var paso = 1;
  function irPaso(n) {
    paso = n;
    $('ds-p1').classList.toggle('on', n === 1); $('ds-p1').classList.toggle('hecho', n > 1);
    $('ds-p2').classList.toggle('on', n === 2);
    $('ds-p1').removeAttribute('aria-current'); $('ds-p2').removeAttribute('aria-current');
    $(n === 1 ? 'ds-p1' : 'ds-p2').setAttribute('aria-current', 'step');
    $('ds-num').textContent = '0' + n;
    $('ds-etapa').textContent = n === 1 ? 'Verificación' : 'Ingreso';
    paso1.hidden = n !== 1; form.hidden = n !== 2;
    if (n === 2) {
      $('ds-titulo').textContent = leer(K_USU) ? 'Hola de nuevo' : 'Ingresa a Dataset';
      setTimeout(function () { (user.value ? pass : user).focus(); }, 60);
    }
  }

  /* ================= Paso 1 · escena ================= */
  var esc = $('ds-escena');
  function el(tag, attrs, padre) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    (padre || esc).appendChild(n);
    return n;
  }
  // Tarjeta del gráfico
  var X0 = 104, X1 = 316, Y0 = 26, BASE = 148;
  el('rect', { class: 'ds-tarjeta', x: 88, y: 10, width: 244, height: 166, rx: 14 });
  [58, 88, 118].forEach(function (y) { el('line', { class: 'ds-guia', x1: X0, x2: X1, y1: y, y2: y }); });
  el('line', { class: 'ds-eje', x1: X0, x2: X1, y1: BASE, y2: BASE });
  // Barras: cada una sube en su tramo del avance
  var ALTOS = [44, 70, 56, 92, 78, 112], ANCHO = 22, PASO_X = (X1 - X0 - ANCHO) / (ALTOS.length - 1);
  var barras = ALTOS.map(function (alto, i) {
    var x = X0 + i * PASO_X;
    el('rect', { class: 'ds-barra-fondo', x: x, y: BASE - alto, width: ANCHO, height: alto, rx: 5 });
    return { alto: alto, n: el('rect', { class: 'ds-barra' + (i === ALTOS.length - 1 ? ' ds-barra-acento' : ''), x: x, y: BASE, width: ANCHO, height: 0, rx: 5 }) };
  });
  // Línea de tendencia sobre las barras
  var puntos = ALTOS.map(function (alto, i) { return [X0 + i * PASO_X + ANCHO / 2, BASE - alto - 12]; });
  var linea = el('path', { class: 'ds-linea', d: 'M' + puntos.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L') });
  var LARGO = linea.getTotalLength();
  linea.setAttribute('stroke-dasharray', LARGO.toFixed(1));
  var nodos = puntos.map(function (p) { return el('circle', { class: 'ds-nodo', cx: p[0], cy: p[1], r: 3.4 }); });
  // Porcentaje (izquierda)
  var pct = el('text', { class: 'ds-pct', x: 44, y: 92, 'text-anchor': 'middle' });
  var pctLbl = el('text', { class: 'ds-pct-lbl', x: 44, y: 106, 'text-anchor': 'middle' });
  // Visto bueno al terminar
  el('circle', { class: 'ds-check-bg', cx: 312, cy: 30, r: 14 });
  el('path', { class: 'ds-check', d: 'M305.5 30 l4.6 4.6 l8.8 -9.2' });

  /* ================= Paso 1 · mantener presionado ================= */
  var boton = $('ds-hold'), sub = $('ds-vb-sub'), vivo = $('ds-vivo');
  var etiquetas = [].slice.call(raiz.querySelectorAll('.ds-lbl'));
  var etapas = [].slice.call(raiz.querySelectorAll('.ds-etapas li'));
  var lbl = function (t) { etiquetas.forEach(function (e) { e.textContent = t; }); };
  var DUR_LLENAR = 1500, DUR_VACIAR = 420;
  var totalFilas = 1200 + Math.floor(Math.random() * 8800);
  var fmt = function (n) { return n.toLocaleString('es-PE'); };
  var p = 0, apretado = false, listo = false, ultimo = 0, rafId = 0;

  function pintar() {
    barras.forEach(function (b, i) {
      // cada barra crece en su tramo, con un solape para que suban en cascada
      var t = Math.max(0, Math.min(1, (p * (barras.length + 1.5) - i) / 2.5));
      var h = b.alto * (1 - Math.pow(1 - t, 3));
      b.n.setAttribute('y', (BASE - h).toFixed(2));
      b.n.setAttribute('height', h.toFixed(2));
    });
    var trazo = Math.max(0, Math.min(1, (p - 0.3) / 0.7));
    linea.setAttribute('stroke-dashoffset', (LARGO * (1 - trazo)).toFixed(1));
    nodos.forEach(function (n, i) { n.classList.toggle('on', trazo > 0 && trazo >= i / (nodos.length - 1) - 0.001); });
    pct.textContent = Math.round(p * 100) + ' %';
    pctLbl.textContent = listo ? fmt(totalFilas) + ' filas' : p > 0 ? fmt(Math.round(p * totalFilas)) + ' filas' : 'sin datos';
    boton.style.setProperty('--p', p.toFixed(3));
    etapas.forEach(function (e, i) { e.classList.toggle('on', i === 0 ? p > 0.02 : p >= i / 3); });   // Datos al empezar, Consulta al 33 %, Gráfico al 67 %
  }

  function cuadro(ahora) {
    var dt = ultimo ? Math.min(64, ahora - ultimo) : 16; ultimo = ahora;
    if (!listo) {
      p = apretado ? Math.min(1, p + dt / DUR_LLENAR) : Math.max(0, p - dt / DUR_VACIAR);
      if (p >= 1) completar();
    }
    pintar();
    if ((apretado || p > 0) && !listo && paso === 1) rafId = requestAnimationFrame(cuadro);
    else { rafId = 0; ultimo = 0; }
  }
  function arrancar() { if (!rafId) { ultimo = 0; rafId = requestAnimationFrame(cuadro); } }

  function presionar() {
    if (listo || apretado) return;
    apretado = true;
    paso1.classList.remove('ds-fallo');
    boton.classList.add('apretado');
    lbl('Graficando… no sueltes');
    sub.textContent = 'Consultando los datos…';
    setBool('typingBoolean', true);
    arrancar();
  }
  function soltar() {
    if (!apretado) return;
    apretado = false;
    boton.classList.remove('apretado');
    if (listo) return;
    setBool('typingBoolean', false);
    lbl('Mantén presionado para graficar');
    if (p > 0.04) {
      sub.textContent = 'Consulta interrumpida, intenta de nuevo.';
      vivo.textContent = 'Consulta interrumpida al ' + Math.round(p * 100) + ' por ciento. Mantén presionado hasta llegar al cien.';
      paso1.classList.remove('ds-fallo'); void paso1.offsetWidth; paso1.classList.add('ds-fallo');
    } else {
      sub.textContent = 'Arma el gráfico para continuar.';
    }
    arrancar();
  }
  function completar() {
    listo = true; apretado = false; p = 1;
    boton.classList.remove('apretado'); boton.disabled = true;
    paso1.classList.remove('ds-fallo'); paso1.classList.add('ds-listo');
    lbl('Gráfico listo');
    sub.textContent = '✔ ' + fmt(totalFilas) + ' filas graficadas';
    vivo.textContent = 'Verificación completa. Ya puedes ingresar tu usuario y tu contraseña.';
    setBool('typingBoolean', false);
    dispara('jump');
    setTimeout(function () { irPaso(2); }, quieto() ? 350 : 1100);
  }

  boton.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    try { boton.setPointerCapture(e.pointerId); } catch (_) {}
    boton.focus({ preventScroll: true });
    presionar();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(function (ev) { boton.addEventListener(ev, soltar); });
  boton.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) presionar(); }
  });
  boton.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); soltar(); } });
  boton.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) soltar(); });

  pintar();

  /* ================= Paso 2 · formulario ================= */
  var guardado = leer(K_USU);
  if (guardado && !user.value) { user.value = guardado; recordar.checked = true; }

  var tTecleo = null;
  [user, pass].forEach(function (campo) {
    campo.addEventListener('input', function () {
      limpiarError();
      setBool('typingBoolean', true);
      clearTimeout(tTecleo);
      tTecleo = setTimeout(function () { setBool('typingBoolean', false); }, 900);
    });
    campo.addEventListener('blur', function () { setBool('typingBoolean', false); });
  });

  $('ds-ojo').addEventListener('click', function () {
    var ver = pass.type === 'password';
    pass.type = ver ? 'text' : 'password';
    this.setAttribute('aria-pressed', String(ver));
    this.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
    this.innerHTML = ver
      ? '<svg viewBox="0 0 24 24"><path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  });
  var mayus = function (e) { if (e.getModifierState) $('ds-mayus').hidden = !e.getModifierState('CapsLock'); };
  pass.addEventListener('keydown', mayus); pass.addEventListener('keyup', mayus);
  pass.addEventListener('blur', function () { $('ds-mayus').hidden = true; });

  var sacudir = 0;
  function mostrarError(msg) {
    err.textContent = msg; err.classList.add('show');
    pass.setAttribute('aria-invalid', 'true');
    form.classList.remove('ds-sacude-0', 'ds-sacude-1'); void form.offsetWidth;
    form.classList.add('ds-sacude-' + (sacudir++ % 2));
  }
  function limpiarError() {
    err.classList.remove('show'); err.textContent = '';
    pass.removeAttribute('aria-invalid'); user.removeAttribute('aria-invalid');
  }
  function enviando(on) {
    btn.disabled = on; user.readOnly = pass.readOnly = on;
    btn.innerHTML = on ? '<span class="ds-spin" aria-hidden="true"></span> Ingresando…' : BTN_HTML;
  }

  form.addEventListener('submit', function (e) {
    var usuario = user.value.trim();
    if (!usuario || !pass.value) {
      e.preventDefault();
      if (!usuario) user.setAttribute('aria-invalid', 'true');
      mostrarError('Ingresa tu usuario y tu contraseña.');
      dispara('wrong');
      (usuario ? pass : user).focus();
      return;
    }
    guardar(K_USU, recordar.checked ? usuario : null);
    if (!window.fetch) return;   // navegador antiguo: envío normal
    e.preventDefault();
    limpiarError();
    var datos = new FormData(form);
    enviando(true);
    clearTimeout(tTecleo);
    setBool('typingBoolean', false);
    setBool('loadingBoolean', true);

    var pedido = fetch(window.location.href, { method: 'POST', body: datos, credentials: 'same-origin', redirect: 'follow' });
    // el «cargando» se ve al menos 700 ms aunque el servidor responda antes
    Promise.all([pedido, espera(700)]).then(function (res) {
      var respuesta = res[0];
      setBool('loadingBoolean', false);
      if (new URL(respuesta.url).pathname.indexOf('/login') !== 0) {
        dispara('correct');
        $('ds-titulo').textContent = '¡Bienvenido!';
        $('ds-sub').textContent = 'Abriendo Dataset…';
        btn.classList.add('ok'); btn.innerHTML = 'Listo';
        return espera(quieto() ? 300 : 1200).then(function () { window.location.href = respuesta.url; });
      }
      return respuesta.text().then(function (html) {
        var pagina = new DOMParser().parseFromString(html, 'text/html');
        var avisos = pagina.querySelectorAll('[data-ds-flash], #alert-container .alert');
        var aviso = avisos[avisos.length - 1];
        // el token CSRF puede renovarse en cada respuesta
        var token = pagina.querySelector('input[name=csrf_token]'), actual = form.querySelector('input[name=csrf_token]');
        if (token && actual) actual.value = token.value;
        enviando(false);
        dispara('wrong');
        mostrarError(aviso ? aviso.textContent.replace('×', '').trim() : raiz.dataset.error);
        pass.focus(); pass.select();
      });
    }).catch(function () {
      setBool('loadingBoolean', false);
      form.submit();   // si falla la red, envío normal
    });
  });

  // Si el servidor devolvió la página con un mensaje (envío normal fallido), se va directo al formulario.
  if (err.classList.contains('show')) irPaso(2);

  window.loginDataset = { irPaso: irPaso };
})();
