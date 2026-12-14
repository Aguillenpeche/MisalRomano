// El lector ya está montado. Descontar el tiempo que el logotipo lleva
// visible evita añadir otra espera completa si la descarga ha sido lenta.
export function retirarInicio() {
  const inicio = document.getElementById('inicio');
  const lector = document.getElementById('root');
  if (!inicio || !lector) return;
  lector.inert = true;
  requestAnimationFrame((ahora) => {
    const desde = Number(inicio.dataset.desde ?? ahora);
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fin = () => {
      inicio.remove();
      lector.inert = false;
    };
    const fundido = inicio.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: Math.max(0, 1500 - (ahora - desde)),
      duration: reducido ? 0 : 550,
      easing: 'ease-in-out',
      fill: 'forwards',
    });
    fundido.finished.then(fin, fin);
  });
}
