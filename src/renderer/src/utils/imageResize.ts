const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp'])
const MAX_WIDTH_PX = 320
const MAX_DATA_URL_LENGTH = 400_000 // ~295KB base64 payload

export async function resizeLogoFileToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Format file harus PNG, JPG, atau WEBP.')
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Gagal membaca file gambar.'))
      }
    }
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.readAsDataURL(file)
  })

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'))
    image.src = rawDataUrl
  })

  const scale = img.width > MAX_WIDTH_PX ? MAX_WIDTH_PX / img.width : 1
  const targetWidth = Math.max(1, Math.round(img.width * scale))
  const targetHeight = Math.max(1, Math.round(img.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetWidth
  canvas.height = targetHeight

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas tidak tersedia untuk memproses gambar.')
  }
  ctx.clearRect(0, 0, targetWidth, targetHeight)
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

  // Pertahankan PNG terlebih dahulu jika format asal PNG agar transparansi tetap rapi
  if (file.type === 'image/png') {
    const pngDataUrl = canvas.toDataURL('image/png')
    if (pngDataUrl.length <= MAX_DATA_URL_LENGTH) {
      return pngDataUrl
    }
  }

  const qualities = [0.9, 0.78, 0.65, 0.5]
  for (const quality of qualities) {
    const webpDataUrl = canvas.toDataURL('image/webp', quality)
    if (webpDataUrl.startsWith('data:image/webp') && webpDataUrl.length <= MAX_DATA_URL_LENGTH) {
      return webpDataUrl
    }
  }

  for (const quality of qualities) {
    const jpegDataUrl = canvas.toDataURL('image/jpeg', quality)
    if (jpegDataUrl.length <= MAX_DATA_URL_LENGTH) {
      return jpegDataUrl
    }
  }

  throw new Error('Ukuran logo setelah dikompresi masih melebihi 300KB. Pilih gambar lain.')
}
