/**
 * El laboratorio corre la MISMA imagen en dos modos:
 *   LAB_MODE=vulnerable  -> rutas con el fallo sin corregir (puerto 4000)
 *   LAB_MODE=fixed       -> rutas con la correccion            (puerto 4001)
 *
 * Sin un valor valido el proceso NO arranca: evita exponer el modo vulnerable
 * por accidente.
 */
export type LabMode = 'vulnerable' | 'fixed';

export function getLabMode(): LabMode {
  const mode = process.env.LAB_MODE;
  if (mode !== 'vulnerable' && mode !== 'fixed') {
    throw new Error(
      `LAB_MODE invalido: ${JSON.stringify(mode)}. Use "vulnerable" o "fixed".`,
    );
  }
  return mode;
}

/** `true` cuando el servicio corre la version corregida de cada fallo. */
export function isFixed(): boolean {
  return getLabMode() === 'fixed';
}
