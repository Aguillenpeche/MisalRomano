// Exclusivo de Misal prueba. La decisión se toma una vez y usa la pantalla
// física en píxeles CSS, no el tamaño de una ventana de iPad o del teclado.
(() => {
  const pagina = document.getElementById('pagina');
  const ua = navigator.userAgent;
  const apple = /iPhone|iPod/.test(ua);
  const tablet = /iPad|Tablet/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua) && /Mobile/.test(ua);
  const lado = Math.min(screen.width, screen.height);
  if (tablet || !(apple || android) || lado >= 600 || window.top !== window) {
    pagina.replaceWith(document.importNode(pagina.content, true));
    return;
  }

  const orientacion = screen.orientation;
  const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (instalada && orientacion?.lock) {
    try { orientacion.lock('portrait-primary').catch(() => {}); } catch {}
  }

  // Mantener un solo lector montado. Los diálogos, las barras fijas y el
  // desplazamiento comparten la misma ventana vertical durante todo el giro.
  const area = document.createElement('div');
  const lector = document.createElement('iframe');
  lector.title = 'Misal Romano';
  lector.allow = 'screen-wake-lock';
  const html = document.documentElement;
  html.style.cssText = 'height:100%;margin:0;overflow:hidden;overscroll-behavior:none';
  document.body.style.cssText = 'height:100%;margin:0;overflow:hidden';
  area.style.cssText = 'position:fixed;overflow:hidden;inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  lector.style.cssText = 'position:absolute;display:block;border:none;left:0;top:0;transform-origin:0 0';
  pagina.replaceWith(area);

  let rotacion = 0;
  let cancelarDeslizamiento;
  function ajustar() {
    const ancho = area.clientWidth;
    const alto = area.clientHeight;
    if (!ancho || !alto) return;
    const angulo = (Number(window.orientation ?? orientacion?.angle ?? 0) + 360) % 360;
    const lateral = ancho > alto && (angulo === 90 || angulo === 270);
    const giro = lateral ? angulo : ancho <= alto && angulo === 180 ? 180 : 0;
    if (rotacion !== giro) cancelarDeslizamiento?.();
    rotacion = giro;
    const css = lector.style;
    // Con el teclado abierto la ventana visible puede ser menor que la de diseño.
    const teclado = !giro && window.visualViewport && lector.contentDocument?.activeElement?.matches('input,textarea');
    const visible = teclado ? Math.min(alto, visualViewport.height) : alto;
    css.width = (lateral ? alto : ancho) + 'px';
    css.height = (lateral ? ancho : visible) + 'px';
    css.top = teclado ? Math.min(alto - visible, Math.max(0, visualViewport.offsetTop)) + 'px' : '0';
    css.transform = giro === 90 ? 'translateY(' + alto + 'px) rotate(-90deg)' :
      giro === 270 ? 'translateX(' + ancho + 'px) rotate(90deg)' :
      giro === 180 ? 'translate(' + ancho + 'px,' + alto + 'px) rotate(180deg)' : 'none';
  }
  // iOS puede entregar el nuevo ángulo y el nuevo tamaño en turnos distintos.
  let espera;
  function cambio() {
    ajustar();
    requestAnimationFrame(ajustar);
    clearTimeout(espera);
    espera = setTimeout(ajustar, 250);
  }
  for (const evento of ['resize', 'orientationchange', 'pageshow']) addEventListener(evento, cambio);
  orientacion?.addEventListener('change', cambio);
  window.visualViewport?.addEventListener('resize', cambio);
  window.visualViewport?.addEventListener('scroll', ajustar);
  new ResizeObserver(ajustar).observe(area);
  document.addEventListener('visibilitychange', cambio);

  // El navegador transforma los puntos táctiles del marco, pero puede seguir
  // desplazando la página en el eje físico de la pantalla. En vertical normal
  // dejamos íntegramente el gesto al sistema.
  function gestos(doc) {
    let inicio, destino, eje, punto, instante, velocidad, animacion;
    function parar() {
      cancelAnimationFrame(animacion);
      inicio = destino = null;
    }
    function superficie(nodo, vertical) {
      for (let n = nodo; n && n !== doc.body; n = n.parentElement) {
        const estilo = doc.defaultView.getComputedStyle(n);
        const desborda = vertical ? n.scrollHeight > n.clientHeight : n.scrollWidth > n.clientWidth;
        if (desborda && /auto|scroll/.test(vertical ? estilo.overflowY : estilo.overflowX)) return n;
        if (n.matches('dialog, [role=dialog], #ajustes')) return null;
      }
      return vertical ? doc.scrollingElement : null;
    }
    doc.addEventListener('touchstart', e => {
      parar();
      if (!rotacion || e.touches.length !== 1 || e.target.closest('input, textarea, select')) return;
      inicio = e.touches[0];
      instante = e.timeStamp;
      velocidad = 0;
    }, { capture: true, passive: true });
    doc.addEventListener('touchmove', e => {
      if (!inicio || !rotacion) return;
      if (e.touches.length !== 1 || !e.cancelable) return parar();
      const dedo = e.touches[0];
      if (!destino) {
        const dx = Math.abs(inicio.clientX - dedo.clientX);
        const dy = Math.abs(inicio.clientY - dedo.clientY);
        if (Math.max(dx, dy) < 4) return;
        destino = superficie(e.target, dy >= dx);
        if (!destino) return parar();
        eje = dy >= dx ? 'scrollTop' : 'scrollLeft';
        punto = dy >= dx ? inicio.clientY : inicio.clientX;
      }
      e.preventDefault();
      const siguiente = eje === 'scrollTop' ? dedo.clientY : dedo.clientX;
      const delta = punto - siguiente;
      destino[eje] += delta;
      velocidad = .4 * velocidad + .6 * delta / Math.max(8, e.timeStamp - instante);
      punto = siguiente;
      instante = e.timeStamp;
    }, { capture: true, passive: false });
    doc.addEventListener('touchend', e => {
      if (!destino || e.timeStamp - instante > 90 || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return parar();
      let anterior = performance.now();
      function continuar(t) {
        if (!destino || !destino.isConnected || Math.abs(velocidad) < .045) return parar();
        const paso = Math.min(34, Math.max(0, t - anterior));
        anterior = t;
        destino[eje] += velocidad * paso;
        velocidad *= Math.exp(-paso / 170);
        animacion = requestAnimationFrame(continuar);
      }
      animacion = requestAnimationFrame(continuar);
    }, { passive: true });
    doc.addEventListener('touchcancel', parar);
    doc.addEventListener('visibilitychange', parar);
    return parar;
  }

  let observador;
  lector.addEventListener('load', () => {
    observador?.disconnect();
    cancelarDeslizamiento?.();
    const doc = lector.contentDocument;
    if (!doc) return;
    if (!doc.getElementById('root')) {
      area.replaceWith(document.importNode(pagina.content, true));
      html.removeAttribute('style');
      document.body.removeAttribute('style');
      return;
    }
    cancelarDeslizamiento = gestos(doc);
    doc.addEventListener('focusin', cambio);
    doc.addEventListener('focusout', cambio);
    const color = doc.querySelector('meta[name=theme-color]');
    const esquema = doc.querySelector('meta[name=color-scheme]');
    function sincronizar() {
      if (color) {
        document.querySelector('meta[name=theme-color]').content = color.content;
        html.style.backgroundColor = color.content;
      }
      if (esquema) document.querySelector('meta[name=color-scheme]').content = esquema.content;
      document.title = doc.title;
    }
    observador = new MutationObserver(sincronizar);
    observador.observe(doc.head, { subtree: true, childList: true, attributes: true, attributeFilter: ['content'] });
    sincronizar();
    cambio();
  });
  ajustar();
  lector.src = './lector.html' + location.search + location.hash;
  area.append(lector);
})();
