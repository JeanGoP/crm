# Guía de entrega: EnMarcha CRM, ERP Multiempresas y Kassa

Esta guía permite continuar los tres proyectos desde otra cuenta de GitHub y Codex, sin copiar el entorno personal del propietario. El CRM y el ERP se auditaron el **11 de diciembre de 2026**; Kassa se comprobó al incorporarlo a la guía. Las referencias indicadas corresponden al momento de cada revisión y **no certifican qué versión está instalada en producción**.

## 1. Qué recibe al clonar y qué no

| Proyecto | GitHub y copia local | Fuera de Git en el equipo del propietario |
| --- | --- | --- |
| [EnMarcha CRM](https://github.com/JeanGoP/crm) | `main` coincide en `b7c3c22`. Incluye código, migraciones, pruebas y el manual HTML interactivo. No había cambios en archivos versionados al iniciar la revisión. | `output/` y `tmp/`: 174 archivos sin seguimiento (PDF, imágenes y tres scripts auxiliares de maquetación/renderizado). `publish/crm-saas-api/`, compilados, dependencias y logs quedan ignorados. |
| [ERP Multiempresas](https://github.com/JeanGoP/ERPmultiempresa) | `main` coincide en `e18d07f`. No había archivos versionados modificados ni archivos nuevos sin seguimiento. | `.env`, bases y respaldos en `database/local/` y `database/backups/`, `outputs/`, `publish/`, `tmp/`, dependencias y compilados ignorados. |
| [Kassa](https://github.com/JeanGoP/Kassa) | `main` coincide en `21311eb0`. Incluye el código, las migraciones, la especificación MCH Posventa v6 y el manual Markdown/Word/PDF. No había archivos versionados modificados ni archivos nuevos sin seguimiento. | `build/`, `publish/`, `TPV.Frontend/dist/`, dependencias y carpetas `bin/` y `obj/`: artefactos ignorados que se pueden regenerar. La configuración real de los servidores no se obtiene al clonar. |

GitHub devolvió solo `main` en los tres repositorios en sus respectivas revisiones. El CRM conserva una rama local `agent/corregir-pdf-cotizacion`: su punta `2b63e85` ya es ancestro de `main`, así que no se pierde esa corrección. La referencia local `origin/agent/corregir-pdf-cotizacion` no demuestra que la rama siga existiendo en GitHub.

**Qué hacer con lo local:** regenerar compilados y dependencias; crear configuración y credenciales nuevas para pruebas. Si hace falta conservar alguno de los tres scripts auxiliares del CRM, revisarlo y documentarlo antes de versionarlo. No copiar carpetas completas, `.env`, respaldos, logs o PDF/capturas sin revisar su contenido. Para pruebas, usar empresas y documentos ficticios. El manual se abre desde [`MANUAL_DEL_SISTEMA.html`](MANUAL_DEL_SISTEMA.html) y no requiere servidor.

## 2. Abrir los proyectos desde su propio Codex

1. El propietario invita al desarrollador a los tres repositorios desde GitHub. El desarrollador acepta con su propia cuenta; no necesita acceso al ChatGPT del propietario. Si alguien más administrará despliegues, autorizarlo por separado.
2. En un directorio de trabajo de su equipo, clonar cada proyecto por separado:

   ```powershell
   git clone https://github.com/JeanGoP/crm.git
   git clone https://github.com/JeanGoP/ERPmultiempresa.git
   git clone https://github.com/JeanGoP/Kassa.git
   ```

3. Iniciar sesión en la [aplicación de escritorio](https://learn.chatgpt.com/docs/app) con su propia cuenta. Abrir `crm`, `ERPmultiempresa` y `Kassa` en chats separados de Codex. Pasar esta guía a cada chat y consultar el README de su proyecto. ERP y Kassa tienen `AGENTS.md` versionados; CRM no lo tenía al corte. Las [instrucciones del repositorio](https://learn.chatgpt.com/docs/agent-configuration/agents-md) dan contexto, pero no son autorización para aplicar migraciones remotas, publicar o usar producción. En Kassa, acordar expresamente cualquier prueba local con el responsable antes de iniciar servidores, según su `AGENTS.md`.
4. Primera instrucción sugerida para copiar en Codex:

   > Recibo este proyecto para continuar su desarrollo. Lee la guía de entrega y el README. Identifica la estructura y el estado de Git, y dime qué necesito para levantarlo con datos ficticios y una base local. No uses credenciales ni bases de producción; no publiques ni apliques migraciones remotas. Para el primer cambio, usa una rama y prepara un PR revisable.

## 3. CRM: levantar y comprobar en local

**Pila:** ASP.NET Core `.NET 8`, EF Core/SQL Server, frontend React/TypeScript/Vite. Instalar SDK compatible con `net8.0`, SQL Server de desarrollo y Node.js (los checks de esta entrega se ejecutaron con Node 20.15). Usar un clon limpio sin configuraciones de servidor copiadas.

En una terminal PowerShell en la raíz, sustituir la conexión por **una base exclusiva de desarrollo**. El ejemplo usa LocalDB en Windows; iniciarlo antes de ejecutar la API. El CRM aplica migraciones EF automáticamente al iniciar, así que comprobar el destino **antes** de `dotnet run`.

```powershell
dotnet restore CrmSaas.sln --configfile NuGet.config
dotnet build CrmSaas.sln

$env:ConnectionStrings__DefaultConnection = 'Server=(localdb)\MSSQLLocalDB;Database=EnMarchaCrmDev;Integrated Security=true;TrustServerCertificate=true'
$env:Jwt__SigningKey = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:Cors__AllowedOrigins__0 = 'http://localhost:5173'
dotnet run --project src/CrmSaas.Api --launch-profile http
```

La generación de la clave del ejemplo requiere PowerShell 7 con .NET moderno. Es una clave efímera local: al cambiarla, las sesiones previas dejan de valer. No ponerla en Git. Si se necesita iniciar sesión desde una base vacía, activar `Seed__Enabled` y asignar `Seed__AdminPassword` de forma segura antes de arrancar la API **solo en ese entorno**. El código crea el usuario de demostración `admin@demo.com`; la contraseña la define quien prepara la base local.

En otra terminal, desde la raíz:

```powershell
Invoke-RestMethod http://localhost:5200/health
Set-Location frontend
npm ci
$env:VITE_API_URL = 'http://localhost:5200'
npm run dev -- --host localhost --port 5173 --strictPort
```

Abrir `http://localhost:5173`. Con los roles de prueba, seguir el caso ficticio del manual: cotizar, iniciar solicitud, confirmar documentación, enviarla a estudio y aprobar en la base de pruebas, **sin mapear ninguna empresa ERP** en la primera validación.

Checks desde la raíz, después de `npm ci` en `frontend`:

```powershell
npm --prefix frontend run build
node tests/credit-phones.cjs
node tests/quote-payments.cjs
dotnet run --project tests/PasswordPolicyChecks
dotnet run --project tests/CreditDocumentChecks
```

En esta revisión pasaron la compilación de la solución, los dos checks Node y las pruebas de contraseñas y documentos. El recorrido con dos bases y roles de prueba queda para la primera entrega del desarrollador. Para cambios al manual: editar el [Markdown fuente](MANUAL_DEL_SISTEMA.md) y ejecutar `node docs/build-manual.mjs` desde la raíz. Si la tarea es del backend, consultar [despliegue IIS](deployment-iis.md); para preparar el frontend, `frontend/` es la carpeta del proyecto. El documento de Netlify es referencia histórica; el propietario indicó que actualmente publica el CRM en Coolify. Confirmar con él el equipo, recurso, rama y comportamiento del auto-deploy antes de publicar.

## 4. ERP: levantar y comprobar en local

**Pila:** frontend en `public/`, servidor local Node (`server.js`), API `.NET 9` (`backend/NexoERP.Api`) y SQL Server. En Windows, instalar SDK .NET 9, Node.js 22 (usado en la configuración versionada del frontend), SQL Server LocalDB y `sqlcmd`.

En una terminal PowerShell desde la raíz, sin copiar el `.env` de producción:

```powershell
npm ci
dotnet build backend/NexoERP.Api/NexoERP.Api.csproj
npm run db:init

$env:ConnectionStrings__NexoErp = 'Server=(localdb)\MSSQLLocalDB;Database=NexoErpDev;Integrated Security=true;TrustServerCertificate=true'
$env:Database__AllowLocalDb = 'true'
$env:Zeus__Enabled = 'false'
npm start
```

`db:init` crea/prepara `NexoErpDev` aplicando los scripts locales. `npm start` arranca también la API y usa los binarios existentes, por eso el build previo es importante. Usar el frontend en `http://127.0.0.1:4173` y comprobar `http://127.0.0.1:5180/api/v1/health` (`status: ok`, `database: connected`, `databaseMode: localdb`). Para entrar al sistema, el propietario debe proveer una empresa y usuario de demostración para **esa** base; no asumir que una instalación limpia trae una cuenta usable.

Ejecutar `npm run check` y `npm test`. En esta revisión pasó `npm run check`; no se ejecutó la suite completa ni se inició el ERP contra una base de datos. **Pendiente:** `npm run api:smoke` tiene expectativas de versión/migraciones antiguas y requiere corrección antes de usarlo como criterio de aprobación. No sustituir esa prueba por una llamada a un servidor real. Revisar `README.md`, `database/` y `docs/` del ERP; los conteos históricos de migraciones en el README no son un indicador de la base desplegada.

## 5. Kassa: levantar y comprobar en local

**Pila:** ASP.NET Core `.NET 9` (`TPV.Web`), EF Core/SQL Server e Identity, y React/TypeScript/Vite (`TPV.Frontend`). Instalar .NET SDK 9, Node.js compatible con Vite 6 y SQL Server de desarrollo o LocalDB. Kassa maneja punto de venta, caja, inventario por sucursal y taller; abrirlo como proyecto separado. Esta entrega no presupone que comparta base o sincronización con el CRM o el ERP.

Una vez autorizada la prueba local, en PowerShell desde la raíz de Kassa:

```powershell
dotnet restore TPV.sln
dotnet build TPV.sln -v:m

$env:ConnectionStrings__DefaultConnection = 'Server=(localdb)\MSSQLLocalDB;Database=KassaDev;Integrated Security=true;TrustServerCertificate=true'
dotnet run --project TPV.Web --launch-profile http
```

Si usa LocalDB, iniciar `MSSQLLocalDB` previamente. **Kassa aplica migraciones al arrancar**: comprobar que la cadena apunta exclusivamente a `KassaDev` u otra base descartable de desarrollo. Para que el seeder cree al administrador inicial, configurar `KASSA_SEED_ADMIN_PASSWORD` fuera de Git antes de arrancar la API; obtener los datos de acceso de prueba por un canal seguro. No ejecutar scripts de limpieza para inicializar una base nueva. Revisar los logs de arranque: que la API escuche no garantiza que las migraciones y el seeder hayan terminado correctamente.

Desde otra terminal, en la raíz de Kassa:

```powershell
Set-Location TPV.Frontend
npm ci
$env:VITE_API_URL = 'http://localhost:5292/api'
npm run dev -- --host localhost --port 5173 --strictPort
```

Abrir `http://localhost:5173`, con la API en `http://localhost:5292/api`. Si el CRM ocupa el puerto 5173, detener primero su frontend. Usar `localhost` en ambos para la prueba de sesión. Con una empresa y sucursal ficticias, comprobar que se puede iniciar sesión y abrir el panel de taller. Para verificar el frontend ejecutar `npm run build` y `npm run lint`. El [contexto de Kassa](https://github.com/JeanGoP/Kassa/blob/21311eb0cfcbbb443d26c7f6a15c7c180551b10d/Documentation/PROJECT_CONTEXT.md) documenta deuda previa de lint. En esta auditoría se verificaron el repositorio y los comandos en la documentación y el código; no se arrancó ni se compiló Kassa.

Antes de modificar ventas, compras, inventario, taller, garantías o reportes, leer `Documentation/specs/Especificacion_API_Posventa_MCH_v6.docx` y `Documentation/MCH_COMPLIANCE_MATRIX.md`. Si cambia un paso visible, mantener sincronizado el manual en `Documentation/Manual/` según el `AGENTS.md`. El repositorio tiene una configuración de Netlify para compilar `TPV.Frontend` y publicar `dist`, y documenta `publish/backend` como destino del paquete del backend; confirmar con el propietario el destino real y si hay auto-deploy. No aplicar migraciones remotas ni publicar en la primera prueba.

## 6. Cómo se conectan CRM y ERP

- En el CRM, **Configuración → Conexión con el ERP** vincula cada empresa CRM con la empresa ERP que recibirá los créditos aprobados. Motocentro fue el piloto. El propietario informó que seleccionó la empresa; esta revisión no comprobó la recepción en producción.
- Al aprobar una solicitud de una empresa vinculada, el CRM encola el envío. El ERP recibe la ficha para **revisión** (`PENDIENTE_REVISION`); no crea factura, asiento, cartera ni movimiento de inventario. El reenvío idéntico no debe crear otra ficha. No se transfieren soportes ni resultados de Datacrédito como parte de ese envío.
- Para depurar en ambiente aislado: en CRM, rutas `GET /api/erp-integration`, `PUT /api/erp-integration/company`, cola `ErpCreditExports` y servicios `ErpLoopback` / `CrmErpTokenService`. En ERP, rutas internas `GET /api/v1/integrations/crm/companies`, `POST /api/v1/integrations/crm/approved-credits` y consulta autorizada `GET /api/v1/companies/{empresaId}/crm-approved-credits`.
- **El código actual prima sobre la guía antigua del piloto.** En estas revisiones, ERP acepta la llamada interna por loopback y verifica el token consultando al CRM (`/api/erp-integration/verify`). CRM firma con su configuración JWT del servidor. Los pasos antiguos de `SharedKey` e interruptores de la integración no representan este código. Para una prueba conjunta hará falta una topología de loopback de pruebas y confirmar las rutas configuradas en el código y el servidor. No usar HTTP público para enviar datos de la solicitud ni relajar las comprobaciones internas para hacer funcionar una prueba local.

## 7. Entrega y primer cambio

- **Propietario:** enviar las tres invitaciones, decidir quién revisará y quién puede desplegar. Si `main` dispara despliegue automático, mantener el primer cambio en rama/PR hasta aprobar la publicación.
- **Desarrollador:** arrancar los tres proyectos de forma independiente, ejecutar los checks y registrar resultados y bloqueos. Luego hacer un cambio pequeño y verificable en un PR; probarlo con datos ficticios. Para ejecutar el caso CRM → ERP de punta a punta, preparar primero un ambiente aislado y confirmar una recepción pendiente de revisión.
- **Operación:** documentar por proyecto el destino de despliegue, la ruta de publicación, versión/commit instalado, responsables, respaldo recuperable y reversión. Validar que los permisos de Coolify, IIS, SQL Server y almacenamiento corresponden al entorno autorizado. Compartir nombres de variables y procedimientos, no sus valores.

La entrega se considera completada cuando el desarrollador puede clonar, levantar y probar los tres proyectos con su propia cuenta, y cuando está acordado quién aprueba y ejecuta cada publicación. Esta revisión no cambió acceso, configuraciones, bases de datos ni despliegues.
