// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Reglas de dependencia entre capas (design.md, sección 2).
 * domain          no importa nada fuera de domain.
 * application     no importa infrastructure ni presentation.
 * infrastructure  implementa los puertos de application.
 * presentation    lee snapshots y envía comandos.
 * main.ts         raíz de composición: sin restricciones.
 */
const PLAYCANVAS_IMPORTS = ['playcanvas', 'playcanvas/*'];

const LAYER_IMPORTS_FROM_DOMAIN = [
  {
    group: ['**/application/**', '**/application', '**/infrastructure/**', '**/infrastructure', '**/presentation/**', '**/presentation'],
    message: 'domain no puede importar application, infrastructure ni presentation.',
  },
  {
    group: PLAYCANVAS_IMPORTS,
    message: 'domain no puede importar PlayCanvas.',
  },
];

const LAYER_IMPORTS_FROM_APPLICATION = [
  {
    group: ['**/infrastructure/**', '**/infrastructure', '**/presentation/**', '**/presentation'],
    message: 'application no puede importar infrastructure ni presentation. Usa un puerto en application/ports.',
  },
  {
    group: PLAYCANVAS_IMPORTS,
    message: 'application no puede importar PlayCanvas.',
  },
];

export default tseslint.config(
  {
    ignores: ['dist/', 'node_modules/', 'coverage/'],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: LAYER_IMPORTS_FROM_DOMAIN }],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'domain no lee el reloj. Usa el puerto Clock.' },
        { object: 'Math', property: 'random', message: 'domain no genera aleatoriedad. Usa el RNG con semilla de World.' },
      ],
      'no-restricted-globals': ['error', 'window', 'document'],
    },
  },
  {
    files: ['src/application/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: LAYER_IMPORTS_FROM_APPLICATION }],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    ...tseslint.configs.disableTypeChecked,
  },
);
