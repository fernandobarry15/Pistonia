# Pistonia TPS 3.1 — Sistema de taller mecánico

Prototipo web interactivo académico basado en los diagramas UML entregados. Rediseñado en amarillo, blanco y negro según el boceto de Pistonia. Las imágenes UML no aparecen en el sistema ni se incluyen en la versión 3.1; la trazabilidad se conserva como archivo técnico externo a la interfaz. El código se presenta con sangría de cuatro espacios. Incluye reportes CSV, historial con kilometraje de cada servicio y selección de cuentas por perfil. Implementado con HTML5, CSS3 y JavaScript modular, sin frameworks ni dependencias externas. Interfaz responsive y almacenamiento local (`localStorage`). Moneda: bolivianos (Bs).

## Ejecutar en Visual Studio Code

1. Descomprime el ZIP y abre la carpeta `pistonia-v3.1` en VS Code.
2. Instala la extensión **Live Server** si todavía no la tienes.
3. Abre `index.html` con **Open with Live Server**. También puedes ejecutar `python -m http.server 8000` desde la carpeta y abrir `http://localhost:8000`.
4. En la pantalla inicial, elige Administrador, Cliente, Mecánico o Proveedor y una cuenta de ejemplo cuando corresponda. Usa el selector superior o Cambiar de perfil / Salir para alternar. Los perfiles de demostración no requieren contraseña; las cuentas personales del cliente sí.

Se conserva la clave `pistonia-tps-v2` de Pistonia 2.0 para mantener los registros en el mismo navegador y origen. No se importan automáticamente los datos de MotorLab 1.0.

No abras `index.html` con doble clic en el proyecto modular: los imports de JavaScript requieren servir los archivos por HTTP.

## Demostración sugerida

1. Administrador → Clientes → Cliente, cuenta y vehículo: registra un cliente con correo, contraseña ficticia y primer vehículo. Prueba un CI o placa duplicados.
2. Clientes → + Vehículo: vincula otro vehículo al mismo cliente. En Vehículos, intenta actualizar a un kilometraje menor y comprueba la validación.
3. Reservas y turnos: usa la reserva precargada de la Toyota o crea una nueva. Asigna Diego Flores a una reserva de Mecánica general en su horario.
4. Cambia al perfil Mecánico / Diego Flores → Órdenes de trabajo → Registrar diagnóstico. Completa estado, fallas, causa, tareas y estimado; marca completo.
5. Administrador → Órdenes → Elaborar presupuesto. Agrega repuestos y mano de obra. El total se calcula automáticamente.
6. Cliente / Lucía Vargas (si usas la reserva precargada) → revisa y aprueba el presupuesto.
7. Mecánico → solicita filtro de aceite (hay stock) y pastillas de freno (stock cero), una vez aprobado el presupuesto. Para estas últimas, cambia a Proveedor / Distribuidora Central, cotiza precio y plazo. Administrador acepta la cotización; proveedor registra despacho; administrador recibe, verifica y entrega al mecánico.
8. Mecánico → registra servicio, observaciones y costo real de mano de obra. El costo de los repuestos entregados se suma automáticamente.
9. Administrador → valida trabajos y costos. Cliente → autoriza la entrega. Administrador → cierra y entrega.
10. Historial → busca por placa, abre el reporte e imprímelo o guárdalo como PDF con el navegador.

Para repetir: Configuración → Restablecer datos de ejemplo. También se puede exportar un respaldo JSON.

## Publicar en GitHub Pages

Si ya publicaste MotorLab, puedes sustituir los archivos en el mismo repositorio. Copia el contenido de `pistonia-v3.1` en la carpeta del repositorio existente, elimina `docs/diagramas/` si ya no lo necesitas y ejecuta `git add -A`, `git commit -m "Pistonia 3.1"` y `git push`. No es necesario volver a ejecutar `git init`.

### Desde GitHub (sin comandos)

- En https://github.com/new crea un repositorio público llamado `taller-mecanico` (puede ser otro nombre).
- En el repositorio elige **Add file → Upload files**. Sube el contenido de `pistonia-v3.1`, no el ZIP y no una carpeta contenedora: `index.html` debe quedar en la raíz. Conserva `css/`, `js/`, `docs/`, `tests/`.
- Confirma con **Commit changes**.
- Abre **Settings → Pages → Build and deployment**. Selecciona **Deploy from a branch**, rama `main`, carpeta `/(root)` y guarda.
- GitHub mostrará el enlace de publicación. Con el nombre sugerido tendrá la forma `https://TU-USUARIO.github.io/taller-mecanico/`.

### Desde la terminal de VS Code

Crea previamente el repositorio vacío en GitHub. En la carpeta del proyecto ejecuta (sustituye TU-USUARIO):

```bash
git init
git add .
git commit -m "Implementar sistema TPS Pistonia basado en diagramas UML"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/taller-mecanico.git
git push -u origin main
```

Activa Pages como se explica arriba. GitHub puede solicitar autenticar tu cuenta.

## Arquitectura

- `index.html`: estructura semántica, navegación, selector de perfiles y diálogo de formularios.
- `css/style.css`: interfaz adaptable, paneles, tablas, estados, impresión.
- `js/model.js`: reglas de negocio, entidades, transacciones, validaciones y persistencia. Cada acción trabaja sobre una copia del estado y solo se guarda si se completa correctamente.
- `js/app.js`: vistas, interacción con el DOM, formularios, búsquedas, reportes y eventos.
- `js/icons.js`: iconos SVG sin dependencias externas.
- `docs/trazabilidad.md`: relación de diagramas, casos de uso y operaciones implementadas.
- `tests/model.test.js`: pruebas automatizadas del motor de procesos. Ejecuta `npm test` con Node.js 18+ (sin instalar dependencias).

## Alcance y decisiones

Es un TPS navegable de demostración, no un sistema multiusuario de producción. GitHub Pages sirve archivos estáticos: cada navegador conserva su propia información; no hay autenticación segura de servidor, servidor, base de datos remota, notificaciones por correo ni envío real de pedidos a proveedores. Los perfiles, proveedores y turnos son datos ficticios. Las notificaciones son registros internos. Los turnos se verifican por horario y especialidad; un mecánico con trabajo pendiente no puede recibir otra orden, aun en otro horario. No se calcula duración de reparación. El historial de servicios entregados se deriva de las órdenes cerradas. Los reportes se generan desde la orden, no de un servicio de facturación electrónica. No se deben introducir datos reales.

Las alternativas de los diagramas se adaptaron a formularios con errores corregibles y estados de espera/rechazo; el registro de cliente y vehículo puede realizarse en una única transacción, o por separado para propietarios ya registrados. El costo de repuestos reales se obtiene de solicitudes entregadas; no se registra consumo dos veces. Solo el cliente propietario puede aprobar o rechazar el presupuesto; la conformidad de entrega conserva su funcionamiento previo. Para una versión productiva: API, base de datos relacional, autenticación y autorización de servidor, notificaciones externas y pruebas integrales adicionales.

## Alta de clientes y cuentas desde administración

- Administrador → Clientes → **Cliente, cuenta y vehículo**: registra datos personales, primer auto y contraseña inicial en una sola operación. El correo es el usuario. Una placa duplicada o contraseña inválida cancela todo el registro.
- **Cliente y cuenta sin vehículo** permite crear una ficha y acceso antes de registrar el auto. Para fichas existentes de la versión anterior o de ejemplo, usa **Crear cuenta** sin duplicar al propietario.
- En el directorio se indica si existe una cuenta activa. Pulsa **+ Vehículo** o **Ver ficha → Añadir otro vehículo** para asociar tantos autos como necesites. No se crea otra cuenta ni se solicita seleccionar propietario.
- Cierra la sesión administrativa y entra por **Iniciar sesión** con el correo y contraseña del cliente. Sus vehículos, reservas, presupuestos e historial pertenecen a esa misma ficha.

## Cuentas de cliente y autos propios (3.1)

1. En la pantalla de acceso selecciona **Crear cuenta**. Introduce nombre, CI, teléfono, correo y una contraseña ficticia de al menos ocho caracteres, repetida para confirmar.
2. La cuenta nueva inicia sesión y abre **Mis vehículos**. Pulsa **Añadir vehículo**, completa placa, marca, modelo y kilometraje. Puedes añadir más autos desde la misma pantalla o desde **Mis datos → Ver ficha**.
3. Cada auto se vincula al ID del cliente autenticado. Las placas, CI y correos no pueden repetirse. Las reservas y el historial usan únicamente los autos propios.
4. Pulsa **Cerrar sesión**. Después selecciona **Iniciar sesión** e introduce el correo y contraseña que registraste. Las cuentas personales no aparecen en el selector de demostración; tampoco pueden cambiar de rol desde su sesión personal.
5. Los demás roles siguen siendo perfiles académicos de acceso libre. Administrador puede consultar los nuevos clientes y vehículos. Para una cuenta nueva usa CI y correo aún no registrados; no se permite reclamar un cliente existente sin verificación de identidad.

Las contraseñas no se guardan en texto plano: se derivan con PBKDF2-SHA256 y una sal aleatoria por cuenta mediante Web Crypto. Se necesita un contexto seguro (HTTPS en GitHub Pages, localhost o archivo local cuando el navegador lo permite). No constituye autenticación segura ni multiusuario: cualquier persona con acceso al navegador o al modo administrador de demostración puede consultar los registros locales. No uses credenciales reales. El respaldo JSON no incluye credenciales. Los datos 2.1 se conservan al actualizar en el mismo origen; no se trasladan a otro navegador o URL automáticamente.

## Verificación

Se ejecutan las pruebas de negocio con `npm test`. Las 12 pruebas automatizadas de negocio pasaron, incluida la derivación PBKDF2 real en Node. En Chromium se comprobó el alta administrativa, el segundo auto desde la ficha, la activación de clientes existentes, el inicio de sesión, el rechazo de contraseña incorrecta y el filtro de vehículos. La navegación a archivos y HTTPS estuvo bloqueada en el entorno: se inyectó el HTML con almacenamiento simulado y una implementación de PBKDF2 para la prueba de interfaz. No se verificó la recarga real ni el despliegue de GitHub Pages.

## Asociación cliente–vehículo (3.1)

- Administrador → Clientes → Cliente, cuenta y vehículo: registra ambos en una operación atómica. Si la placa o el CI son duplicados, no se guarda ninguno.
- Cada vehículo tiene un propietario mediante `vehicle.client`, que referencia `client.id`. Un cliente puede tener varios vehículos.
- Desde la ficha del cliente se consultan placas y se agregan otros vehículos sin elegir el propietario nuevamente. También se puede abrir el historial o la ficha de cada vehículo.
- En Vehículos se muestra el propietario y su CI. El cliente puede añadir sus propios vehículos y solo consulta los vehículos, reservas e historial asociados a su cuenta.

## Autorización y disponibilidad (3.1)

- Administrador envía el presupuesto desde la orden. El propietario recibe un aviso en la campana y su panel personal. Solo él puede decidir.
- La aprobación registra identidad, fecha y observaciones. El administrador recibe el resultado y el mecánico recibe autorización. Si se rechaza, se cancela automáticamente la reparación y la reserva, se libera al mecánico y se conserva únicamente el cargo del diagnóstico. Administración puede enviar un presupuesto corregido mediante una reactivación explícita, si el mecánico está disponible. Se conserva el historial de presupuestos y los pagos ya registrados.
- Las consultas de precio de catálogo no son compras y se permiten antes de aprobar. Las solicitudes vinculadas a órdenes y el proceso de compra requieren presupuesto aprobado.
- El mecánico está ocupado desde la asignación hasta registrar trabajo terminado; queda disponible sin perder su vínculo histórico a la orden. Si se solicita revisión, vuelve a quedar ocupado siempre que no tenga otra orden activa.
- Los avisos son internos y persistentes en el mismo navegador; no se envían por correo ni se sincronizan entre dispositivos. El modelo usa la misma clave de almacenamiento de 2.2.


## Cobros y mano de obra (3.1)

- Tarifa de diagnóstico de ejemplo: Bs 80, editable por el administrador desde Cobros y pagos. Se informa al reservar y se conserva en la reserva/orden. Solo se devenga si el diagnóstico se completa. Si se rechaza el presupuesto y se cancela la orden, permanece cobrable y no se cobran repuestos ni reparación.
- El mecánico entra a Mano de obra, cotiza el importe y explica los trabajos. Administración recibe una notificación y puede utilizar la propuesta en el presupuesto. Solo el cliente dueño del vehículo autoriza o rechaza la reparación. El presupuesto desglosa diagnóstico, mano de obra, repuestos y total.
- El mecánico se libera al registrar el trabajo terminado, independientemente de la entrega o del pago. Si no termina, continúa ocupado; una revisión que reabra la orden requiere disponibilidad.
- Administración valida los costos y el cliente puede dar conformidad. Luego el mecánico puede registrar el cobro de su mano de obra desde su sección; administración puede registrar cualquier concepto. Cada concepto se paga por completo una sola vez. No se implementan abonos parciales. El diagnóstico puede cobrarse desde que se completa, incluso en una orden cancelada.
- Los comprobantes internos indican importe, método (efectivo, QR, transferencia o tarjeta), referencia opcional, fecha y orden. Se notifica al cliente al registrar un pago y a administración si el mecánico cobra su mano de obra. El cierre y entrega de las nuevas órdenes requieren saldo cero.
- El diagnóstico se suma una sola vez: `budget.total` y `work.total` siguen representando únicamente la reparación; `billing(order)` calcula diagnóstico, mano de obra, repuestos, pagos y saldo. Los registros antiguos no reciben cargos retroactivos de diagnóstico. Las órdenes históricas se muestran como saldadas a efectos de demostración, sin inventar comprobantes.
- Los cobros son anotaciones locales de demostración, no una pasarela bancaria ni facturación fiscal. Las cuentas y notificaciones tampoco se sincronizan entre dispositivos.
- Pruebas: `npm test` (16 casos).


## Revisión del informe (versión 3.1)

Fuente: Informe taller mecánico (53 páginas), pp. 10–12, 27–29, 34–40 y 44–51. La versión añade confirmación administrativa de citas solicitadas, avisos de reserva y entrega, cambios de turno antes del diagnóstico, búsqueda por CI, edición de vehículos y catálogo/proveedores, reportes por fecha, auditoría con ID de usuario, cierre con kilometraje y respaldo JSON diario local/restauración. Conserva las cuentas de clientes, compras, cobros y mano de obra de versiones anteriores.

En `docs/verificacion-informe.md` está la matriz RF/RNF/CU y los resultados CP-01 a CP-20, diferenciando cobertura del prototipo de pruebas de infraestructura. Ejecutar `npm test` con Node 22 o superior: 38 pruebas automatizadas. Las 38 pruebas no equivalen a 38 casos del informe; hay varias pruebas para el mismo caso.

Los datos existentes conservan la clave LocalStorage `pistonia-tps-v2`. Respáldalos antes de actualizar. El administrador puede descargar una copia completa (contiene hashes de contraseñas ficticias), descargar la copia diaria local o restaurar una copia v3. La copia diaria se crea al abrir la aplicación o mientras está abierta, no cuando el navegador está apagado. No es un respaldo fuera del equipo. En navegadores con Web Locks, las operaciones de escritura se serializan entre pestañas del mismo origen y se relee el estado persistido antes de ejecutar; sin esa API no hay garantía de aislamiento. No se verificó concurrencia real en red.

El esquema `database/schema.sql` implementa el modelo lógico relacional base en SQLite (13 tablas incluyendo auditoría). `database/backup.py` realiza copias consistentes de una base SQLite existente y puede programarse externamente. Estos archivos son una preparación de la capa de persistencia definitiva; no se conectan al prototipo web ni crean cuentas de servidor. Ver `database/README.md`.

La interfaz fue probada en Chromium mediante HTML independiente y almacenamiento simulado, ya que el entorno bloqueó la apertura directa del archivo. Falta validación en GitHub Pages y con personal real después de una hora de capacitación. No se ha realizado publicación en la cuenta de GitHub.

## Cambio de actividad del informe actualizado (3.1)

La comparación visual de las 53 páginas identifica un solo cambio en la página 31: el dibujo «Reservar cita» fue sustituido por «Aprobar o rechazar presupuesto» (ejercicio 8 de 8). El cuadro de resumen de actividades de la página 35 conserva la descripción anterior; la reserva continúa operativa por RF-02 y CU-02/CU-07.

- Rechazo: cancela la reparación y la reserva inmediatamente, registra la respuesta del propietario, notifica a administrador, cliente y mecánico y libera la disponibilidad de esta orden. Solo queda el cargo de diagnóstico, que el administrador registra al recibir el pago real. No se exige esperar el pago para liberar al mecánico.
- Aprobación: registra la respuesta, notifica al administrador y mecánico y habilita solicitud de repuestos y mantenimiento.
- Corrección opcional: administrador puede presentar una nueva versión sin duplicar el diagnóstico, siempre que el mecánico siga disponible y el vehículo no tenga otra orden activa; requiere nueva autorización. Los rechazos anteriores se conservan como historial.
- Las órdenes rechazadas pendientes de cancelación de versiones previas se migran al abrir la aplicación y se anota la migración en auditoría.
- Se mantienen los cuatro perfiles, los demás módulos y los límites del prototipo local.
