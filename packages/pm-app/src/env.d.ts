// pm-app is consumed by both Vite (desktop) and Next (web). The shared
// `@helios/auth` client reads `import.meta.env.VITE_SUPABASE_*`; declare the
// minimal ambient shape so pm-app typechecks standalone without pulling in
// `vite/client` (which isn't a direct dependency of this package).
interface ImportMetaEnv {
  readonly [key: string]: string | undefined;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
