
/*************************************************
 * POSADA PERRONA TV 2026
 * SERVICE WORKER V2.0.0
 *************************************************/

"use strict";

const VERSION = "2.0.0";

const PREFIJO_CACHE = "posada-perrona-tv-";

const CACHE = PREFIJO_CACHE + VERSION;

const BASE = self.registration.scope;


/*************************************************
 * RECURSOS ESTATICOS
 *************************************************/

const ARCHIVOS = [

  "./offline.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"

].map(archivo => new URL(archivo, BASE).href);

const PAGINA_OFFLINE = new URL(
  "./offline.html",
  BASE
).href;


/*************************************************
 * INSTALACION
 *************************************************/

self.addEventListener("install", evento => {

  evento.waitUntil(

    (async () => {

      const cache = await caches.open(CACHE);

      await cache.addAll(

        ARCHIVOS.map(url => new Request(url, {
          cache: "reload"
        }))

      );

      await self.skipWaiting();

    })()

  );

});


/*************************************************
 * ACTIVACION Y LIMPIEZA
 *************************************************/

self.addEventListener("activate", evento => {

  evento.waitUntil(

    (async () => {

      const nombres = await caches.keys();

      await Promise.all(

        nombres

          .filter(nombre =>

            nombre.startsWith(PREFIJO_CACHE) &&
            nombre !== CACHE

          )

          .map(nombre => caches.delete(nombre))

      );

      await self.clients.claim();

    })()

  );

});


/*************************************************
 * NAVEGACION
 *
 * Siempre prioriza la version publicada.
 * No almacena las paginas privadas.
 *************************************************/

async function navegar(request) {

  try {

    return await fetch(request, {
      cache: "no-cache"
    });

  } catch {

    const cache = await caches.open(CACHE);

    const offline = await cache.match(
      PAGINA_OFFLINE
    );

    if (offline) {

      return offline;

    }

    return new Response(

      "Posada Perrona TV: Sin conexion a internet.",

      {
        status: 503,

        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }

    );

  }

}


/*************************************************
 * RECURSOS ESTATICOS
 *
 * Network First
 *************************************************/

async function obtenerRecurso(request) {

  const cache = await caches.open(CACHE);

  try {

    const respuesta = await fetch(request, {
      cache: "no-cache"
    });

    if (

      respuesta.ok &&
      respuesta.type === "basic" &&
      !respuesta.redirected

    ) {

      try {

        await cache.put(
          request,
          respuesta.clone()
        );

      } catch {

        // La aplicacion puede continuar sin cache.

      }

    }

    return respuesta;

  } catch {

    const guardado = await cache.match(request);

    if (guardado) {

      return guardado;

    }

    return new Response(

      "Recurso no disponible",

      { status: 503 }

    );

  }

}


/*************************************************
 * INTERCEPTAR SOLICITUDES
 *************************************************/

self.addEventListener("fetch", evento => {

  const request = evento.request;

  const url = new URL(request.url);

  // No interceptar POST ni otras escrituras.

  if (request.method !== "GET") {

    return;

  }

  // No interceptar servicios externos.

  if (url.origin !== self.location.origin) {

    return;

  }

  // Limitar el Service Worker a nuestro proyecto.

  if (!url.href.startsWith(BASE)) {

    return;

  }

  // No interceptar solicitudes autenticadas.

  if (request.headers.has("Authorization")) {

    return;

  }

  // Navegacion: red primero, pantalla offline
  // cuando no sea posible cargar la pagina.

  if (request.mode === "navigate") {

    evento.respondWith(

      navegar(request)

    );

    return;

  }

  // Solo almacenar recursos autorizados.

  if (ARCHIVOS.includes(url.href)) {

    evento.respondWith(

      obtenerRecurso(request)

    );

  }

});
