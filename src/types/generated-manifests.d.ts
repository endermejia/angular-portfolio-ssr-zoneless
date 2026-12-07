// The Angular build generates these manifest files next to `server.mjs`.
// They are not available during source compilation, so declare their shape.
declare module '*angular-app-manifest.mjs' {
  const manifest: unknown;
  export default manifest;
}

declare module '*angular-app-engine-manifest.mjs' {
  const manifest: unknown;
  export default manifest;
}
