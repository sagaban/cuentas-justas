# Cuentas Justas

PWA para dividir gastos de un evento entre amigos y familias, **sin registrarse**.

1. Alguien crea un evento → se genera un link con ID aleatorio (`/e/Xk3p9…`).
2. Comparte el link. Cada persona lo abre, elige su nombre o se suma (solo o dentro de un **grupo familiar**).
3. Cada uno carga lo que gastó. La app calcula **quién le paga a quién** con la mínima cantidad de transferencias.
4. Al pagar, se marca "pagado" y los saldos se actualizan para todos.

## Stack

- **TanStack Start** en modo SPA (sin SSR): las server functions son la API y Nitro sirve todo.
- **Park UI** (Ark UI + Panda CSS) para los componentes, con modo claro, oscuro y automático.
- **libSQL**: Turso en producción y un archivo SQLite local en desarrollo (`src/server/db.server.ts`).
- PWA: `manifest.webmanifest` y `public/sw.js` (cachea el shell y los assets; los datos van siempre por red y el último estado de cada evento se guarda en el dispositivo).

## Desarrollo

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm typecheck
pnpm build && pnpm start
```

`pnpm install` corre `panda codegen` automáticamente (genera `styled-system/`).

## Modelo

- **Persona**: nombre, grupo familiar opcional y "cuánto consume" (1 adulto, ½ niño, 0 no consume).
- **Grupo familiar**: sus integrantes saldan como una sola unidad (un solo saldo, una transferencia).
- **Gasto**: monto en centavos, quién pagó, y entre quiénes se divide (vacío = todos, incluso los que se sumen después).
- **Pago**: una transferencia ya hecha entre personas.

Los repartos usan el método del mayor resto, así la suma de las partes da exactamente el total (`src/lib/settle.ts`).
Cada cambio es una operación validada con zod y aplicada en una transacción (`src/lib/ops.ts`, `src/server/`).
Los clientes consultan cada 4 s una versión del evento y descargan el documento solo cuando cambió.

## Deploy

Producción: https://cuentas-justas.vercel.app (Vercel + Turso, ambos en plan gratis).

- Turso está conectado al proyecto de Vercel con la integración del Marketplace, que carga `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`.
- `ENABLE_EXPERIMENTAL_COREPACK=1` hace que Vercel use la misma versión de pnpm que el lockfile.
- Para deployar: `pnpm dlx vercel deploy --prod`. Nitro detecta Vercel solo.

Sin `TURSO_DATABASE_URL`, el servidor usa `DATA_DIR/cuentas-justas.sqlite` (por defecto `./data`), así que también corre en cualquier host Node con disco (`pnpm build && pnpm start`).
Las escrituras usan control optimista por versión, así que es seguro con varias instancias.

## Seguridad / privacidad

No hay cuentas: **quien tiene el link puede ver y editar el evento**. El ID tiene unos 70 bits aleatorios, así que no se puede adivinar.
"Quién soy" se guarda solo en el dispositivo (localStorage). No hay rate limiting: si se publica abierto a internet, conviene ponerlo detrás de un proxy que lo haga.
