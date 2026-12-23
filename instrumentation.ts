export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (!process.env.R2_ACCOUNT_ID) return console.warn('[captura] R2_* não configurado: agendador desligado');
  if (process.env.CAPTURE_OFF) return console.warn('[captura] CAPTURE_OFF ligado: agendador desligado');
  const { start } = await import('./lib/capture.ts');
  void start(); // não bloqueia o boot se o R2 demorar
}
