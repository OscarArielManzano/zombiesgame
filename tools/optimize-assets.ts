/**
 * Pipeline de assets (tarea 4.1): lee los .glb de `assets/models`, los limpia y los comprime con
 * meshopt, y los escribe en `public/models` para que Vite los sirva tal cual.
 *
 * Uso: `npm run assets`. Los modelos fuente pueden venir de Blender (exportados a glTF 2.0 por el
 * usuario) o de código. Las texturas KTX2 BC7 quedan fuera hasta tener `toktx` disponible.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const root = resolve(import.meta.dirname, '..');
const sourceDir = join(root, 'assets', 'models');
const outputDir = join(root, 'public', 'models');

async function main(): Promise<void> {
  if (!existsSync(sourceDir)) {
    console.log(`No hay modelos en ${sourceDir}. Nada que procesar.`);
    return;
  }
  const files = readdirSync(sourceDir).filter((name) => name.endsWith('.glb') || name.endsWith('.gltf'));
  if (files.length === 0) {
    console.log(`No hay archivos .glb o .gltf en ${sourceDir}.`);
    return;
  }

  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  mkdirSync(outputDir, { recursive: true });

  for (const file of files) {
    const inputPath = join(sourceDir, file);
    const outputPath = join(outputDir, file.replace(/\.gltf$/, '.glb'));
    const document = await io.read(inputPath);
    await document.transform(dedup(), prune(), quantize());
    document.createExtension(EXTMeshoptCompression).setRequired(true);
    await io.write(outputPath, document);
    console.log(`${file} -> ${outputPath}`);
  }
}

await main();
