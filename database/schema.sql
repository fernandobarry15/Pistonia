-- Modelo lógico relacional de la sección 4.2 del informe (SQLite).
-- Diseño para una futura capa de persistencia; la versión web usa LocalStorage.
PRAGMA foreign_keys = ON;
CREATE TABLE persona (
    id_persona TEXT PRIMARY KEY,
    ci TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    apellido TEXT,
    telefono TEXT NOT NULL,
    correo TEXT UNIQUE NOT NULL
);
CREATE TABLE cliente (
    id_cliente TEXT PRIMARY KEY REFERENCES persona(id_persona),
    direccion TEXT
);
CREATE TABLE administrador (
    id_administrador TEXT PRIMARY KEY REFERENCES persona(id_persona),
    usuario TEXT UNIQUE NOT NULL,
    contrasena_hash TEXT NOT NULL,
    turno TEXT,
    sueldo_centavos INTEGER CHECK(sueldo_centavos >= 0)
);
CREATE TABLE mecanico (
    id_mecanico TEXT PRIMARY KEY REFERENCES persona(id_persona),
    especialidad TEXT NOT NULL,
    usuario TEXT UNIQUE NOT NULL,
    contrasena_hash TEXT NOT NULL,
    experiencia TEXT,
    turno_inicio TEXT NOT NULL,
    turno_fin TEXT NOT NULL,
    CHECK(turno_inicio < turno_fin)
);
CREATE TABLE vehiculo (
    id_vehiculo TEXT PRIMARY KEY,
    placa TEXT UNIQUE NOT NULL,
    marca TEXT NOT NULL,
    modelo TEXT NOT NULL,
    anio INTEGER CHECK(anio >= 1886),
    kilometraje INTEGER NOT NULL CHECK(kilometraje >= 0),
    id_cliente TEXT NOT NULL REFERENCES cliente(id_cliente),
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable TEXT NOT NULL REFERENCES persona(id_persona)
);
CREATE TABLE reserva (
    id_reserva TEXT PRIMARY KEY,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    motivo TEXT NOT NULL,
    estado TEXT NOT NULL,
    observaciones TEXT,
    tarifa_diagnostico_centavos INTEGER NOT NULL CHECK(tarifa_diagnostico_centavos >= 0),
    id_vehiculo TEXT NOT NULL REFERENCES vehiculo(id_vehiculo),
    id_administrador TEXT REFERENCES administrador(id_administrador),
    id_mecanico TEXT REFERENCES mecanico(id_mecanico),
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable TEXT NOT NULL REFERENCES persona(id_persona)
);
CREATE UNIQUE INDEX reserva_mecanico_horario ON reserva(id_mecanico, fecha, hora)
    WHERE estado IN ('Confirmada', 'Asignada', 'Cambio solicitado');
CREATE TABLE diagnostico (
    id_diagnostico TEXT PRIMARY KEY,
    fecha TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    falla TEXT NOT NULL,
    causa_probable TEXT NOT NULL,
    trabajos_necesarios TEXT NOT NULL,
    costo_estimado_centavos INTEGER NOT NULL CHECK(costo_estimado_centavos >= 0),
    estado_presupuesto TEXT NOT NULL CHECK(estado_presupuesto IN ('Pendiente','Aprobado','Rechazado')),
    id_reserva TEXT UNIQUE NOT NULL REFERENCES reserva(id_reserva),
    id_mecanico TEXT NOT NULL REFERENCES mecanico(id_mecanico),
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable TEXT NOT NULL REFERENCES persona(id_persona)
);
CREATE TABLE mantenimiento (
    id_mantenimiento TEXT PRIMARY KEY,
    fecha_inicio TEXT NOT NULL,
    fecha_fin TEXT,
    trabajo_realizado TEXT,
    costo_mano_obra_centavos INTEGER NOT NULL CHECK(costo_mano_obra_centavos >= 0),
    costo_total_centavos INTEGER NOT NULL CHECK(costo_total_centavos >= 0),
    estado TEXT NOT NULL,
    id_diagnostico TEXT UNIQUE NOT NULL REFERENCES diagnostico(id_diagnostico),
    id_mecanico TEXT NOT NULL REFERENCES mecanico(id_mecanico),
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable TEXT NOT NULL REFERENCES persona(id_persona)
);
CREATE TABLE proveedor_repuesto (
    id_proveedor TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    direccion TEXT,
    correo TEXT,
    especialidad TEXT
);
CREATE TABLE repuesto (
    id_repuesto TEXT PRIMARY KEY,
    sku TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT,
    precio_centavos INTEGER CHECK(precio_centavos >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
    id_proveedor TEXT NOT NULL REFERENCES proveedor_repuesto(id_proveedor)
);
CREATE TABLE detalle_mantenimiento (
    id_mantenimiento TEXT NOT NULL REFERENCES mantenimiento(id_mantenimiento),
    id_repuesto TEXT NOT NULL REFERENCES repuesto(id_repuesto),
    cantidad INTEGER NOT NULL CHECK(cantidad > 0),
    precio_unitario_centavos INTEGER NOT NULL CHECK(precio_unitario_centavos >= 0),
    PRIMARY KEY(id_mantenimiento,id_repuesto)
);
CREATE TABLE historial_mantenimiento (
    id_historial TEXT PRIMARY KEY,
    fecha TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    kilometraje INTEGER NOT NULL CHECK(kilometraje >= 0),
    observaciones TEXT,
    id_vehiculo TEXT NOT NULL REFERENCES vehiculo(id_vehiculo),
    id_mantenimiento TEXT UNIQUE NOT NULL REFERENCES mantenimiento(id_mantenimiento),
    id_administrador TEXT NOT NULL REFERENCES administrador(id_administrador)
);
CREATE TABLE auditoria (
    id_evento INTEGER PRIMARY KEY,
    fecha TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_responsable TEXT NOT NULL REFERENCES persona(id_persona),
    operacion TEXT NOT NULL,
    entidad TEXT NOT NULL,
    id_registro TEXT NOT NULL
);
CREATE TRIGGER kilometraje_no_decreciente BEFORE UPDATE OF kilometraje ON vehiculo
WHEN NEW.kilometraje < OLD.kilometraje
BEGIN SELECT RAISE(ABORT, 'Kilometraje inferior al anterior'); END;
CREATE TRIGGER mantenimiento_autorizado BEFORE INSERT ON mantenimiento
WHEN (SELECT estado_presupuesto FROM diagnostico WHERE id_diagnostico = NEW.id_diagnostico) IS NOT 'Aprobado'
BEGIN SELECT RAISE(ABORT, 'Presupuesto no aprobado'); END;
CREATE TRIGGER historial_consistente BEFORE INSERT ON historial_mantenimiento
WHEN NOT EXISTS (
    SELECT 1 FROM mantenimiento m JOIN diagnostico d ON d.id_diagnostico=m.id_diagnostico
    JOIN reserva r ON r.id_reserva=d.id_reserva
    JOIN vehiculo v ON v.id_vehiculo=r.id_vehiculo
    WHERE m.id_mantenimiento=NEW.id_mantenimiento AND r.id_vehiculo=NEW.id_vehiculo
        AND m.estado='Finalizado' AND NEW.kilometraje >= v.kilometraje
)
BEGIN SELECT RAISE(ABORT, 'Historial incompatible con mantenimiento o kilometraje'); END;
