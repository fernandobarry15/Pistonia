# Matriz de trazabilidad de diagramas UML

## Diagramas de actividades (10)

| Actividad | Módulo | Operaciones y alternativas |
|---|---|---|
| Registrar cliente y vehículo | Clientes / Vehículos | `client`, `vehicle`: validar CI, detectar duplicidad, buscar propietario y vincular placa. |
| Actualizar kilometraje | Vehículos | `km`: localizar vehículo, comparar kilometraje, guardar fecha y responsable. |
| Consultar historial de mantenimiento | Historial / Vehículos | Buscar placa, mostrar trabajos, fecha, kilometraje histórico, mecánico, costos; sin registros y detalle opcional. |
| Asignar mecánico al mantenimiento | Reservas | `assign`, `wait`: consultar reservas y especialidad, comprobar turnos, crear orden o dejar en espera. |
| Elaborar presupuesto de reparación | Órdenes | `diagnosis`, `budget`, `priceRequest`: diagnóstico completo, repuestos, precios, suma y revisión del presupuesto. |
| Verificar y solicitar repuesto | Repuestos / Órdenes | `request`, `quote`, `quoteDecision`, `dispatch`, `receive`, `deliverPart`: stock, proveedor, rechazo, pedido, recepción y entrega. |
| Finalizar mantenimiento y entregar vehículo | Órdenes / Historial | `work`, `validateWork`, `conform`, `reopen`, `close`: trabajo pendiente, revisión, conformidad, entrega e historial. |
| Aprobar o rechazar presupuesto (p. 31, actividad 08 actualizada) | Órdenes / Notificaciones / Cobros | `budget`, `budgetDecision`, `cancelRejectedRepair`, `collect`: cargo obligatorio, aviso, decisión exclusiva del cliente, autorización o cancelación automática, liberación y diagnóstico cobrable. |
| Registrar diagnóstico | Órdenes | `diagnosis`: vehículo vinculado, estado, fallas o sin fallas, causa, estimado, fecha, mecánico y consulta. |
| Registrar servicio realizado | Órdenes / Historial | `work`, `close`: trabajo, observaciones, repuestos entregados, costo real, reporte, historial al cierre. |

## Casos de uso (10)

| Caso | Cobertura de interfaz |
|---|---|
| 01 Gestión de clientes y vehículos | Clientes y Vehículos: datos, validación, búsqueda, asociación y consulta. |
| 02 Gestión de reservas y asignaciones | Reservas: consultar disponibilidad, realizar/cancelar cita, confirmar, notificar y asignar. |
| 03 Diagnóstico y presupuesto | Órdenes: diagnóstico, fallas, costos de mano de obra/repuestos, aprobación. |
| 04 Solicitud y gestión de repuestos | Repuestos: disponibilidad, compra, cotización, pedido, entrega. |
| 05 Servicio e historial de mantenimiento | Órdenes e Historial: servicio, costo final, cierre e historial. |
| 06 Actualización de datos y kilometraje | Clientes y Vehículos: actualización de datos personales, ficha, placa, kilometraje e historial. |
| 07 Programación de turnos y disponibilidad | Reservas: horarios, cambios solicitados y confirmados, estado y turnos. |
| 08 Evaluación y seguimiento de diagnósticos | Órdenes: revisar estado, causas, costo estimado, responsable, actualización y consulta. |
| 09 Control de costos y repuestos del servicio | Órdenes y Repuestos: mano de obra, repuestos utilizados, costo, revisión y reposición. |
| 10 Seguimiento e historial de servicios | Historial y Órdenes: detalle, fecha, tipo de trabajo, mecánico, observaciones, repuestos, finalización. |

## Diagramas de secuencia (8)

| Secuencia | Interacción de módulos |
|---|---|
| Registrar cliente | Interfaz → validación → clientes → almacenamiento. |
| Registrar vehículo | Interfaz → buscar cliente → vehículos → asociación. |
| Realizar reserva | Interfaz → vehículo → disponibilidad de mecánicos → reserva. |
| Asignar mecánico | Interfaz → reservas → mecánicos → orden de servicio. |
| Registrar diagnóstico | Interfaz → orden y vehículo → diagnóstico → trabajos y estimado. |
| Calcular presupuesto | Interfaz → diagnóstico → inventario y precios → cálculo → decisión. |
| Solicitar repuestos | Interfaz → orden → repuestos → proveedores → pedido asociado. |
| Registrar servicio realizado | Interfaz → orden y vehículo → servicio y costo → reporte → historial al cierre. |

La comunicación entre módulos y actores es simulada dentro del navegador. La versión 2.0 conserva esta matriz técnica, pero no muestra ni incluye las imágenes de diagramas en la aplicación.


### Extensión 2.5: diagnóstico y cobros

| Requisito | Acción / vista | Validación |
|---|---|---|
| Cobro diagnóstico independiente | `diagnosisRate`, `billing`, `collect` | Solo diagnóstico completo; persiste tras rechazo/cancelación |
| Cotización de mano de obra | `laborQuote`, Mano de obra | Mecánico asignado; notificación a administración |
| Autorización cliente | `budgetDecision` | Solo propietario; compras y reparación bloqueadas hasta aprobación |
| Liberación automática | `mechanicBusy`, `work` | Trabajo completo, sin esperar pago o entrega |
| Cobros y comprobantes | `collect`, Cobros y pagos / Mis pagos | Por concepto; permisos, saldo y protección contra duplicados |

La reserva se conserva por RF-02 y CU-02/CU-07 (`reserve`, `confirmReserve`, `reschedule`, `cancel`), aunque su dibujo fue sustituido en la p. 31. El cuadro resumen de p. 35 todavía muestra «Reservar cita».
