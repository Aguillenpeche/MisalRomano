export function indicadorLista(visible, total, y) {
  const recorrido = visible - 16
  if (recorrido <= 32 || total < visible * 1.5) return null
  const alto = Math.max(32, Math.round(recorrido * visible / total))
  const parte = Math.min(1, Math.max(0, y / (total - visible)))
  return { alto, inicio: 8 + Math.round(parte * (recorrido - alto)) }
}
