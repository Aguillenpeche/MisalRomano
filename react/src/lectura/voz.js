import { $, $$, el, plain } from './utilidades.js';
export const SCREEN_READER = 'misal:leer-pantalla';
export const voiceId = (v) => v.voiceURI || 'nombre:' + v.lang + ':' + v.name;
export const spanishVoices = (synth) =>
  (synth?.getVoices() || []).filter((v) => /^es(?:[-_]|$)/i.test(v.lang));

// Se elige una sola vez. Si el usuario dejó la voz del teléfono, nunca
// asignamos utterance.voice, ni siquiera al llegar la lista de voces.
export function speechSession(synth, id, Utterance) {
  const selected = id ? spanishVoices(synth).find((v) => voiceId(v) === id) : null;
  if (id && !selected) return null;
  return (text, rate) => {
    const sentence = new Utterance(text);
    sentence.lang = selected?.lang || 'es-ES';
    if (selected) sentence.voice = selected;
    sentence.rate = rate;
    return sentence;
  };
}
const missingVoice = 'La voz elegida no está disponible. Revisa Aa → Interlineado y voz.';
const sample = ['El Señor esté con vosotros.', 'Y con tu espíritu.'];

export function createPlayer({
  notice,
  scrollInto,
  currentPage,
  preferences,
  showScreen,
  previewStatus,
  onState,
  continuous = false,
}) {
  // Un Misal que solo se consulta no debe abrir una sesión de voz.
  let synth;
  const disponible = () => {
    synth ??= window.speechSynthesis;
    return Boolean(synth && window.SpeechSynthesisUtterance);
  };
  let voice = null,
    preview = null;
  // La cancelación puede terminar después de que cancel() haya vuelto.
  // Durante ese intervalo solo interesa el último destino que se haya pulsado.
  let espera = null;
  let siguiente = null;
  let arranque = null;
  let controlPausa = null;
  function trasCancelar(accion) {
    if (espera !== null) siguiente = accion;
    else accion();
  }
  function margen(ms = 160) {
    clearTimeout(espera);
    espera = setTimeout(() => {
      espera = null;
      const accion = siguiente;
      siguiente = null;
      accion?.();
    }, ms);
  }
  function cancelar() {
    margen();
    synth.cancel();
  }
  function soltarFrase() {
    clearTimeout(controlPausa);
    clearTimeout(arranque);
    siguiente = null;
    const pendiente = voice.current;
    voice.current = null;
    if (pendiente) cancelar();
  }
  function stopVoice() {
    stopPreview();
    if (!voice) return;
    soltarFrase();
    voice = null;
    $('.speaking', currentPage() || document)?.classList.remove('speaking');
    onState('idle');
  }
  // Una lectura completa puede ocupar miles de caracteres. Dividir por
  // pausas naturales, conservando el nodo para navegar por párrafos.
  function chunks(text) {
    const parts = [];
    const limite = continuous ? 260 : 165;
    let rest = text;
    while (rest.length > limite) {
      const piece = rest.slice(0, limite);
      let split = Math.max(...['. ', '? ', '! ', '; ', ': '].map((p) => piece.lastIndexOf(p)));
      if (split < 50) split = piece.lastIndexOf(', ');
      if (split < 50) split = piece.lastIndexOf(' ');
      if (split < 1) split = limite - 1;
      parts.push(rest.slice(0, split + 1).trim());
      rest = rest.slice(split + 1).trim();
    }
    if (rest) parts.push(rest);
    return parts;
  }
  function voiceControls() {
    if (voice) onState(voice.paused ? 'paused' : 'playing');
  }
  function markParagraph(node) {
    if (!node.classList.contains('speaking')) {
      $('.speaking', currentPage())?.classList.remove('speaking');
      node.classList.add('speaking');
      const box = node.getBoundingClientRect();
      if (box.top < el('barra').offsetHeight + 61 || box.bottom > innerHeight - 172)
        scrollInto(node, false);
    }
  }

  function speakNext(reintento = false) {
    const state = voice;
    if (!state || state.paused) return;
    if (!state.queue[state.pos]) return stopVoice();
    trasCancelar(() => {
      if (voice !== state || state.paused || state.current) return;
      const { node, phrase } = state.queue[state.pos];
      markParagraph(node);
      const sentence = state.sentence(phrase, preferences().rate);
      state.current = sentence;
      let iniciada = false;
      const vigente = () => voice === state && state.current === sentence;
      const inicio = () => {
        if (!vigente()) return;
        iniciada = true;
        clearTimeout(arranque);
      };
      sentence.onstart = inicio;
      sentence.onboundary = inicio;
      sentence.onend = () => {
        if (!vigente()) return;
        clearTimeout(arranque);
        state.current = null;
        if (state.paused) return;
        state.pos++;
        // Dejar que el motor termine de liberar la frase. Si se llama a
        // speak() dentro de onend, la siguiente puede quedarse sin controles.
        if (state.queue[state.pos]) margen(40);
        speakNext();
      };
      function fallo(error, sinRespuesta = false) {
        if (!vigente()) return;
        clearTimeout(arranque);
        state.current = null;
        if (sinRespuesta) cancelar();
        if (state.paused) return;
        // Un fallo de arranque no debe dejar la barra marcando una lectura
        // silenciosa. No repetir una frase que el oyente ya estaba oyendo.
        if (!iniciada && !reintento && error !== 'not-allowed') {
          if (!sinRespuesta) margen();
          state.sentence = speechSession(synth, '', window.SpeechSynthesisUtterance);
          speakNext(true);
          return;
        }
        stopVoice();
        notice(continuous
          ? 'No se pudo iniciar la voz. En Aa → Interlineado y voz puedes elegir «Leer pantalla».'
          : 'No se pudo leer. Comprueba las voces en español del dispositivo.');
      }
      sentence.onerror = (e) => fallo(e?.error);
      arranque = setTimeout(() => {
        if (!iniciada && !state.paused && (continuous || !synth.speaking)) fallo('', true);
      }, 3500);
      try {
        if (synth.paused) synth.resume();
        synth.speak(sentence);
      } catch {
        fallo();
      }
    });
  }
  function startVoice(section) {
    if (voice && !section) {
      stopVoice();
      return;
    }
    stopVoice();
    const page = currentPage();
    const destino = section ? el(section) : page;
    if (!destino) return;
    // «Escuchar desde aquí» señala el comienzo, no el límite de la lectura.
    const scope = destino.closest('#lect') || destino.querySelector('#lect') || destino;
    const nodes = $$('h2,p.tx,p.vr,.bul li,p.cita,p.psub', scope).filter(
      (n) => n.getClientRects().length,
    );
    const next = section
      ? nodes.findIndex((n) => destino.contains(n))
      : nodes.findIndex((n) => n.getBoundingClientRect().bottom >= el('barra').offsetHeight + 75);
    const content = nodes.map((node) => ({
      node,
      text: plain(node.innerText || node.textContent),
    }));
    const selected = preferences().voice;
    if (selected === SCREEN_READER) {
      const paragraphs = content
        .slice(Math.max(0, next))
        .map((item) => item.text)
        .filter(Boolean);
      if (!paragraphs.length) return notice('No hay texto para leer.');
      return showScreen(paragraphs);
    }
    if (!disponible()) {
      notice('Este navegador no dispone de lectura en voz alta.');
      return;
    }
    let sentence = speechSession(synth, selected, window.SpeechSynthesisUtterance);
    if (!sentence) {
      // La lista de voces puede estar vacía en el primer toque. La lectura
      // comienza dentro de ese gesto sin modificar la preferencia guardada.
      sentence = speechSession(synth, '', window.SpeechSynthesisUtterance);
      notice('La voz guardada no está disponible. Se usará la voz del teléfono en español.');
    }
    const queue = content.flatMap(({ node, text }) =>
      chunks(text).map((phrase) => ({ node, phrase })),
    );
    if (!queue.length) return notice('No hay texto para leer.');
    const start = queue.findIndex((i) => i.node === nodes[next]);
    voice = {
      queue,
      pos: Math.max(0, start),
      current: null,
      paused: false,
      sentence,
    };
    voiceControls();
    speakNext();
  }
  // La prueba usa la misma forma de reproducción que la lectura.
  // Los eventos tardíos de una prueba cancelada no pueden reactivar el audio.
  function stopPreview() {
    if (!preview) return;
    const enviada = !siguiente;
    preview = null;
    siguiente = null;
    if (enviada) cancelar();
    previewStatus(false);
  }
  function testVoice() {
    if (preview) return stopPreview();
    if (voice && !voice.paused) pauseVoice();
    if (voice?.current) {
      // No reanudar por accidente la lectura pausada al probar otra voz.
      soltarFrase();
    }
    const selected = preferences().voice;
    if (selected === SCREEN_READER) return showScreen(sample, true);
    if (!disponible()) return previewStatus(false, missingVoice);
    const sentence = speechSession(synth, selected, window.SpeechSynthesisUtterance);
    if (!sentence) return previewStatus(false, missingVoice);
    const parts = continuous ? [sample.join(' ')] : sample;
    function play(index) {
      if (index === parts.length) {
        preview = null;
        previewStatus(false);
        return;
      }
      const part = sentence(parts[index], preferences().rate);
      preview = part;
      part.onend = () => {
        if (preview !== part) return;
        if (parts[index + 1]) margen(40);
        play(index + 1);
      };
      part.onerror = () => {
        if (preview !== part) return;
        preview = null;
        previewStatus(false, 'No se ha podido reproducir esta voz.');
      };
      trasCancelar(() => {
        if (preview !== part) return;
        try {
          if (synth.paused) synth.resume();
          synth.speak(part);
        } catch {
          part.onerror();
        }
      });
    }
    previewStatus(true);
    play(0);
  }

  function moveVoice(n) {
    stopPreview();
    if (!voice || (n !== -1 && n !== 1)) return;
    const { queue, pos } = voice;
    let j = pos;
    while (queue[j]?.node === queue[pos].node) j += n;
    // Al llegar al último párrafo no hay que interrumpir lo que aún suena.
    if (j >= queue.length) return;
    j = Math.max(0, j);
    while (j > 0 && queue[j - 1].node === queue[j].node) j--;
    soltarFrase();
    voice.pos = j;
    voice.paused = false;
    voiceControls();
    speakNext();
  }
  function pauseVoice() {
    stopPreview();
    if (!voice) return;
    clearTimeout(controlPausa);
    const state = voice;
    const frase = state.current;
    state.paused = !state.paused;
    if (state.paused) {
      if (continuous && frase && typeof synth.pause === 'function') {
        synth.pause();
        // Algunos motores ignoran pause() al cambiar de frase. Si no se
        // confirma la pausa, cortar solo este fragmento y conservar el sitio.
        controlPausa = setTimeout(() => {
          if (voice === state && state.current === frase && state.paused && !synth.paused)
            soltarFrase();
        }, 220);
      } else soltarFrase();
    } else if (frase) {
      synth.resume();
      controlPausa = setTimeout(() => {
        if (voice !== state || state.current !== frase || state.paused) return;
        if (synth.paused || (synth.speaking === false && !synth.pending)) {
          soltarFrase();
          speakNext();
        }
      }, 360);
    } else speakNext();
    voiceControls();
  }

  return {
    stop: stopVoice,
    testVoice,
    stopPreview,
    play: startVoice,
    pause: pauseVoice,
    move: moveVoice,
    active: () => Boolean(voice),
    busy: () => Boolean(voice || preview),
  };
}
