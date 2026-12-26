// Reexport the native module. On web, it will be resolved to AlarmModule.web.ts
// and on native platforms to AlarmModule.ts
export { default } from './src/AlarmModule';
export type { Gong } from './src/AlarmModule';
