export const colores = { blanco: '#ffffff', claro: '#faf6ef', noche: '#0e151f' };
export type Fondo = keyof typeof colores;
// «auto» sigue el modo claro u oscuro del iPhone: Blanco de día y Noche cuando el iPhone está oscuro.
export type Preferencia = Fondo | 'auto';

// El tema Azul de las versiones anteriores pasa a Blanco.
export function fondoGuardado(valor: unknown): Preferencia {
  return valor === 'claro' || valor === 'noche' || valor === 'auto' ? valor : 'blanco';
}

export function fondoEfectivo(preferencia: Preferencia, oscuro: boolean): Fondo {
  return preferencia === 'auto' ? (oscuro ? 'noche' : 'blanco') : preferencia;
}
