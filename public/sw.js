// Recibe las notificaciones push, abre el panel al tocarlas y evita cachear el manifiesto PWA.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

// Nunca cachear /manifest.webmanifest ni /api/configuracion para que la PWA instalada
// reciba siempre el nombre e icono actualizados desde Supabase.
self.addEventListener('fetch', (event) => {
  try {
    const url = new URL(event.request.url)
    if (url.pathname === '/manifest.webmanifest' || url.pathname === '/api/configuracion') {
      event.respondWith(
        fetch(event.request, { cache: 'no-store' }).catch(() => fetch(event.request))
      )
    }
  } catch {
    // Dejar pasar cualquier otra solicitud de forma normal
  }
})

self.addEventListener('push', (event) => {
  let datos = {}
  try {
    datos = event.data ? event.data.json() : {}
  } catch (e) {
    datos = { title: 'Aviso', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(datos.title || 'Aviso', {
      body: datos.body || '',
      icon: datos.icon || '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: datos.url || '/' },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if ('focus' in v) {
          return v.focus().then(() => ('navigate' in v ? v.navigate(url).catch(() => null) : null))
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
