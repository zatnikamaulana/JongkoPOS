export function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan.'): string {
  if (!(error instanceof Error)) {
    return fallback
  }
  return (
    error.message
      .replace(/^Error invoking remote method '[^']+':\s*/i, '')
      .replace(/^Error:\s*/i, '')
      .trim() || fallback
  )
}
