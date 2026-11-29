# Cuentas Justas

PWA para dividir gastos de un evento entre amigos y familias, **sin registrarse**.

1. Alguien crea un evento → se genera un link con ID aleatorio (`/e/Xk3p9…`).
2. Comparte el link. Cada persona lo abre, elige su nombre o se suma (solo o dentro de un **grupo familiar**).
3. Cada uno carga lo que gastó. La app calcula **quién le paga a quién** con la mínima cantidad de transferencias.
4. Al pagar, se marca "pagado" y los saldos se actualizan para todos.

## Stack

- **TanStack Start** en modo SPA (sin SSR): las server functions son la API y Nitro sirve todo.
- **Park UI** (Ark UI + Panda CSS) para los componentes.
- **SQLite** con `node:sqlite` (viene con Node ≥ 22.13, sin dependencias nativas).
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

Es un servidor Node (`.output/server/index.mjs`). Necesita:

- `PORT` (opcional, por defecto 3000)
- `DATA_DIR`: carpeta **persistente** para la base SQLite (por defecto `./data`)

Funciona en cualquier host con disco persistente y **una sola instancia** (Railway, Fly.io o Render con volumen, un VPS).
No sirve en plataformas serverless sin disco (Vercel, Netlify). Para eso habría que cambiar `src/server/db.server.ts` por Turso, Postgres u otra base.

## Seguridad / privacidad

No hay cuentas: **quien tiene el link puede ver y editar el evento**. El ID tiene unos 70 bits aleatorios, así que no se puede adivinar.
"Quién soy" se guarda solo en el dispositivo (localStorage). No hay rate limiting: si se publica abierto a internet, conviene ponerlo detrás de un proxy que lo haga.
