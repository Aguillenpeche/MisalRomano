// Se incluye en el HTML inicial. El reloj ya tiene su color antes de cargar React
// y el desvanecimiento del logotipo deja intacta la franja del sistema.
export function fondoInicial({ blanco, claro, noche }) {
  const temas = { blanco, claro, noche };
  const colores = Object.entries(temas).map(([tema, [cielo, papel]]) =>
    'html.' + tema + ' { --cielo:' + cielo + '; --papel-inicial:' + papel +
      '; background-color:var(--cielo) }'
  ).join('\n');
  return `<style data-arranque-esencial>
${colores}
html:is(.blanco,.claro,.noche) :is(#apertura,#marca-inicial) {
  background:linear-gradient(to bottom, var(--cielo) calc(env(safe-area-inset-top,0px) + 14px),
    var(--papel-inicial) calc(env(safe-area-inset-top,0px) + 100px));
}
</style>`;
}
export function arranqueEsencial(temas) {
  return {
    name: 'arranque-esencial',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace('</head>', fondoInicial(temas) + '\n</head>');
      },
    },
  };
}
