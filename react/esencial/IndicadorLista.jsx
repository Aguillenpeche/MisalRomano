import React, { useLayoutEffect, useRef } from 'react'
import { indicadorLista } from './medidaLista.js'
import './lista.css'

// La página es la única superficie desplazable. La marca es solo visual,
// sin capturar el tacto ni modificar la inercia o la posición de lectura.
export function IndicadorLista({ ruta, oculto = false }) {
  const marca = useRef(null)
  useLayoutEffect(() => {
    if (oculto) return
    const barra = marca.current
    const pagina = document.scrollingElement || document.documentElement
    let frame = 0, fin
    function ocultar() {
      clearTimeout(fin)
      cancelAnimationFrame(frame)
      frame = 0
      barra.removeAttribute('data-visible')
    }
    function pintar() {
      frame = 0
      if (document.hidden || document.documentElement.hasAttribute('data-em-teclado') ||
          document.querySelector('dialog[open]')) return ocultar()
      const cabecera = document.querySelector('header')
      const arriba = Math.max(0, cabecera?.getBoundingClientRect().bottom || 0)
      let abajo = pagina.clientHeight
      // Contar solo controles fijos y visibles, incluido el reproductor.
      for (const pie of document.querySelectorAll('footer, nav.tabs, nav.es-mando, nav.es-consulta, #root > nav, .barra-rezo, .vbar, .reproductor')) {
        const rect = pie.getBoundingClientRect()
        if (rect.height && rect.top > arriba && rect.top < abajo &&
            getComputedStyle(pie).position === 'fixed') abajo = rect.top
      }
      const visible = abajo - arriba
      const total = visible + pagina.scrollHeight - pagina.clientHeight
      const medida = indicadorLista(visible, total, pagina.scrollTop)
      if (!medida) return ocultar()
      barra.style.height = medida.alto + 'px'
      barra.style.transform = 'translateY(' + (arriba + medida.inicio) + 'px)'
      barra.setAttribute('data-visible', '')
      clearTimeout(fin)
      fin = setTimeout(ocultar, 600)
    }
    function mover() {
      if (!frame) frame = requestAnimationFrame(pintar)
    }
    window.addEventListener('scroll', mover, { passive: true })
    window.addEventListener('resize', ocultar)
    document.addEventListener('visibilitychange', ocultar)
    return () => {
      window.removeEventListener('scroll', mover)
      window.removeEventListener('resize', ocultar)
      document.removeEventListener('visibilitychange', ocultar)
      ocultar()
    }
  }, [ruta, oculto])
  return <span ref={marca} className="indicador-lista" aria-hidden="true" />
}
