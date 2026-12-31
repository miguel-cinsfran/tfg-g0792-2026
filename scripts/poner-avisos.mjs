#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raizGuion = dirname(fileURLToPath(import.meta.url));
const avisos = resolve(raizGuion, '..', 'assets', 'avisos', 'res');
const porDefecto = resolve(raizGuion, '..', 'android');
const relativo = 'app/src/main/res';
const previo = 'Ejecuta npx cap add android (o npx cap sync android) y vuelve a intentarlo.';

function ponerAvisos(carpeta) {
  if (!existsSync(carpeta)) {
    throw new Error(`No se encontró la carpeta de Android ${carpeta}. ${previo}`);
  }
  if (!existsSync(avisos)) {
    throw new Error(`No se encontró la carpeta de avisos ${avisos}.`);
  }
  let copiados = 0;
  for (const entrada of readdirSync(avisos, { withFileTypes: true })) {
    if (!entrada.isDirectory()) continue;
    const origen = join(avisos, entrada.name);
    const destino = join(carpeta, relativo, entrada.name);
    mkdirSync(destino, { recursive: true });
    for (const archivo of readdirSync(origen)) {
      copyFileSync(join(origen, archivo), join(destino, archivo));
      copiados += 1;
    }
  }
  return copiados;
}

const carpeta = process.argv[2] ? resolve(process.argv[2]) : porDefecto;
try {
  const copiados = ponerAvisos(carpeta);
  console.log(`Avisos colocados: ${copiados} archivos.`);
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
}
