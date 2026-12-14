function required(name: string): string {
  const v = process.env[name]?.trim()
  if (!v) {
    console.error(`Не задана переменная окружения ${name} — см. .env.example`)
    process.exit(1)
  }
  return v
}

export const env = {
  port: Number(process.env.PORT) || 8080,
  supabaseUrl: required('SUPABASE_URL'),
  supabaseAnonKey: required('SUPABASE_ANON_KEY'),
  supabaseServiceKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  /** если задан — входить могут только эти email (через запятую) */
  allowedEmails: (process.env.ALLOWED_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  /** папка со сборкой фронтенда */
  webDir: process.env.WEB_DIR ?? 'dist/web'
}
