import { useEffect, useRef, useState } from 'react';
import { apple, audio, hasSpeech, type Prefs } from '../modelo';
import { createPlayer, spanishVoices, voiceId, SCREEN_READER } from '../lectura/voz.js';
import { scrollInto } from '../navegacion';
import { Button, Icon, Tool } from './elementos';
import type { Change } from './barras';

export function useVoice(prefs: Prefs, notice: (msg: string) => void, show: () => void) {
  const [preview, setPreview] = useState({ playing: false, error: '' });
  const [screen, setScreen] = useState({ paragraphs: [] as string[], sample: false });
  const [playback, setPlayback] = useState('idle');
  const current = useRef(prefs);
  current.current = prefs;
  const [player] = useState(() =>
    createPlayer({
      continuous: Boolean(apple),
      notice,
      scrollInto,
      preferences: () => current.current,
      currentPage: () => document.querySelector('.pg.on'),
      onState: setPlayback,
      previewStatus: (playing: boolean, error = '') => setPreview({ playing, error }),
      showScreen: (paragraphs: string[], sample = false) => {
        setScreen({ paragraphs, sample });
        show();
      },
    }),
  );
  const conVoz = playback !== 'idle' || preview.playing;
  useEffect(() => {
    if (!conVoz) return;
    window.addEventListener('pagehide', player.stop);
    return () => window.removeEventListener('pagehide', player.stop);
  }, [player, conVoz]);
  useEffect(() => () => player.stop(), [player]);
  return { player, preview, screen, playback };
}
type Voice = ReturnType<typeof useVoice>;
export function VozAvanzada({
  prefs,
  change,
  voice,
  close,
}: {
  prefs: Prefs;
  change: Change;
  voice: Voice;
  close: () => void;
}) {
  const [voices, update] = useState<SpeechSynthesisVoice[]>(() =>
    spanishVoices(window.speechSynthesis),
  );
  useEffect(() => {
    const refresh = () => update(spanishVoices(window.speechSynthesis));
    window.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', refresh);
  }, []);
  const options = new Map<string, string>();
  if (hasSpeech) options.set('', 'Voz del teléfono');
  if (apple) options.set(SCREEN_READER, 'Leer pantalla (' + apple + ')');
  for (const v of voices) options.set(voiceId(v), v.name + ' · ' + v.lang);
  const missing = !!prefs.voice && !options.has(prefs.voice);
  if (missing) options.set(prefs.voice, 'Voz guardada · no disponible');
  const native = prefs.voice === SCREEN_READER;
  return (
    <>
      <label>
        Interlineado
        <select id="interlinea" value={prefs.line} onChange={(e) => change({ line: +e.target.value })}>
          <option value="1.45">Ajustado</option>
          <option value="1.62">Original</option>
          <option value="1.85">Amplio</option>
        </select>
      </label>
      {hasSpeech && (
        <label>
          Velocidad de lectura
          <select
            id="ritmo"
            value={prefs.rate}
            disabled={native}
            onChange={(e) => change({ rate: +e.target.value })}
          >
            <option value="0.8">Pausada</option>
            <option value="1">Normal</option>
            <option value="1.2">Rápida</option>
          </select>
        </label>
      )}
      {audio ? (
        <>
          <label>
            Voz en español
            <select id="voz" value={prefs.voice} onChange={(e) => change({ voice: e.target.value })}>
              {[...options].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {native ? (
            <p className="lead">
              En Ajustes → Accesibilidad → Lectura y voz, activa «Leer pantalla» y selecciona la voz. Al
              abrir el texto, desliza dos dedos desde arriba.
            </p>
          ) : missing ? (
            <p className="lead">
              La voz guardada no está disponible. Espera a que se cargue o elige otra voz.
            </p>
          ) : apple && !prefs.voice ? (
            <p className="lead">
              Si no escuchas la voz de Siri que has elegido, prueba «Leer pantalla» en este menú.
            </p>
          ) : null}
          <p className="lead" role="status">
            {voice.preview.error}
          </p>
          <Button action={voice.player.testVoice} icon={voice.preview.playing ? 'square' : 'volume-2'}>
            {voice.preview.playing
              ? 'Detener prueba'
              : native
                ? 'Probar Leer pantalla'
                : apple
                  ? 'Probar lectura continua'
                  : 'Probar voz'}
          </Button>
        </>
      ) : (
        <p className="lead">El navegador no ofrece lectura en voz alta.</p>
      )}
      <Button style="btn full" icon="check" action={close}>
        Listo
      </Button>
    </>
  );
}
export function Reproductor({ voice }: { voice: Voice }) {
  const { player, playback } = voice;
  if (playback === 'idle') return null;
  const paused = playback === 'paused';
  return (
    <div className="vbar" aria-label="Reproductor de voz" role="group" id="player">
      <Tool icon="skip-back" label="Párrafo anterior" action={() => player.move(-1)} />
      <button
        className="tool"
        data-action="pause"
        aria-label={paused ? 'Reanudar' : 'Pausar'}
        onClick={player.pause}
      >
        <Icon name={paused ? 'play' : 'pause'} />
      </button>
      <Tool icon="skip-forward" label="Párrafo siguiente" action={() => player.move(1)} />
      <Tool icon="square" label="Detener" action={player.stop} />
    </div>
  );
}
