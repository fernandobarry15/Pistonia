# Pistonia 3.1 — Verificación frente al informe del taller mecánico

**Fuente:** Informe taller mecánico (1).docx (1).pdf, 53 páginas. Requisitos pp. 10–12; casos de uso pp. 27–29; actividad modificada p. 31, resúmenes de actividades y secuencias pp. 34–38; clases pp. 39–40; modelo lógico pp. 46–48; prototipo pp. 48–49; pruebas pp. 50–51. Se usa la numeración de CU de 3C.2 y 4.1, ya que algunas referencias de 2.3 no coinciden. El informe excluye inicialmente cobros, compras e inventario en 1.8 y 4.1; se conservan por petición expresa del usuario y por aparecer en otros flujos del propio informe.

## Requerimientos funcionales — cobertura del prototipo

| ID | CU según 4.1 | Evidencia en 3.1 | CP | Estado |
|---|---|---|---|---|
| RF-01 | CU-01, CU-06 | Clientes, cuentas, múltiples vehículos; edición de ficha; CI y placa únicos | 01 | Cubierto |
| RF-02 | CU-02, CU-07 | Solicitud, confirmación administrativa, reprogramación y cancelación con aviso | 02,03 | Cubierto |
| RF-03 | CU-02, CU-07 | Especialidad, turno, disponibilidad y liberación automática | 04,20 | Cubierto en local |
| RF-04 | CU-03, CU-08 | Falla, causa, estado, trabajos, reserva y mecánico asociados | 05 | Cubierto |
| RF-05 | CU-03, CU-09 | Presupuesto automático y aprobación exclusiva del propietario | 06,07 | Cubierto |
| RF-06 | CU-05, CU-09, CU-10 | Registro del servicio, repuestos con cantidades y costos históricos, mano de obra | 08,09 | Cubierto |
| RF-07 | CU-05, CU-06, CU-10 | Cierre con kilometraje, historial derivado de orden entregada, una entrada por orden | 10,19 | Cubierto en local |
| RF-08 | CU-05, CU-10 | Filtro por placa o CI, detalle del servicio según perfil | 11 | Cubierto |
| RF-09 | CU-04, CU-09 | Catálogo, edición de repuestos, registro/edición de proveedor, asociación y precio | 12 | Cubierto |
| RF-10 | CU-05, CU-07, CU-10 | Reportes de reservas, diagnósticos, mantenimientos; fechas y CSV | 13 | Cubierto |

## Requerimientos no funcionales

| ID | Evidencia | Estado |
|---|---|---|
| RNF-01 | Procesamiento de reserva en CP-14 de modelo; se verificó flujo en navegador simulado | Parcial: falta cronometrar operación completa con usuarios |
| RNF-02 | Reglas `auth`, `own`, `assigned`; PBKDF2 para cuentas cliente; menú diferenciado | Parcial: admin/mecánico/proveedor son perfiles de demostración, sin autenticación de servidor |
| RNF-03 | Copia diaria local, descarga y restauración validada; esquema SQL y herramienta de copia SQLite independiente | Parcial: falta BD conectada y respaldo automático en servidor |
| RNF-04 | Interfaz responsive, formularios, feedback y menú por perfil | Parcial: falta prueba con personal real tras 1 hora de capacitación |
| RNF-05 | Auditoría con fecha, hora, identificador, rol, acción y registros afectados; timestamps en registros nuevos/modificados | Cubierto en el prototipo; registros históricos anteriores pueden no tener ID |

## Casos de prueba del informe

Resultados de ejecución en Node, complementados con navegación en Chromium. Responsable de ejecución: ChatGPT (entorno de pruebas). Los resultados no certifican infraestructura real ni capacitación humana.

| CP | Resultado observado | Estado |
|---|---|---|
| 01 | Registro, vínculo y duplicados rechazados | Aprobado local |
| 02 | Reserva solicitada/registrada con horario válido | Aprobado local |
| 03 | Confirmación, reprogramación y cancelación; notificaciones | Aprobado local |
| 04 | Mecánico incompatible/ocupado rechazado | Aprobado local |
| 05 | Diagnóstico asociado a reserva y mecánico | Aprobado local |
| 06 | Bs 150 + Bs 200 = Bs 350 de reparación; diagnóstico independiente Bs 80 | Aprobado local |
| 07 | Rechazo cancela reparación y libera mecánico, conserva diagnóstico; aprobación solo del propietario | Aprobado local |
| 08 | Trabajo autorizado registrado y mecánico liberado | Aprobado local |
| 09 | Bs 150 + 2 × Bs 200 = Bs 550; precio histórico preservado | Aprobado local |
| 10 | Historial único, kilometraje actualizado, descenso rechazado | Aprobado local |
| 11 | Placa y CI encuentran historial; filtro respeta vehículos visibles | Aprobado local |
| 12 | Proveedor y repuesto asociados; edición de catálogo | Aprobado local |
| 13 | Reserva, diagnóstico y servicio del período esperado | Aprobado local |
| 14 | Tiempo de modelo inferior a 2 min; falta cronometraje de operación humana | Parcial |
| 15 | Modelo bloquea acciones de otros roles y vehículos ajenos; no es seguridad de servidor | Parcial |
| 16 | Copia local de dos fechas, recuperación y rechazo de referencia inválida; no BD en producción | Parcial |
| 17 | No se realizó capacitación ni estudio de usabilidad con personal real | Pendiente |
| 18 | Auditoría con actor, fecha y registro afectado | Aprobado local |
| 19 | Error de kilometraje al cierre revierte cambios del modelo; no transacción SQL conectada | Aprobado local; infraestructura pendiente |
| 20 | Conflicto secuencial rechazado; Web Locks disponibles para serializar escrituras entre pestañas compatibles. No se probó concurrencia de servidor | Parcial |

**Resumen:** 14 casos aprobados dentro del alcance local (CP-01 a CP-13 y CP-18), CP-19 aprobado en el modelo con infraestructura pendiente, cuatro parciales (14,15,16,20) y CP-17 pendiente. 38 pruebas unitarias/funcionales automatizadas superadas, incluyendo pruebas previas y adicionales; no equivale a 20/20 del informe.

## Flujos y reglas

- CU-01/CU-06: clientes y vehículos, actualización de datos y kilometraje.
- CU-02/CU-07: citas, asignación y cambios de turno antes del diagnóstico.
- CU-03/CU-08: diagnóstico, cotización de mano de obra, presupuesto y decisión del cliente.
- CU-04/CU-09: catálogo, proveedores, solicitudes, costos y compra autorizada.
- CU-05/CU-10: ejecución, validación, conformidad, pagos, cierre y consulta de historial.
- Se conservan las extensiones: diagnóstico cobrable aunque se rechace el presupuesto, mano de obra, pagos sin duplicación, notificaciones, múltiples autos por cuenta y cuatro roles.
- Atomicidad local: `act` clona el estado, valida y devuelve el nuevo estado solo tras completar la operación; la UI persiste el objeto completo. Aislamiento real y durabilidad externa no se garantizan con LocalStorage. El esquema SQL es un artefacto separado de futura implementación.
- El documento 4.3.5 explícitamente deja autenticación real, persistencia relacional, respaldos automáticos y transacciones concurrentes para implementación definitiva. No se declara cumplimiento de producción. No se modificó el informe original.

## Delta del diagrama de actividad 08 — página 31

| Paso del diagrama | Implementación |
|---|---|
| Consultar presupuesto generado y registrar cargo de diagnóstico | `budget`, `billing` |
| Enviar aviso con costos y recibir respuesta | `notify`, `inbox`, `budgetDecision` |
| Aprobar y registrar decisión; notificar administrador | `budgetDecision`: estado Autorizado, identidad y fecha |
| Autorizar compra y mantenimiento | `requireApproved`, `request`, `quoteDecision`, `work` |
| Rechazar, notificar administrador y cancelar reparación | `budgetDecision`, `cancelRejectedRepair` |
| Cobrar únicamente diagnóstico | `billing`, `collect`; no se registra pago ficticio automáticamente |
| Liberar mecánico | `mechanicBusy` excluye órdenes canceladas y trabajos terminados |

Se conserva la opción de enviar una nueva versión de presupuesto por decisión previa del usuario, con reactivación explícita, verificación de disponibilidad y nueva aprobación; no se duplica el diagnóstico. El informe no fue modificado. La descripción de la actividad 08 en p. 35 aún dice «Reservar cita»; se recomienda actualizarla y mantener RF-02 como requisito independiente.
