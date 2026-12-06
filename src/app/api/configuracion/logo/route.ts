import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { adminDesdeToken } from '@/lib/apiAdmin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BUCKET = 'branding'
const MAX_BYTES = 2 * 1024 * 1024 // 2 MB

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const idToken = String(form.get('idToken') || '')
    const archivo = form.get('file')

    const admin = await adminDesdeToken(idToken)
    if (!admin) {
      return NextResponse.json({ error: 'Solo administradores pueden subir el icono.' }, { status: 403 })
    }

    if (!(archivo instanceof File)) {
      return NextResponse.json({ error: 'No se recibió ningún archivo de imagen.' }, { status: 400 })
    }
    if (!archivo.type.startsWith('image/')) {
      return NextResponse.json({ error: 'El archivo debe ser una imagen PNG (recomendado 512x512 px).' }, { status: 400 })
    }
    if (archivo.size > MAX_BYTES) {
      return NextResponse.json({ error: 'La imagen no debe superar 2 MB.' }, { status: 400 })
    }

    const db = sbAdmin()

    // Asegura que el bucket público "branding" exista
    const { data: bucketInfo } = await db.storage.getBucket(BUCKET)
    if (!bucketInfo) {
      const { error: errBucket } = await db.storage.createBucket(BUCKET, {
        public: true,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
        fileSizeLimit: MAX_BYTES,
      })
      if (errBucket && !/already exists/i.test(errBucket.message || '')) {
        return NextResponse.json({ error: `No se pudo crear el bucket "${BUCKET}": ${errBucket.message}` }, { status: 500 })
      }
    }

    const ext = archivo.type === 'image/png' ? 'png' : archivo.type === 'image/webp' ? 'webp' : 'jpg'
    const ruta = `icono-pwa-${Date.now()}.${ext}`
    const buffer = Buffer.from(await archivo.arrayBuffer())

    const { error: errUp } = await db.storage
      .from(BUCKET)
      .upload(ruta, buffer, {
        contentType: archivo.type || 'image/png',
        cacheControl: '3600',
        upsert: true,
      })

    if (errUp) {
      return NextResponse.json({ error: `Error al subir imagen: ${errUp.message}` }, { status: 500 })
    }

    const { data: pub } = db.storage.from(BUCKET).getPublicUrl(ruta)
    const url = pub.publicUrl

    // Guarda la URL pública en configuracion_negocio (id = 1) si la tabla ya existe
    const { error: errDb } = await db
      .from('configuracion_negocio')
      .upsert([{ id: 1, logo_url: url, updated_at: new Date().toISOString() }], { onConflict: 'id' })

    const tablaPendiente = !!errDb && /relation|does not exist|schema cache/i.test(errDb.message || '')

    return NextResponse.json({ ok: true, url, tablaPendiente })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error al subir el icono' }, { status: 500 })
  }
}
