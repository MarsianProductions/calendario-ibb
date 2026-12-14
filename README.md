# Calendario IBB · Estudio de Contenido

Aplicación web oscura e interactiva para planificar, grabar, editar y publicar videos y posts en redes sociales con **Supabase Realtime**, control de perfiles sin contraseña y animaciones con **GSAP** + **Confetti**.

## Características principales

- **Tema oscuro juvenil con la paleta oficial del equipo:**
  - `#C069E6` (Orquídea) · `#751D49` (Borgoña) · `#5AE3C6` (Menta) · `#A6B594` (Salvia) · `#6899B2` (Pizarra)
- **Vistas Calendario Mensual y Tablero Kanban** estilo Notion/Trello con arrastrar y soltar (*drag & drop*) para mover tarjetas de fecha o de estado.
- **Animaciones GSAP + Confetti:**
  - Números con animación elástica `pop-in` (`PopNumber`).
  - Explosión de confetti en la paleta oficial al marcar una tarjeta como **Publicado**.
  - *Icon swap* con `scale` y `blur` al alternar estados (`AnimatedIconSwap`).
  - *Success check* con `heavy blur` y `ease appear` + trazado de checkmark al guardar o mover tarjetas (`SuccessCheckOverlay`).
- **Perfiles por usuario único (sin contraseñas) + Visitante automático:**
  - **Admin:** `Marsian Productions` (Mateo) — control total del sistema, usuarios, redes, tarjetas y configuración técnica de Supabase/SQL.
  - **Productor:** `Jefesito` (David) — todos los permisos editoriales y de equipo (crear/editar/eliminar tarjetas, mover fechas, añadir usuarios y activar redes sociales) sin acceso a la sección técnica de SQL/Supabase.
  - **Editores:** `Mishh` (Michelle), `Alexa` (Alexandra), `Solecito` (Sol) — revisar tarjetas, editar título, texto/guion, link a carpeta de Drive, cambiar estados (*Grabando, Editando, Publicado, Cancelado*) y mover tarjetas de fecha.
  - **Visitante:** botón directo *"¿No tienes perfil? entra como visitante"* → acceso en solo lectura como **`Bichito Invasor`**.
- **Bienvenida animada al iniciar sesión:** al ingresar, la pantalla de login desaparece con GSAP, se dispara confetti con la paleta oficial junto a una tarjeta de bienvenida con el nombre del usuario y luego toda la aplicación entra con animación coreografiada.
- **Trazabilidad completa:** cada tarjeta muestra quién la creó y conserva un historial cronológico de quién realizó cada edición, cambio de estado o cambio de fecha.

## Activar la sincronización en vivo con Supabase (1 solo paso)

Tu proyecto de Supabase (`https://mxmzqwgzpngatupzztgw.supabase.co`) ya está conectado en la app. Para crear las tablas y cargar los 5 perfiles iniciales:

1. Abre el **SQL Editor** de tu proyecto en Supabase:
   [Abrir SQL Editor en Supabase](https://supabase.com/dashboard/project/mxmzqwgzpngatupzztgw/sql/new)
2. Copia todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) (también puedes copiarlo con 1 clic desde **Equipo y redes → Supabase & SQL** dentro de la app).
3. Pégalo y presiona **Run**.

¡Listo! Desde ese momento cualquier cambio que haga el equipo se sincroniza en tiempo real.

## Desarrollo local

```bash
npm install
npm run dev
```

## Variables de entorno opcionales

Copia `.env.example` a `.env.local` si algún día cambias de proyecto en Supabase:

```env
VITE_SUPABASE_URL=https://mxmzqwgzpngatupzztgw.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_L9TD5BazUtCFppyqyS6hSw_IAz1x7Cg
```
