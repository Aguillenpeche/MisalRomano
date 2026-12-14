export const colores = { blanco: '#ffffff', claro: '#faf6ef', noche: '#0e151f' };
export type Fondo = keyof typeof colores;

// El tema Azul de las versiones anteriores pasa a Blanco.
export function fondoGuardado(valor: unknown): Fondo {
  return valor === 'claro' || valor === 'noche' ? valor : 'blanco';
}
