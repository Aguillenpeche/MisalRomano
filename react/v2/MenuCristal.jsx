import React, { useLayoutEffect, useRef } from 'react'
import { enlaces } from '../Portada'
import './cristal.css'

// Motor de MenuCristal de Oración mental de pruebas. Los accesos pertenecen al Misal.
function montarCristal(nav, gota, elegir) {
  const botones = [...nav.querySelectorAll('a, button')]
  const reducir = matchMedia('(prefers-reduced-motion: reduce)')
  let actual = Math.max(0, botones.findIndex(b => b.hasAttribute('aria-current')))
  let centros = [], ancho = 0, posicion = 0, destino = 0, velocidad = 0
  let alza = 0, cuadro = 0, anterior = 0, dedo = null

  function cercano(x) {
    return centros.reduce((mejor, centro, i) =>
      Math.abs(centro - x) < Math.abs(centros[mejor] - x) ? i : mejor, 0)
  }

  function pintar() {
    const estiramiento = Math.min(.3, Math.abs(velocidad) / 4800)
    const escala = 1 + alza * .13
    gota.style.transform = 'translate3d(' + (posicion - ancho / 2) + 'px,0,0) scale(' +
      (escala + estiramiento) + ',' + (escala + alza * .05 - estiramiento * .55) + ')'
    gota.style.setProperty('--alza', alza.toFixed(3))
    const bajo = cercano(posicion)
    botones.forEach((boton, i) => boton.classList.toggle('bajo', i === bajo))
  }

  function parar() {
    if (cuadro) cancelAnimationFrame(cuadro)
    cuadro = 0
    posicion = destino
    velocidad = 0
    alza = 0
    pintar()
  }

  function paso(ahora) {
    let dt = Math.min(.05, (ahora - anterior) / 1000)
    anterior = ahora
    const metaAlza = dedo ? 1 : 0
    const fuerza = dedo?.arrastra ? 900 : 330
    const freno = dedo?.arrastra ? 48 : 25
    // Los pasos de cuatro milisegundos conservan el movimiento a 60 y 120 Hz.
    for (; dt > 0; dt -= .004) {
      const h = Math.min(dt, .004)
      velocidad += (fuerza * (destino - posicion) - freno * velocidad) * h
      posicion += velocidad * h
      alza += (metaAlza - alza) * Math.min(1, h * 17)
    }
    if (!dedo && Math.abs(destino - posicion) < .2 && Math.abs(velocidad) < 4 && alza < .01) {
      parar()
      return
    }
    pintar()
    cuadro = requestAnimationFrame(paso)
  }

  function mover() {
    if (reducir.matches) parar()
    else if (!cuadro) {
      anterior = performance.now()
      cuadro = requestAnimationFrame(paso)
    }
  }

  function medir() {
    if (!nav.offsetWidth) return
    if (dedo) {
      if (dedo.ancho === nav.offsetWidth) return
      dedo = null
      nav.classList.remove('tocada')
    }
    centros = botones.map(b => b.offsetLeft + b.offsetWidth / 2)
    ancho = botones[0].offsetWidth
    gota.style.width = ancho + 'px'
    destino = centros[actual]
    parar()
  }

  function seleccionar(indice) {
    if (indice === actual) return
    actual = indice
    if (!centros.length) return
    destino = centros[indice]
    mover()
  }

  function donde(evento) {
    const caja = nav.getBoundingClientRect()
    return (evento.clientX - caja.left) * nav.offsetWidth / caja.width
  }

  function pulsar(evento) {
    if (conModificador(evento)) return
    if (evento.button !== 0 || !evento.isPrimary || dedo || !centros.length) return
    dedo = { id: evento.pointerId, inicio: donde(evento), ancho: nav.offsetWidth, arrastra: false }
    nav.setPointerCapture(evento.pointerId)
    nav.classList.add('tocada')
    destino = centros[cercano(dedo.inicio)]
    mover()
  }

  function arrastrar(evento) {
    if (evento.pointerId !== dedo?.id) return
    const x = donde(evento)
    if (Math.abs(x - dedo.inicio) > 7) dedo.arrastra = true
    if (dedo.arrastra) {
      destino = Math.max(centros[0] - 7, Math.min(centros.at(-1) + 7, x))
      mover()
    }
  }

  function soltar(evento) {
    if (evento.pointerId !== dedo?.id) return
    const caja = nav.getBoundingClientRect()
    const dentro = evento.clientY >= caja.top - 14 && evento.clientY <= caja.bottom + 14
    const vale = evento.type === 'pointerup' && dedo.ancho === nav.offsetWidth && dentro
    const indice = vale ? cercano(dedo.arrastra ? donde(evento) : dedo.inicio) : actual
    dedo = null
    nav.classList.remove('tocada')
    destino = centros[indice]
    mover()
    if (vale) elegir(indice)
  }

  const eventos = { pointerdown: pulsar, pointermove: arrastrar, pointerup: soltar,
    pointercancel: soltar, lostpointercapture: soltar }
  for (const [tipo, fn] of Object.entries(eventos)) nav.addEventListener(tipo, fn)
  reducir.addEventListener('change', mover)
  const observador = new ResizeObserver(medir)
  observador.observe(nav)
  medir()
  return {
    seleccionar,
    desmontar() {
      for (const [tipo, fn] of Object.entries(eventos)) nav.removeEventListener(tipo, fn)
      reducir.removeEventListener('change', mover)
      observador.disconnect()
      cancelAnimationFrame(cuadro)
    },
  }
}

function conModificador(evento) {
  return evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey
}

function MenuCristal({ secciones, seccion, elegir, hoy }) {
  const nav = useRef(null)
  const gota = useRef(null)
  const control = useRef(null)
  const cambio = useRef(elegir)
  useLayoutEffect(() => {
    control.current = montarCristal(nav.current, gota.current, i => cambio.current(secciones[i][0]))
    return () => control.current.desmontar()
  }, [secciones])
  useLayoutEffect(() => {
    cambio.current = elegir
    control.current.seleccionar(Math.max(0, secciones.findIndex(([id]) => id === seccion)))
  }, [elegir, seccion, secciones])

  return (
    <nav ref={nav} className="tabs es-tabs cristal" aria-label="Secciones">
      <span ref={gota} className="gota" aria-hidden="true"/>
      {secciones.map(([id, titulo, trazo]) => {
        const actual = seccion === id ? 'page' : undefined
        const contenido = <>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={trazo}/></svg>
          <span>{titulo}</span>
        </>
        return id === 'calendar' ? (
          <button key={id} type="button" aria-current={actual}
            onClick={evento => { if (!evento.detail) elegir(id) }}>
            {contenido}
          </button>
        ) : (
          <a key={id} href={'#' + id} aria-current={actual} draggable="false" onClick={evento => {
            if (evento.detail && !conModificador(evento)) evento.preventDefault()
            else if (id === 'index' && !conModificador(evento)) hoy()
          }}>
            {contenido}
          </a>
        )
      })}
    </nav>
  )
}

export function NavegacionCristal({ clave, open, hoy }) {
  const seccion = ['index', 'guardados', 'ajustes', 'calendar'].includes(clave)
    ? clave
    : clave === 'lecturas' ? 'index' : 'misal'
  function elegir(id) {
    if (id === 'calendar') {
      open('calendar')
      return
    }
    if (id === 'index') hoy()
    location.hash = '#' + id
  }
  return <MenuCristal secciones={enlaces} seccion={seccion} elegir={elegir} hoy={hoy}/>
}
