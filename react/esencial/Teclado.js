import './teclado.css'

// Safari mueve la ventana visible al editar aunque la página siga en su sitio.
// Mantener la cabecera en el borde visible incluso mientras se cierra el teclado.
export function adaptarTeclado(marcoFijo = false) {
  const vv = window.visualViewport
  if (!vv) return
  const raiz = document.documentElement
  const selector = 'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=tel],[type=password],[type=number]),[contenteditable=true]'
  let cuadro = 0, revisar = false, sesion = false, altoAnterior = 0
  const escribe = campo => campo?.matches?.(selector) && !campo.readOnly
  function quitar() {
    if (!raiz.hasAttribute('data-em-teclado')) return
    delete raiz.dataset.emTeclado
    if (marcoFijo) delete raiz.dataset.teclado
    for (const nombre of ['--em-desfase','--em-visible','--em-inferior','--em-barra'])
      raiz.style.removeProperty(nombre)
  }
  function ajustar() {
    cuadro = 0
    const campo = document.activeElement
    const editando = escribe(campo)
    if (editando) sesion = true
    const alto = vv.height
    const y = Math.max(0, vv.offsetTop)
    const recorte = Math.max(0, window.innerHeight - alto)
    if (!sesion || !alto || Math.abs(vv.scale - 1) > 0.01 || (y < 0.5 && recorte < 1)) {
      quitar()
      if (!editando) sesion = false
      altoAnterior = 0
      return
    }
    const dialogo = campo?.closest('dialog[open]') || document.querySelector('dialog[open]')
    const cabecera = document.querySelector('header')
    const barra = cabecera?.offsetHeight || 0
    raiz.dataset.emTeclado = marcoFijo ? 'marco' : dialogo ? 'dialogo' : 'pagina'
    if (marcoFijo) raiz.dataset.teclado = 'si'
    raiz.style.setProperty('--em-desfase', y + 'px')
    raiz.style.setProperty('--em-visible', alto + 'px')
    raiz.style.setProperty('--em-inferior', Math.max(0, recorte - y) + 'px')
    raiz.style.setProperty('--em-barra', barra + 'px')

    if (editando && (revisar || !altoAnterior || alto < altoAnterior)) {
      const area = campo.closest('.modal-content') || (marcoFijo ? campo.closest('main') : null)
      const limite = area?.getBoundingClientRect()
      const arriba = limite ? limite.top : y + barra
      const abajo = limite ? limite.bottom : y + alto
      const r = campo.getBoundingClientRect()
      const margen = Math.max(0, Math.min(10, (abajo - arriba - r.height) / 2))
      const cambio = r.top < arriba + margen ? r.top - arriba - margen :
        Math.max(0, r.bottom - abajo + margen)
      // No forzar el desplazamiento del documento desde una ventana ni al leer resultados.
      if (area) area.scrollTop += cambio
      else if (cambio && !dialogo) window.scrollBy(0, cambio)
    }
    revisar = false
    altoAnterior = alto
  }
  function pedir(e) {
    if (e.type === 'focusin' && escribe(e.target)) sesion = true
    if (!sesion && !escribe(document.activeElement)) return
    if (e.type !== 'scroll' && e.type !== 'focusout') revisar = true
    if (!cuadro) cuadro = requestAnimationFrame(ajustar)
  }
  for (const tipo of ['resize','scroll']) vv.addEventListener(tipo, pedir, { passive:true })
  for (const tipo of ['focusin','focusout','visibilitychange']) document.addEventListener(tipo, pedir)
  for (const tipo of ['pageshow','resize','orientationchange']) window.addEventListener(tipo, pedir, { passive:true })
}
