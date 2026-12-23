# Bolty

App web (PWA) para técnicos de reparación de electrodomésticos: clientes, electrodomésticos y reparaciones desde el móvil, en pocos toques.

**Stack:** React + TypeScript + Vite · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) · Cloudflare Pages.

## Estado actual (fase 7)

- Navegación móvil con barra inferior (y barra lateral en tablet/ordenador).
- Inicio con resumen (pendientes, en curso, finalizadas), últimas reparaciones y acceso rápido a «Nueva reparación».
- Clientes: lista con buscador, ficha (llamar, cómo llegar, equipos, historial) y alta.
- Electrodomésticos: lista con buscador, ficha con historial de reparaciones y alta desde el cliente.
- Reparaciones: filtros por estado, buscador, ficha editable (se guarda al salir de cada campo) y cambio de estado con un toque.
- Nueva reparación en 3 pasos en una sola pantalla (cliente → equipo → problema), creando cliente o equipo sobre la marcha.
- Ajustes: datos de la empresa e IVA por defecto.
- Parte de trabajo en PDF desde cada reparación (datos de la empresa, cliente, equipo, trabajo, importes con IVA y casillas de firma), para compartir por WhatsApp o correo, ver o descargar.
- Presupuestos: conceptos (mano de obra, pieza u otro), IVA editable, estados (borrador, enviado, aceptado, rechazado), PDF para compartir y, al aceptarlo, los importes pasan a la reparación.
- Editar y borrar clientes, electrodomésticos y reparaciones (con confirmación; al borrar un cliente se borran sus equipos, reparaciones y presupuestos).
- Fotos en las reparaciones (cámara o galería), reducidas antes de subir y guardadas en el almacenamiento privado de Supabase.
- Firma del cliente con el dedo, que aparece en el parte de trabajo en PDF.
- Importar clientes, electrodomésticos y reparaciones desde Excel (.xlsx) o CSV: reconoce las columnas, enseña qué se va a añadir, no repite lo que ya existe y se puede deshacer.
- Exportar todos los datos a Excel o CSV (las fotos y firmas no se incluyen).
- Agenda de visitas por día, con cómo llegar, y las de hoy en Inicio.
- WhatsApp con mensajes ya escritos (visita, de camino, pieza, terminada). Los envía el técnico.
- Resguardo de depósito en PDF y aviso de garantía de 3 meses desde la entrega.
- Guardado automático mientras se escribe.
- Trabajo sin cobertura: se puede abrir la app, crear clientes, equipos y reparaciones, rellenar la ficha, hacer fotos, firmar y preparar presupuestos. Los cambios quedan en una cola en el móvil (`src/data/outbox.ts`) y se suben en orden al volver la red. Borrados, ajustes e importaciones necesitan conexión.
- Logo y color propios en los PDF, y botón de ayuda por correo.
- Modo de ejemplo sin cuenta: botón en la entrada o enlace directo `/?ejemplo`. No se mezcla con los datos reales.
- Fotos opcionales en el parte de trabajo en PDF.
- Reparaciones cobradas y por cobrar, con el total pendiente en Inicio.
- PWA instalable (manifest, iconos, service worker).
- Esquema de Supabase multiempresa con RLS, probado.
- Con Supabase configurado: acceso con correo y contraseña, registro, recuperación de contraseña, alta del negocio en el primer acceso y todos los datos guardados en la nube.

Sin Supabase configurado, la app arranca en **modo demo** con datos de prueba guardados en el navegador.

### Próximas ideas

- Lista de piezas por pedir.
- Invitar a otros técnicos a la misma empresa.

## Requisitos

- Node.js 20 o superior.

## Ejecutar en local

```bash
npm install
npm run dev
```

Abre la dirección que aparece (normalmente http://localhost:5173). Para verlo en el móvil dentro de la misma Wi-Fi: `npm run dev -- --host` y abre la IP que te indique.

Otros comandos:

```bash
npm run build     # comprueba TypeScript y genera dist/
npm run preview   # sirve la versión compilada (con service worker)
npm run lint
```

## Configurar Supabase

1. Crea un proyecto gratuito en https://supabase.com.
2. En **SQL Editor**, pega y ejecuta los archivos de `supabase/migrations/` **en orden** (cada uno una vez):
   - `20261216000000_esquema_inicial.sql`
   - `20261222000000_presupuestos.sql`
   - `20261222200000_agenda_y_garantia.sql`
   - `20261222230000_logo_y_color.sql`
   - `20261223010000_cobros.sql`
   - `20261223020000_seguridad.sql`
3. Copia `.env.example` como `.env.local` y rellena:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (la clave **anon/publishable**)

   Están en **Project Settings → API Keys**.
4. En **Authentication → URL Configuration**:
   - **Site URL:** la dirección donde está publicada la app (por ejemplo `https://bolty.guillemcastropijuan.workers.dev`).
   - **Redirect URLs:** añade esa misma dirección y `http://localhost:5173` para desarrollo.

   Así los enlaces de confirmación de cuenta y de recuperar contraseña llevan de vuelta a la app.

> **Nunca** uses la clave `service_role` en la app ni la subas a GitHub. La app solo necesita la clave pública; la seguridad la ponen las políticas RLS de la base de datos.

### Cómo está protegida la información

- Cada tabla con datos privados tiene RLS activado.
- Un usuario solo ve y modifica filas de las empresas a las que pertenece (`company_members`).
- Las claves foráneas compuestas (`company_id`, `id`) impiden mezclar datos de dos empresas, por ejemplo colgar un equipo de un cliente ajeno.
- Las empresas solo se crean con la función `create_company()`, que hace propietario al usuario que la llama.
- Los adjuntos van en un bucket privado con la ruta `<company_id>/<repair_id>/<archivo>`, protegido por las mismas reglas.
- Los números de reparación (`R-2026-0001`) se generan en la base de datos, por empresa y año.

## Desplegar en Cloudflare

El proyecto se publica como sitio estático en Cloudflare Workers (configuración en `wrangler.jsonc`).

1. En Cloudflare: **Workers & Pages → Create → Import a repository** y elige este repo.
2. Build command: `npm run build` · Deploy command: `npx wrangler deploy`.
3. En **Advanced settings → Build variables** añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Tienen que ser variables de **compilación**: Vite las mete en la app al compilar.
4. Cada `git push` a `main` vuelve a desplegar automáticamente.

Cualquier ruta (por ejemplo `/clientes/123`) devuelve `index.html`, así que recargar no da error. Las cabeceras están en `public/_headers`.

## Instalar en el móvil

- **iPhone (Safari):** abre la web → botón Compartir → «Añadir a pantalla de inicio».
- **Android (Chrome):** abre la web → menú ⋮ → «Instalar aplicación».

Se abre a pantalla completa, con su icono y su nombre.

## Estructura

```
src/
  components/   piezas reutilizables (UI, navegación, estados, formularios)
  pages/        una pantalla por archivo
  data/         almacén de datos (modo demo) y datos de prueba
  lib/          utilidades: formato, estados, cliente de Supabase
  types/        tipos de dominio
public/         manifest, service worker, iconos, cabeceras de Cloudflare
supabase/       migraciones SQL
```
