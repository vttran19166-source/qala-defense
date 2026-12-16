/// <reference types="vite/client" />

interface ImportMetaEnv { readonly VITE_TEAM_SERVER?: string }

/** the picture files in public/assets ('assets/units/blaze/blaze_lb.webp', ...), made at build time by tools/asset-list.plugin.ts */
declare module 'virtual:asset-list' { const files: Set<string>; export default files; }
