#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const porDefecto = resolve(raiz, 'android/app/src/main/AndroidManifest.xml');
const previo = 'Ejecuta npx cap add android (o npx cap sync android) y vuelve a intentarlo.';
const ESPACIO_TOOLS = 'xmlns:tools="http://schemas.android.com/tools"';
const PERMISO_EXACTO = '<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />';

// Capacitor regenera este archivo: se edita como texto para no reordenar
// ni reformatear lo que no tiene que cambiar.
function ajustar(contenido) {
  const aplicacion = contenido.match(/<application(?=[\s/>])[^>]*>/);
  if (!aplicacion) throw new Error(`El manifiesto no tiene <application>. ${previo}`);

  const original = aplicacion[0];
  let apertura = original;
  if (/android:allowBackup\s*=/.test(apertura)) {
    apertura = apertura.replace(/(android:allowBackup\s*=\s*)(["'])[^"']*\2/, '$1"false"');
  } else {
    apertura = apertura.replace(/<application/, '<application android:allowBackup="false"');
  }

  let manifiesto = contenido.replace(original, apertura);
  if (!/xmlns:tools\s*=/.test(manifiesto)) {
    manifiesto = manifiesto.replace(/<manifest(?=[\s/>])[^>]*>/, (aperturaManifest) =>
      aperturaManifest.replace(/>$/, ` ${ESPACIO_TOOLS}>`));
  }
  manifiesto = manifiesto.replace(
    /^[ \t]*<uses-permission(?=[\s/>])[^>]*android:name\s*=\s*"(?:android\.permission\.INTERNET|android\.permission\.SCHEDULE_EXACT_ALARM)"[^>]*>(?:\s*<\/uses-permission>)?[ \t]*(?:\r?\n)?/gm,
    '',
  );
  return manifiesto.replace(/<\/manifest>/, `    ${PERMISO_EXACTO}\n</manifest>`);
}

function ajustarArchivo(ruta) {
  let contenido;
  try {
    contenido = readFileSync(ruta, 'utf8');
  } catch {
    throw new Error(`No se encontró el manifiesto ${ruta}. ${previo}`);
  }
  writeFileSync(ruta, ajustar(contenido));
}

const ruta = process.argv[2] ? resolve(process.argv[2]) : porDefecto;
try {
  ajustarArchivo(ruta);
  console.log(`Manifiesto ajustado: ${ruta}`);
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
}
