#!/usr/bin/env node
import { copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raizGuion = dirname(fileURLToPath(import.meta.url));
const actividad = resolve(raizGuion, 'MainActivity.java');
const porDefecto = resolve(raizGuion, '..', 'android');
const relativo = 'app/src/main/java/com/miguelinsfran/calistenia/MainActivity.java';
const previo = 'Ejecuta npx cap add android (o npx cap sync android) y vuelve a intentarlo.';

function ponerActividad(carpeta) {
  const ruta = resolve(carpeta, relativo);
  try {
    copyFileSync(actividad, ruta);
  } catch {
    throw new Error(`No se encontró el destino ${ruta}. ${previo}`);
  }
  return ruta;
}

const carpeta = process.argv[2] ? resolve(process.argv[2]) : porDefecto;
try {
  const ruta = ponerActividad(carpeta);
  console.log(`Actividad colocada: ${ruta}`);
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
}
