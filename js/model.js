// Motor de procesos: independiente de la interfaz.
export const KEY = 'pistonia-tps-v2';
export const DEFAULT_DIAGNOSIS_FEE = 80;
export const roles = ['Administrador', 'Mecánico', 'Cliente', 'Proveedor'];
export const date = () => new Date().toISOString();
export const localDay = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const money = n => new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' }).format(n || 0);
export const total = (labor, items) => Math.round((Number(labor) + items.reduce((s, i) => s + i.qty * i.price, 0)) * 100) / 100;
const ok = (condition, msg) => {
    if (!condition)
        throw Error(msg);
};
const txt = (v, n) => {
    const s = String(v ?? '').trim();
    ok(s, `Complete ${n}.`);
    return s;
};
const num = (v, n, integer = false) => {
    ok(v !== '' && v !== undefined && v !== null, `Complete ${n}.`);
    const x = Number(v);
    ok(Number.isFinite(x) && x >= 0 && (!integer || Number.isInteger(x)), `${n}: ingrese un valor válido, no negativo.`);
    return x;
};
const plate = v => txt(v, 'placa').toUpperCase().replace(/[\s-]/g, '');
const ci = v => txt(v, 'CI').toUpperCase().replace(/\s/g, '');
const find = (arr, id, n) => {
    const x = arr.find(x => x.id === id);
    ok(x, `${n} no encontrado.`);
    return x;
};
const next = (s, p) => `${p}-${String(++s.seq).padStart(4, '0')}`;
export const actorId = s => ({ Cliente: s.session.client, Mecánico: s.session.mechanic, Proveedor: s.session.supplier, Administrador: 'ADM-0001' })[s.session.role] || 'Sistema';
const event = (s, role, msg, action = 'registro', records = []) => s.log.unshift({ at: date(), role, actor: actorId(s), action, records, msg });
const tracked = ['clients', 'vehicles', 'reservations', 'orders', 'requests', 'parts', 'suppliers', 'mechanics'];
function auditChanges(before, after, action, msg) {
    const at = date();
    const actor = actorId(after);
    const records = [];
    for (const entity of tracked) {
        for (const row of after[entity]) {
            const old = before[entity].find(x => x.id === row.id);
            if (!old || JSON.stringify(old) !== JSON.stringify(row)) {
                row.createdAt ||= old?.createdAt || at;
                row.updatedAt = at;
                row.updatedBy = actor;
                records.push(`${entity}:${row.id}`);
            }
        }
    }
    event(after, after.session.role, msg, action, records);
}
const active = o => !['Entregado', 'Cancelado'].includes(o.status);
const editable = o => {
    ok(active(o), 'La orden ya está cerrada o cancelada.');
    return o;
};
const auth = (role, ...allowed) => ok(allowed.includes(role), 'Este rol no tiene permiso para realizar la acción.');
const own = (s, role, id) => {
    if (role === 'Cliente')
        ok(s.session.client === id, 'Seleccione un registro de su propia cuenta.');
};
const assigned = (s, role, o) => {
    if (role === 'Mecánico')
        ok(s.session.mechanic === o.mechanic, 'La orden no está asignada al mecánico seleccionado.');
};

export function seed() {
    const d = localDay();
    return {
        seq: 20,
        session: {
            role: 'Administrador',
            client: 'C-0001',
            mechanic: 'M-0001',
            supplier: 'P-0001'
        },
        accounts: [],
        diagnosisFee: DEFAULT_DIAGNOSIS_FEE,
        notifications: [],
        clients: [{
                id: 'C-0001',
                ci: '12345678',
                name: 'Lucía Vargas',
                phone: '70123456',
                email: 'lucia@example.com'
            }, {
                id: 'C-0002',
                ci: '87654321',
                name: 'Mateo Rojas',
                phone: '72012345',
                email: 'mateo@example.com'
            }],
        vehicles: [{
                id: 'V-0003',
                client: 'C-0001',
                plate: '4582ABC',
                brand: 'Toyota',
                model: 'Corolla',
                km: 48500,
                updates: []
            }, {
                id: 'V-0004',
                client: 'C-0002',
                plate: '3210XYZ',
                brand: 'Suzuki',
                model: 'Swift',
                km: 62000,
                updates: []
            }],
        mechanics: [
            {
                id: 'M-0001',
                name: 'Diego Flores',
                specialty: 'Mecánica general',
                start: '08:00',
                end: '17:00',
                enabled: true
            },
            {
                id: 'M-0002',
                name: 'Valeria Quispe',
                specialty: 'Electricidad',
                start: '09:00',
                end: '18:00',
                enabled: true
            },
            {
                id: 'M-0003',
                name: 'Andrés Lima',
                specialty: 'Mecánica general',
                start: '08:00',
                end: '16:00',
                enabled: true
            }
        ],
        suppliers: [{
                id: 'P-0001',
                name: 'AutoPartes Andinas',
                phone: '22110000',
                enabled: true
            }, {
                id: 'P-0002',
                name: 'Distribuidora Central',
                phone: '22120000',
                enabled: true
            }],
        parts: [
            {
                id: 'R-0001',
                name: 'Filtro de aceite',
                sku: 'FIL-01',
                stock: 12,
                price: 85,
                supplier: 'P-0001'
            },
            {
                id: 'R-0002',
                name: 'Aceite 5W-30 (litro)',
                sku: 'ACE-05',
                stock: 20,
                price: 65,
                supplier: 'P-0001'
            },
            {
                id: 'R-0003',
                name: 'Pastillas de freno',
                sku: 'FRE-02',
                stock: 0,
                price: 320,
                supplier: 'P-0002'
            },
            {
                id: 'R-0004',
                name: 'Bujía',
                sku: 'BUJ-01',
                stock: 6,
                price: 48,
                supplier: 'P-0001'
            }
        ],
        reservations: [{
                id: 'RES-0005',
                vehicle: 'V-0003',
                day: d,
                time: '10:00',
                specialty: 'Mecánica general',
                reason: 'Cambio de aceite y revisión',
                status: 'Confirmada',
                mechanic: '',
                order: '',
                notes: '',
                diagnosisFee: DEFAULT_DIAGNOSIS_FEE
            }],
        orders: [],
        requests: [],
        log: [{ at: date(), role: 'Sistema', msg: 'Datos de demostración cargados.' }]
    };
}

// Datos de ejemplo para mostrar un historial funcional desde el primer acceso.

export function demoSeed() {
    const state = seed();
    const car = state.vehicles[0];
    car.km = 82500;
    const examples = [
        {
            day: '2026-03-10',
            km: 70200,
            task: 'Cambio de frenos',
            labor: 180,
            mechanic: 'M-0001'
        },
        {
            day: '2026-08-15',
            km: 75000,
            task: 'Revisión general',
            labor: 150,
            mechanic: 'M-0003'
        },
        {
            day: '2026-11-20',
            km: 82500,
            task: 'Cambio de aceite',
            labor: 120,
            mechanic: 'M-0001'
        }
    ];
    for (const item of examples) {
        const at = item.day + 'T15:00:00-04:00';
        const reservation = next(state, 'RES');
        const id = next(state, 'OT');
        const work = {
            tasks: item.task,
            observations: 'Servicio realizado y verificado.',
            labor: item.labor,
            items: [],
            total: item.labor,
            km: item.km,
            complete: true,
            at
        };
        state.reservations.push({
            id: reservation,
            vehicle: car.id,
            day: item.day,
            time: '10:00',
            specialty: 'Mecánica general',
            reason: item.task,
            status: 'Finalizada',
            mechanic: item.mechanic,
            order: id,
            notes: 'Ejemplo de historial'
        });
        state.orders.push({
            id,
            reservation,
            vehicle: car.id,
            mechanic: item.mechanic,
            status: 'Entregado',
            diagnosis: {
                condition: 'Revisión realizada',
                has: false,
                faults: 'Sin fallas adicionales',
                cause: 'Mantenimiento preventivo',
                tasks: item.task,
                estimate: item.labor,
                complete: true,
                at,
                mechanic: item.mechanic
            },
            budget: {
                labor: item.labor,
                items: [],
                total: item.labor,
                status: 'Aprobado'
            },
            work,
            deliveryNotes: 'Cliente autorizó la entrega',
            created: at,
            closed: at,
            history: [{ at, role: 'Sistema', msg: 'Servicio finalizado (dato ficticio de ejemplo).' }]
        });
    }
    return state;
}

export function load() {
    try {
        const x = JSON.parse(localStorage.getItem(KEY));
        if (x && Array.isArray(x.orders) && x.session) {
            x.accounts = Array.isArray(x.accounts) ? x.accounts : [];
            x.notifications = Array.isArray(x.notifications) ? x.notifications : [];
            x.diagnosisFee = Number.isFinite(x.diagnosisFee) && x.diagnosisFee > 0 ? x.diagnosisFee : DEFAULT_DIAGNOSIS_FEE;
            // Las órdenes previas conservan sus importes: no se crean deudas retroactivas.
            for (const order of x.orders) {
                if (order.diagnosisFee === undefined) order.diagnosisFee = 0;
                order.payments ||= [];
            }
            // Migrar rechazos anteriores que quedaron pendientes de cancelación manual.
            const legacyRejected = x.orders.filter(o => o.status === 'Presupuesto rechazado' && o.budget?.status === 'Rechazado');
            for (const order of legacyRejected) {
                cancelRejectedRepair(x, order);
                const at = date();
                order.updatedAt = at;
                order.updatedBy = 'Sistema';
                const reservation = find(x.reservations, order.reservation, 'Reserva');
                reservation.updatedAt = at;
                reservation.updatedBy = 'Sistema';
                const msg = 'Migración 3.1: reparación rechazada cancelada; diagnóstico conservado.';
                order.history ||= [];
                order.history.push({ at, role: 'Sistema', actor: 'Sistema', action: 'migrateRejected', msg });
                x.log.unshift({ at, role: 'Sistema', actor: 'Sistema', action: 'migrateRejected', records: [`orders:${order.id}`, `reservations:${reservation.id}`], msg });
            }
            if (legacyRejected.length) {
                try { save(x); } catch { /* La siguiente escritura podrá persistir la migración. */ }
            }
            // Recuperar avisos de presupuestos pendientes de versiones anteriores.
            for (const order of x.orders.filter(o => o.status === 'Presupuestado' && o.budget?.status === 'Pendiente')) {
                if (!x.notifications.some(n => n.order === order.id && n.kind === 'budget' && !n.resolved)) {
                    notify(x, order, 'Cliente', 'budget', 'Presupuesto pendiente de aprobación', `Revisa el presupuesto de ${money(order.budget.total)}.`);
                }
            }
            return x;
        }
    }
    catch { }
    return demoSeed();
}
export const save = s => localStorage.setItem(KEY, JSON.stringify(s));

// Una orden ocupa al mecánico hasta terminar el trabajo, no hasta entregar el auto.
export function mechanicBusy(s, mechanicId, excludeOrder = '') {
    return s.orders.some(o => o.id !== excludeOrder && o.mechanic === mechanicId
        && active(o) && (o.work?.complete !== true || o.status === 'Revisión pendiente'));
}

export function available(s, day, time, specialty, exclude = '') {
    return s.mechanics.filter(m => m.enabled && m.specialty === specialty
        && m.start <= time && time < m.end && !mechanicBusy(s, m.id)
        && !s.reservations.some(r => r.id !== exclude && r.day === day && r.time === time
            && r.mechanic === m.id && r.status === 'Asignada' && !r.order));
}

function notify(s, order, role, kind, title, message) {
    s.notifications ||= [];
    const v = find(s.vehicles, order.vehicle, 'Vehículo');
    s.notifications.unshift({
        id: next(s, 'NOT'), order: order.id, role, kind, title, message,
        client: v.client, mechanic: order.mechanic, plate: v.plate,
        at: date(), read: false, resolved: false
    });
}

export function inbox(s) {
    const role = s.session.role;
    return (s.notifications || []).filter(n => n.role === role
        && (role !== 'Cliente' || n.client === s.session.client)
        && (role !== 'Mecánico' || n.mechanic === s.session.mechanic));
}

function reserveNotice(s, reservation, role, title, message) {
    const v = find(s.vehicles, reservation.vehicle, 'Vehículo');
    s.notifications ||= [];
    s.notifications.unshift({ id: next(s, 'NOT'), reservation: reservation.id, order: reservation.order || '', role,
        kind: 'reservation', title, message, client: v.client, mechanic: reservation.mechanic, plate: v.plate, at: date(), read: false, resolved: false });
}

// Nuevo diagrama de actividad 08: rechazar cancela la reparación, no el diagnóstico.
function cancelRejectedRepair(s, order) {
    order.status = 'Cancelado';
    order.cancelReason = 'Presupuesto rechazado por el cliente';
    order.cancelledAt = date();
    const reservation = find(s.reservations, order.reservation, 'Reserva');
    reservation.status = 'Cancelada';
    reservation.notes = order.cancelReason;
    resolveBudgetNotice(s, order);
    notify(s, order, 'Cliente', 'cancelled', 'Reparación cancelada',
        `No se realizará la reparación. Solo corresponde el diagnóstico; saldo: ${money(billing(order).due)}.`);
    const busy = mechanicBusy(s, order.mechanic);
    notify(s, order, 'Mecánico', 'cancelled', 'Reparación cancelada', busy
        ? 'El cliente rechazó el presupuesto. Esta orden no ocupa tu disponibilidad; tienes otra orden activa.'
        : 'El cliente rechazó el presupuesto. Quedas disponible para otra orden.');
}

function resolveBudgetNotice(s, order) {
    for (const n of s.notifications || []) {
        if (n.order === order.id && n.kind === 'budget') {
            n.resolved = true;
            n.read = true;
        }
    }
}

// Los importes de reparación existentes excluyen el diagnóstico para no cobrarlo dos veces.
export function billing(o) {
    const diagnosis = o.diagnosis?.complete ? Number(o.diagnosisFee || 0) : 0;
    const validated = ['Esperando conformidad', 'Entrega pendiente', 'Listo para entrega', 'Entregado'].includes(o.status);
    const labor = validated ? Number(o.work?.labor || 0) : 0;
    const parts = validated ? Math.round(((o.work?.total || 0) - labor) * 100) / 100 : 0;
    const amounts = { diagnosis, labor, parts };
    const payments = o.payments || [];
    const charges = Object.entries(amounts).map(([kind, amount]) => {
        // Historial anterior a esta versión: importes informativos, no deudas nuevas.
        const legacy = o.diagnosisFee === undefined || (o.diagnosisFee === 0 && o.status === 'Entregado' && !payments.length);
        const receipt = payments.find(p => p.kind === kind);
        return { kind, amount, paid: receipt ? receipt.amount : legacy ? amount : 0, receipt };
    });
    const round = n => Math.round(n * 100) / 100;
    const due = round(charges.reduce((sum, c) => sum + c.amount - c.paid, 0));
    return { charges, total: round(diagnosis + labor + parts), paid: round(charges.reduce((sum, c) => sum + c.paid, 0)), due };
}

export function canCollect(o, kind) {
    const charge = billing(o).charges.find(c => c.kind === kind);
    return Boolean(charge && charge.amount > charge.paid &&
        (kind === 'diagnosis' || o.status === 'Listo para entrega'));
}

function requireApproved(o) {
    ok(o.budget?.status === 'Aprobado', 'Primero debe aprobar el presupuesto el cliente.');
}

function approvedRequest(s, q) {
    if (!q.priceOnly) requireApproved(editable(find(s.orders, q.order, 'Orden')));
}

const validateSlot = (s, v, day, time, specialty, exclude = '') => {
    ok(/^\d{4}-\d{2}-\d{2}$/.test(day) && /^\d{2}:\d{2}$/.test(time), 'Fecha u horario inválido.');
    ok(!Number.isNaN(Date.parse(day + 'T00:00:00Z')) && new Date(day + 'T00:00:00Z').toISOString().slice(0, 10) === day && /^([01]\d|2[0-3]):[0-5]\d$/.test(time), 'Fecha u horario inválido.');
    ok(day >= localDay(), 'La fecha no puede ser anterior a hoy.');
    ok(!s.reservations.some(r => r.id !== exclude && r.vehicle === v.id && r.day === day && r.time === time && ['Solicitada', 'Confirmada', 'Asignada', 'En espera', 'Cambio solicitado'].includes(r.status)), 'Ya existe una reserva para ese vehículo y horario.');
    const free = available(s, day, time, specialty, exclude);
    const pending = s.reservations.filter(r => r.id !== exclude && r.day === day && r.time === time && r.specialty === specialty && ['Solicitada', 'Confirmada', 'En espera', 'Cambio solicitado'].includes(r.status)).length;
    ok(free.length > pending, 'Horario no disponible. Seleccione otra fecha u hora.');
};

// La relación 1:N se almacena mediante el identificador del propietario.
function registerClient(s, p) {
    const idn = ci(p.ci);
    ok(/^[A-Z0-9]{5,15}$/.test(idn), 'Documento de identidad inválido.');
    ok(!s.clients.some(c => c.ci === idn), 'El cliente ya está registrado.');
    const email = txt(p.email, 'correo').toLowerCase();
    ok(/^\S+@\S+\.\S+$/.test(email), 'Correo inválido.');
    ok(!s.clients.some(c => c.email.toLowerCase() === email), 'El correo ya está registrado.');
    const phone = txt(p.phone, 'teléfono');
    ok(/^\+?[\d\s-]{7,18}$/.test(phone), 'Teléfono inválido.');
    const c = {
        id: next(s, 'C'),
        ci: idn,
        name: txt(p.name, 'nombre'),
        phone,
        email,
        address: String(p.address || '').trim()
    };
    s.clients.push(c);
    return c;
}

function vehicleYear(value) {
    if (value === '' || value == null) return null;
    const year = num(value, 'Año', true);
    ok(year >= 1886 && year <= new Date().getFullYear() + 1, 'Año del vehículo inválido.');
    return year;
}

function registerVehicle(s, clientId, p) {
    find(s.clients, clientId, 'Cliente');
    const pl = plate(p.plate);
    ok(/^[A-Z0-9]{4,12}$/.test(pl), 'Placa inválida.');
    ok(!s.vehicles.some(v => v.plate === pl), 'La placa ya está registrada.');
    const v = {
        id: next(s, 'V'),
        client: clientId,
        plate: pl,
        brand: txt(p.brand, 'marca'),
        model: txt(p.model, 'modelo'),
        year: vehicleYear(p.year),
        km: num(p.km, 'Kilometraje', true),
        updates: []
    };
    s.vehicles.push(v);
    return v;
}

// Credenciales locales para el prototipo. No sustituyen un servidor de autenticación.
const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const fromHex = hex => Uint8Array.from(hex.match(/.{2}/g), b => parseInt(b, 16));

async function passwordHash(password, salt) {
    ok(globalThis.crypto?.subtle, 'Abra Pistonia mediante HTTPS o Live Server (localhost) para usar las cuentas.');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
        name: 'PBKDF2',
        salt: fromHex(salt),
        iterations: 210000,
        hash: 'SHA-256'
    }, key, 256);
    return toHex(new Uint8Array(bits));
}

async function createCredentials(s, c, p) {
    s.accounts ??= [];
    ok(!s.accounts.some(a => a.client === c.id), 'Este cliente ya tiene una cuenta de acceso.');
    const password = String(p.password ?? '');
    ok(password.length >= 8 && password.length <= 128, 'La contraseña debe tener entre 8 y 128 caracteres.');
    ok(password === p.confirm, 'Las contraseñas no coinciden.');
    ok(globalThis.crypto?.subtle, 'Abra Pistonia mediante HTTPS o Live Server (localhost) para crear una cuenta.');
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await passwordHash(password, salt);
    s.accounts.push({ client: c.id, salt, hash });
}

// El administrador crea una cuenta para un cliente nuevo o activa una ficha existente.
// Se trabaja sobre una copia: si cualquier validación falla, no se guarda nada.
export async function adminCreateAccount(state, p, withVehicle = false) {
    auth(state.session.role, 'Administrador');
    const s = structuredClone(state);
    const c = p.id ? find(s.clients, p.id, 'Cliente') : registerClient(s, p);
    if (withVehicle)
        registerVehicle(s, c.id, p);
    await createCredentials(s, c, p);
    auditChanges(state, s, 'adminCreateAccount', 'Cuenta de acceso creada para ' + c.name + (withVehicle ? ' y vehículo vinculado.' : '.'));
    return s;
}

export async function signup(state, p) {
    const s = structuredClone(state);
    const c = registerClient(s, p);
    await createCredentials(s, c, p);
    s.session.role = 'Cliente';
    s.session.client = c.id;
    auditChanges(state, s, 'signup', 'Cuenta de cliente creada: ' + c.id);
    return s;
}

export async function signin(state, email, password) {
    const c = state.clients.find(c => c.email.toLowerCase() === String(email).trim().toLowerCase());
    const account = (state.accounts || []).find(a => a.client === c?.id);
    ok(account && typeof password === 'string' && password.length <= 128, 'Correo o contraseña incorrectos.');
    ok(await passwordHash(password, account.salt) === account.hash, 'Correo o contraseña incorrectos.');
    const s = structuredClone(state);
    s.session.role = 'Cliente';
    s.session.client = c.id;
    return s;
}

export function act(state, action, p = {}) {
    const s = structuredClone(state);
    const role = s.session.role;
    let msg = '';
    let o, r, v, c, q, part, m;
    switch (action) {
        case 'diagnosisRate': {
            auth(role, 'Administrador');
            const amount = num(p.amount, 'Tarifa de diagnóstico');
            ok(amount > 0 && amount <= 10000, 'Introduce una tarifa positiva válida.');
            s.diagnosisFee = Math.round(amount * 100) / 100;
            ok(s.diagnosisFee > 0, 'La tarifa debe ser al menos Bs 0,01.');
            msg = 'Tarifa actualizada para nuevas reservas; las existentes mantienen su importe.';
            break;
        }
        case 'laborQuote': {
            auth(role, 'Mecánico');
            o = editable(find(s.orders, p.id, 'Orden'));
            assigned(s, role, o);
            ok(o.diagnosis?.complete && ['Diagnosticado', 'Presupuesto rechazado'].includes(o.status), 'Completa el diagnóstico o espera la revisión del presupuesto.');
            const amount = Math.round(num(p.amount, 'Mano de obra') * 100) / 100;
            o.laborQuote = { amount, description: txt(p.description, 'detalle de mano de obra'), at: date(), mechanic: s.session.mechanic };
            notify(s, o, 'Administrador', 'laborQuote', 'Mano de obra cotizada', `El mecánico registró ${money(amount)} de mano de obra para el presupuesto.`);
            msg = 'Mano de obra cotizada y comunicada al administrador.';
            break;
        }
        case 'collect': {
            auth(role, 'Administrador', 'Mecánico');
            o = find(s.orders, p.id, 'Orden');
            if (role === 'Mecánico') {
                assigned(s, role, o);
                ok(p.kind === 'labor', 'El mecánico solo puede registrar el cobro de su mano de obra.');
            }
            ok(canCollect(o, p.kind), 'El concepto no está habilitado para cobro o ya fue pagado.');
            const charge = billing(o).charges.find(c => c.kind === p.kind);
            ok(['Efectivo', 'QR', 'Transferencia', 'Tarjeta'].includes(p.method), 'Selecciona un método de pago.');
            const amount = charge.amount;
            const label = { diagnosis: 'Diagnóstico', labor: 'Mano de obra', parts: 'Repuestos' }[p.kind];
            o.payments ||= [];
            o.payments.push({ id: next(s, 'PAG'), kind: p.kind, amount, method: p.method,
                reference: String(p.reference || '').trim(), at: date(), role, mechanic: role === 'Mecánico' ? s.session.mechanic : '' });
            notify(s, o, 'Cliente', 'payment', 'Pago registrado', `${label}: ${money(amount)} · ${p.method}.`);
            if (role === 'Mecánico') notify(s, o, 'Administrador', 'payment', 'Mano de obra cobrada', `El mecánico registró ${money(amount)} de mano de obra.`);
            msg = `${label}: cobro registrado por ${money(amount)}.`;
            break;
        }
        case 'readNotice':
            {
                const notice = inbox(s).find(n => n.id === p.id);
                ok(notice, 'Notificación no disponible para esta cuenta.');
                notice.read = true;
                event(s, role, 'Notificación leída: ' + notice.id, action, [notice.id]);
                return { state: s, msg: 'Notificación marcada como leída.' };
            }
        case 'client':
            auth(role, 'Administrador');
            c = registerClient(s, p);
            msg = 'Cliente registrado.';
            break;
        case 'clientVehicle':
            auth(role, 'Administrador');
            c = registerClient(s, p);
            registerVehicle(s, c.id, p);
            msg = 'Cliente y vehículo registrados y vinculados correctamente.';
            break;
        case 'editClient':
            auth(role, 'Administrador', 'Cliente');
            c = find(s.clients, p.id, 'Cliente');
            own(s, role, c.id);
            {
                const email = txt(p.email, 'correo').toLowerCase(), phone = txt(p.phone, 'teléfono');
                ok(/^\S+@\S+\.\S+$/.test(email) && /^\+?[\d\s-]{7,18}$/.test(phone), 'Correo o teléfono inválido.');
                ok(!s.clients.some(other => other.id !== c.id && other.email.toLowerCase() === email), 'El correo ya está registrado.');
                Object.assign(c, { name: txt(p.name, 'nombre'), phone, email, address: String(p.address ?? c.address ?? '').trim() });
                msg = 'Datos personales actualizados.';
            }
            break;
        case 'vehicle':
            auth(role, 'Administrador', 'Cliente');
            // Un cliente nunca puede elegir el propietario de un auto nuevo.
            c = find(s.clients, role === 'Cliente' ? s.session.client : p.client, 'Cliente');
            if (role === 'Cliente' && p.client)
                own(s, role, p.client);
            registerVehicle(s, c.id, p);
            msg = 'Vehículo registrado y vinculado al cliente.';
            break;
        case 'editVehicle':
            auth(role, 'Administrador');
            v = find(s.vehicles, p.id, 'Vehículo');
            Object.assign(v, { brand: txt(p.brand, 'marca'), model: txt(p.model, 'modelo'), year: vehicleYear(p.year) });
            msg = 'Ficha del vehículo actualizada.';
            break;
        case 'supplier': {
            auth(role, 'Administrador');
            const provider = p.id ? find(s.suppliers, p.id, 'Proveedor') : { id: next(s, 'P') };
            const name = txt(p.name, 'nombre');
            ok(!s.suppliers.some(x => x.id !== provider.id && x.name.toLowerCase() === name.toLowerCase()), 'Proveedor duplicado.');
            Object.assign(provider, { name, phone: txt(p.phone, 'teléfono'), address: String(p.address || '').trim(), email: String(p.email || '').trim(), specialty: String(p.specialty || '').trim(), enabled: p.enabled !== 'No' });
            ok(!provider.email || /^\S+@\S+\.\S+$/.test(provider.email), 'Correo inválido.');
            if (!p.id) s.suppliers.push(provider);
            msg = 'Proveedor guardado.';
            break;
        }
        case 'editPart':
            auth(role, 'Administrador');
            part = find(s.parts, p.id, 'Repuesto');
            find(s.suppliers, p.supplier, 'Proveedor');
            Object.assign(part, { name: txt(p.name, 'nombre'), description: String(p.description || '').trim(), supplier: p.supplier, price: p.price === '' ? null : num(p.price, 'Precio') });
            msg = 'Catálogo actualizado; los precios históricos se conservan.';
            break;
        case 'km':
            auth(role, 'Administrador', 'Mecánico');
            v = find(s.vehicles, p.id, 'Vehículo');
            if (role === 'Mecánico')
                ok(s.orders.some(o => o.vehicle === v.id && o.mechanic === s.session.mechanic && active(o)), 'Vehículo no asignado a este mecánico.');
            {
                const km = num(p.km, 'Kilometraje', true);
                ok(km >= v.km, 'El kilometraje debe ser igual o mayor al anterior.');
                v.updates.push({
                    at: date(),
                    old: v.km,
                    new: km,
                    by: role === 'Mecánico' ? find(s.mechanics, s.session.mechanic, 'Mecánico').name : role
                });
                v.km = km;
                msg = 'Kilometraje actualizado con fecha y responsable.';
            }
            break;
        case 'reserve':
            auth(role, 'Cliente', 'Administrador');
            v = find(s.vehicles, p.vehicle, 'Vehículo');
            own(s, role, v.client);
            validateSlot(s, v, p.day, p.time, p.specialty);
            s.reservations.push({
                id: next(s, 'RES'),
                vehicle: v.id,
                day: p.day,
                time: p.time,
                specialty: p.specialty,
                reason: txt(p.reason, 'motivo'),
                status: role === 'Cliente' ? 'Solicitada' : 'Confirmada',
                mechanic: '',
                order: '',
                notes: '',
                diagnosisFee: s.diagnosisFee ?? DEFAULT_DIAGNOSIS_FEE
            });
            r = s.reservations.at(-1);
            reserveNotice(s, r, role === 'Cliente' ? 'Administrador' : 'Cliente', role === 'Cliente' ? 'Nueva solicitud de cita' : 'Cita confirmada', `${r.day} · ${r.time} · ${r.reason}`);
            msg = role === 'Cliente' ? 'Solicitud enviada al administrador.' : 'Reserva confirmada. Fecha y hora registradas.';
            break;
        case 'confirmReserve':
            auth(role, 'Administrador');
            r = find(s.reservations, p.id, 'Reserva');
            ok(r.status === 'Solicitada', 'No hay solicitud pendiente.');
            v = find(s.vehicles, r.vehicle, 'Vehículo');
            validateSlot(s, v, r.day, r.time, r.specialty, r.id);
            r.status = 'Confirmada';
            reserveNotice(s, r, 'Cliente', 'Cita confirmada', `${r.day} a las ${r.time}.`);
            msg = 'Reserva confirmada y cliente notificado.';
            break;
        case 'reschedule':
            auth(role, 'Cliente', 'Administrador', 'Mecánico');
            r = find(s.reservations, p.id, 'Reserva');
            v = find(s.vehicles, r.vehicle, 'Vehículo');
            own(s, role, v.client);
            if (r.order) {
                o = find(s.orders, r.order, 'Orden');
                assigned(s, role, o);
                ok(o.status === 'Asignado', 'Solo se puede reprogramar antes del diagnóstico.');
                const candidate = structuredClone(s);
                candidate.orders = candidate.orders.filter(x => x.id !== o.id);
                validateSlot(candidate, v, p.day, p.time, r.specialty, r.id);
                m = find(s.mechanics, o.mechanic, 'Mecánico');
                ok(m.enabled && m.start <= p.time && p.time < m.end, 'El horario está fuera del turno del mecánico.');
                if (role !== 'Administrador') {
                    r.proposed = { day: p.day, time: p.time };
                    r.status = 'Cambio solicitado';
                    reserveNotice(s, r, 'Administrador', 'Cambio de orden asignada solicitado', `${p.day} a las ${p.time}.`);
                    msg = 'Cambio solicitado al administrador.';
                } else {
                    Object.assign(r, {day:p.day,time:p.time,status:'Asignada',proposed:null});
                    reserveNotice(s,r,'Cliente','Nuevo horario confirmado',`${p.day} a las ${p.time}.`);
                    reserveNotice(s,r,'Mecánico','Orden reprogramada',`${p.day} a las ${p.time}.`);
                    msg = 'Orden reprogramada.';
                }
                break;
            }
            ok(role !== 'Mecánico', 'Solo puedes solicitar cambios de órdenes asignadas.');
            ok(['Solicitada', 'Confirmada', 'En espera', 'Cambio solicitado'].includes(r.status), 'Solo se pueden cambiar reservas sin orden asignada.');
            validateSlot(s, v, p.day, p.time, r.specialty, r.id);
            if (role === 'Cliente') {
                r.proposed = { day: p.day, time: p.time };
                r.status = 'Cambio solicitado';
                reserveNotice(s, r, 'Administrador', 'Cambio de horario solicitado', `${p.day} a las ${p.time}.`);
                msg = 'Cambio solicitado al administrador.';
            }
            else {
                Object.assign(r, {
                    day: p.day,
                    time: p.time,
                    status: 'Confirmada',
                    proposed: null
                });
                reserveNotice(s, r, 'Cliente', 'Nuevo horario confirmado', `${r.day} a las ${r.time}.`);
                msg = 'Nuevo horario confirmado.';
            }
            break;
        case 'approveChange':
            auth(role, 'Administrador');
            r = find(s.reservations, p.id, 'Reserva');
            ok(r.status === 'Cambio solicitado' && r.proposed, 'No hay cambio pendiente.');
            v = find(s.vehicles, r.vehicle, 'Vehículo');
            if (r.order) {
                o = find(s.orders, r.order, 'Orden');
                ok(o.status === 'Asignado', 'Ya comenzó el diagnóstico.');
                const candidate = structuredClone(s);
                candidate.orders = candidate.orders.filter(x => x.id !== o.id);
                validateSlot(candidate, v, r.proposed.day, r.proposed.time, r.specialty, r.id);
                m = find(s.mechanics, o.mechanic, 'Mecánico');
                ok(m.enabled && m.start <= r.proposed.time && r.proposed.time < m.end, 'Fuera del turno del mecánico.');
            } else validateSlot(s, v, r.proposed.day, r.proposed.time, r.specialty, r.id);
            Object.assign(r, { ...r.proposed, proposed: null, status: r.order ? 'Asignada' : 'Confirmada' });
            if (r.order) reserveNotice(s, r, 'Mecánico', 'Orden reprogramada', `${r.day} a las ${r.time}.`);
            reserveNotice(s, r, 'Cliente', 'Cambio aprobado', `${r.day} a las ${r.time}.`);
            msg = 'Cambio aprobado y nuevo horario confirmado.';
            break;
        case 'cancel':
            auth(role, 'Administrador', 'Cliente');
            r = find(s.reservations, p.id, 'Reserva');
            v = find(s.vehicles, r.vehicle, 'Vehículo');
            own(s, role, v.client);
            if (r.order) {
                o = find(s.orders, r.order, 'Orden');
                ok(o.status === 'Asignado' && !o.diagnosis, 'No se puede cancelar una orden que ya tiene diagnóstico.');
                o.status = 'Cancelado';
                notify(s,o,'Mecánico','cancelled','Orden cancelada','La cita se canceló antes del diagnóstico; quedas disponible.');
            } else ok(['Solicitada', 'Confirmada', 'En espera', 'Cambio solicitado'].includes(r.status), 'Reserva no disponible para cancelar.');
            r.status = 'Cancelada';
            r.notes = txt(p.reason, 'motivo de cancelación');
            reserveNotice(s, r, role === 'Cliente' ? 'Administrador' : 'Cliente', 'Reserva cancelada', r.notes);
            msg = 'Reserva cancelada; notificación registrada.';
            break;
        case 'assign':
            auth(role, 'Administrador');
            r = find(s.reservations, p.id, 'Reserva');
            ok(['Confirmada', 'En espera'].includes(r.status) && !r.order, 'Orden de trabajo no válida o ya asignada.');
            m = find(s.mechanics, p.mechanic, 'Mecánico');
            ok(available(s, r.day, r.time, r.specialty, r.id).some(x => x.id === m.id), 'No hay disponibilidad del mecánico para esa especialidad y turno.');
            o = {
                id: next(s, 'OT'),
                reservation: r.id,
                vehicle: r.vehicle,
                mechanic: m.id,
                status: 'Asignado',
                diagnosis: null,
                diagnosisFee: r.diagnosisFee ?? s.diagnosisFee ?? DEFAULT_DIAGNOSIS_FEE,
                payments: [],
                budget: null,
                work: null,
                deliveryNotes: '',
                history: [],
                created: date()
            };
            s.orders.push(o);
            Object.assign(r, { mechanic: m.id, order: o.id, status: 'Asignada' });
            notify(s, o, 'Mecánico', 'assigned', 'Nueva orden asignada', `${r.day} a las ${r.time}: ${r.reason}`);
            msg = `Orden ${o.id} asignada; turno y trabajo notificados.`;
            break;
        case 'wait':
            auth(role, 'Administrador');
            r = find(s.reservations, p.id, 'Reserva');
            ok(['Confirmada', 'En espera'].includes(r.status), 'Reserva no válida.');
            r.status = 'En espera';
            r.notes = 'Sin asignación de mecánico';
            msg = 'Orden en espera; falta de disponibilidad registrada.';
            break;
        case 'diagnosis':
            auth(role, 'Mecánico', 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            assigned(s, role, o);
            ok(['Asignado', 'Diagnosticado', 'Presupuestado', 'Presupuesto rechazado'].includes(o.status), 'El diagnóstico ya no puede modificarse en esta etapa.');
            {
                ok(!o.diagnosis?.complete || p.complete === 'Sí', 'Un diagnóstico finalizado no puede volver a incompleto.');
                const has = p.has === 'Sí';
                o.diagnosis = {
                    condition: txt(p.condition, 'estado del vehículo'),
                    has,
                    faults: has ? txt(p.faults, 'fallas') : 'Sin fallas detectadas',
                    cause: has ? txt(p.cause, 'causa probable') : 'No aplica',
                    tasks: txt(p.tasks, 'trabajos necesarios'),
                    estimate: num(p.estimate, 'Costo estimado'),
                    complete: p.complete === 'Sí',
                    at: date(),
                    mechanic: o.mechanic
                };
                resolveBudgetNotice(s, o);
                if (o.budget) {
                    o.budgetHistory ||= [];
                    o.budgetHistory.push(structuredClone(o.budget));
                }
                o.budget = null;
                o.laborQuote = null;
                o.status = 'Diagnosticado';
                msg = 'Diagnóstico guardado con fecha y mecánico responsable.';
            }
            break;
        case 'budget':
            auth(role, 'Administrador');
            o = find(s.orders, p.id, 'Orden');
            const revisingRejected = o.status === 'Cancelado' && o.budget?.status === 'Rechazado';
            if (revisingRejected) {
                ok(p.reopen === true, 'Confirma que deseas reactivar la orden rechazada.');
                m = find(s.mechanics, o.mechanic, 'Mecánico');
                ok(m.enabled && !mechanicBusy(s, m.id, o.id), 'El mecánico está ocupado o no disponible. No se puede reactivar la orden.');
                ok(!s.orders.some(other => other.id !== o.id && other.vehicle === o.vehicle && active(other)), 'El vehículo tiene otra orden activa.');
            } else {
                editable(o);
            }
            ok((revisingRejected || ['Diagnosticado', 'Presupuestado', 'Presupuesto rechazado'].includes(o.status)) && o.diagnosis?.complete, 'Solicite al mecánico completar el diagnóstico.');
            {
                const labor = num(p.labor, 'Mano de obra');
                const items = (p.items || []).filter(x => x.part).map(x => {
                    part = find(s.parts, x.part, 'Repuesto');
                    const qty = num(x.qty, 'Cantidad', true);
                    ok(qty > 0, 'Cantidad debe ser mayor que cero.');
                    ok(part.price !== null, 'Precio no disponible: solicite cotización al proveedor.');
                    return {
                        part: part.id,
                        name: part.name,
                        qty,
                        price: part.price
                    };
                });
                ok(new Set(items.map(x => x.part)).size === items.length, 'No repita repuestos en el presupuesto.');
                // Conserva la respuesta anterior y el cargo de diagnóstico al corregir un presupuesto.
                if (o.budget) {
                    o.budgetHistory ||= [];
                    o.budgetHistory.push(structuredClone(o.budget));
                }
                if (revisingRejected) {
                    r = find(s.reservations, o.reservation, 'Reserva');
                    r.status = 'Asignada';
                    r.notes = 'Orden reactivada para nueva autorización';
                    o.cancelReason = '';
                    o.cancelledAt = null;
                    notify(s, o, 'Mecánico', 'assigned', 'Orden reactivada', 'Se presentó un presupuesto corregido; espera la nueva autorización del cliente.');
                }
                o.budget = {
                    revision: next(s, 'PRE'),
                    labor,
                    items,
                    total: total(labor, items),
                    diagnosisFee: billing(o).charges[0].amount,
                    status: 'Pendiente',
                    at: date()
                };
                o.status = 'Presupuestado';
                resolveBudgetNotice(s, o);
                notify(s, o, 'Cliente', 'budget', 'Presupuesto por aprobar',
                    `Reparación: ${money(o.budget.total)}. Diagnóstico independiente: ${money(o.budget.diagnosisFee)}. Total si aceptas: ${money(o.budget.total + o.budget.diagnosisFee)}. Si rechazas, solo corresponde el diagnóstico.`);
                msg = 'Presupuesto enviado al cliente. Compra y reparación bloqueadas hasta su aprobación.';
            }
            break;
        case 'budgetDecision':
            auth(role, 'Cliente');
            o = editable(find(s.orders, p.id, 'Orden'));
            v = find(s.vehicles, o.vehicle, 'Vehículo');
            own(s, role, v.client);
            ok(o.status === 'Presupuestado' && o.budget?.status === 'Pendiente', 'No hay presupuesto pendiente.');
            ok(typeof p.accept === 'boolean', 'Selecciona aprobar o rechazar.');
            if (p.version) ok((o.budget.revision || o.budget.at) === p.version, 'El presupuesto cambió. Revísalo nuevamente.');
            o.budget.decisionAt = date();
            o.budget.decidedBy = s.session.client;
            o.budget.reason = String(p.reason || '').trim();
            o.budget.status = p.accept ? 'Aprobado' : 'Rechazado';
            o.status = p.accept ? 'Autorizado' : 'Presupuesto rechazado';
            resolveBudgetNotice(s, o);
            notify(s, o, 'Administrador', 'decision', p.accept ? 'Presupuesto aprobado' : 'Presupuesto rechazado',
                `${find(s.clients, v.client, 'Cliente').name} ${p.accept ? 'autorizó' : 'rechazó'} el presupuesto de ${money(o.budget.total)}.${o.budget.reason ? ' Motivo: ' + o.budget.reason : ''}`);
            if (p.accept) {
                notify(s, o, 'Mecánico', 'authorized', 'Orden autorizada', 'El cliente aprobó el presupuesto. Puedes solicitar repuestos si son necesarios y realizar el mantenimiento.');
            } else {
                cancelRejectedRepair(s, o);
            }
            msg = p.accept ? 'Presupuesto aprobado. Administrador y mecánico notificados.'
                : 'Presupuesto rechazado. Reparación cancelada y mecánico liberado de esta orden. Solo corresponde el diagnóstico.';
            break;
        case 'cancelOrder':
            auth(role, 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            ok(o.status === 'Presupuesto rechazado', 'Solo se puede cancelar una orden con presupuesto rechazado.');
            cancelRejectedRepair(s, o);
            msg = 'Orden cancelada; mecánico liberado. El diagnóstico sigue siendo cobrable.';
            break;
        case 'request':
            auth(role, 'Mecánico', 'Administrador');
            o = editable(find(s.orders, p.order, 'Orden'));
            assigned(s, role, o);
            requireApproved(o);
            ok(['Autorizado', 'En reparación'].includes(o.status), 'Primero autorice el presupuesto.');
            part = find(s.parts, p.part, 'Repuesto');
            {
                const qty = num(p.qty, 'Cantidad', true);
                ok(qty > 0, 'Cantidad debe ser mayor que cero.');
                q = {
                    id: next(s, 'SOL'),
                    order: o.id,
                    part: part.id,
                    qty,
                    supplier: part.supplier,
                    status: '',
                    quote: null,
                    at: date()
                };
                if (part.stock >= qty) {
                    ok(part.price !== null, 'Solicite primero el precio del repuesto al administrador.');
                    part.stock -= qty;
                    q.status = 'Entregado';
                    q.unitPrice = part.price ?? 0;
                    msg = 'Repuesto separado del inventario y entregado al mecánico.';
                }
                else {
                    const supplier = s.suppliers.find(x => x.id === part.supplier && x.enabled);
                    q.status = supplier ? 'Solicitada' : 'No disponible';
                    msg = supplier ? 'Stock insuficiente; solicitud de cotización creada.' : 'Repuesto no disponible; administrador notificado.';
                }
                s.requests.push(q);
                if (q.status === 'No disponible') notify(s,o,'Administrador','part','Repuesto no disponible',part.name);
                o.status = 'En reparación';
            }
            break;
        case 'priceRequest':
            auth(role, 'Administrador');
            part = find(s.parts, p.part, 'Repuesto');
            {
                const sup = s.suppliers.find(x => x.id === part.supplier && x.enabled);
                s.requests.push({
                    id: next(s, 'SOL'),
                    order: 'Consulta de precio',
                    part: part.id,
                    qty: 1,
                    supplier: part.supplier,
                    status: sup ? 'Solicitada' : 'No disponible',
                    quote: null,
                    priceOnly: true,
                    at: date()
                });
                msg = sup ? 'Consulta de precio enviada al proveedor.' : 'Proveedor no disponible; administrador notificado.';
            }
            break;
        case 'quote':
            auth(role, 'Proveedor', 'Administrador');
            q = find(s.requests, p.id, 'Solicitud');
            ok(q.status === 'Solicitada', 'La solicitud no admite cotización.');
            if (role === 'Proveedor')
                ok(q.supplier === s.session.supplier, 'Solicitud de otro proveedor.');
            if (p.available === 'No') {
                q.status = 'No disponible';
                msg = 'Proveedor sin disponibilidad; administrador notificado.';
            }
            else {
                q.quote = { price: num(p.price, 'Precio unitario'), days: num(p.days, 'Plazo en días', true) };
                q.status = 'Cotizada';
                msg = 'Precio y plazo registrados.';
            }
            break;
        case 'quoteDecision':
            auth(role, 'Administrador');
            q = find(s.requests, p.id, 'Solicitud');
            approvedRequest(s, q);
            ok(q.status === 'Cotizada', 'No hay cotización pendiente.');
            if (q.priceOnly && p.accept) {
                part = find(s.parts, q.part, 'Repuesto');
                part.price = q.quote.price;
                q.status = 'Precio actualizado';
                msg = 'Precio de catálogo actualizado con la cotización.';
            }
            else {
                q.status = p.accept ? 'Pedido emitido' : 'Anulada';
                msg = p.accept ? 'Pedido emitido al proveedor.' : 'Solicitud de reposición anulada.';
            }
            break;
        case 'dispatch':
            auth(role, 'Proveedor', 'Administrador');
            q = find(s.requests, p.id, 'Solicitud');
            approvedRequest(s, q);
            if (role === 'Proveedor')
                ok(q.supplier === s.session.supplier, 'Solicitud de otro proveedor.');
            ok(q.status === 'Pedido emitido', 'Pedido no disponible para despacho.');
            q.status = 'Enviado';
            msg = 'Proveedor registró el despacho del repuesto.';
            break;
        case 'receive':
            auth(role, 'Administrador');
            q = find(s.requests, p.id, 'Solicitud');
            approvedRequest(s, q);
            ok(['Pedido emitido', 'Enviado'].includes(q.status), 'No hay pedido por recibir.');
            ok(p.verified === 'Sí', 'Verifique cantidad y estado antes de recibir.');
            part = find(s.parts, q.part, 'Repuesto');
            part.stock += q.qty;
            part.price = q.quote.price;
            q.unitPrice = q.quote.price;
            q.status = 'Recibido';
            msg = 'Repuesto recibido y verificado; inventario actualizado.';
            break;
        case 'deliverPart':
            auth(role, 'Administrador');
            q = find(s.requests, p.id, 'Solicitud');
            approvedRequest(s, q);
            ok(q.status === 'Recibido', 'Primero registre la recepción.');
            part = find(s.parts, q.part, 'Repuesto');
            ok(part.stock >= q.qty, 'Stock insuficiente para entregar.');
            part.stock -= q.qty;
            q.status = 'Entregado';
            msg = 'Repuesto entregado al mecánico.';
            break;
        case 'part':
            auth(role, 'Administrador');
            {
                const sku = txt(p.sku, 'código').toUpperCase();
                ok(!s.parts.some(x => x.sku === sku), 'Código de repuesto duplicado.');
                find(s.suppliers, p.supplier, 'Proveedor');
                s.parts.push({
                    id: next(s, 'R'),
                    sku,
                    name: txt(p.name, 'repuesto'),
                    description: String(p.description || '').trim(),
                    stock: num(p.stock, 'Stock', true),
                    price: p.price === '' ? null : num(p.price, 'Precio'),
                    supplier: p.supplier
                });
                msg = 'Repuesto incorporado al inventario.';
            }
            break;
        case 'partPrice':
            auth(role, 'Administrador');
            part = find(s.parts, p.id, 'Repuesto');
            part.price = num(p.price, 'Precio');
            msg = 'Precio de repuesto actualizado según cotización.';
            break;
        case 'work':
            auth(role, 'Mecánico', 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            assigned(s, role, o);
            requireApproved(o);
            ok(['Autorizado', 'En reparación', 'Revisión pendiente'].includes(o.status), 'El servicio debe estar autorizado y no estar terminado.');
            {
                const req = s.requests.filter(q => q.order === o.id);
                ok(!req.some(q => ['Solicitada', 'Cotizada', 'Pedido emitido', 'Enviado', 'Recibido'].includes(q.status)), 'Existen solicitudes de repuestos pendientes.');
                const items = req.filter(q => q.status === 'Entregado').map(q => ({
                    part: q.part,
                    name: find(s.parts, q.part, 'Repuesto').name,
                    qty: q.qty,
                    price: q.unitPrice
                }));
                const labor = num(p.labor, 'Mano de obra');
                const complete = p.complete === 'Sí';
                if (!complete) ok(!mechanicBusy(s, o.mechanic, o.id), 'El mecánico está ocupado en otra orden. No se puede reabrir el trabajo.');
                const wasComplete = o.work?.complete === true && o.status !== 'Revisión pendiente';
                o.work = {
                    startedAt: o.work?.startedAt || date(),
                    finishedAt: complete ? date() : null,
                    km: find(s.vehicles, o.vehicle, 'Vehículo').km,
                    tasks: txt(p.tasks, 'trabajo realizado'),
                    observations: txt(p.observations, 'observaciones'),
                    labor,
                    items,
                    total: total(labor, items),
                    complete,
                    at: date()
                };
                o.status = o.work.complete ? 'Trabajo registrado' : 'En reparación';
                if (complete && !wasComplete) notify(s, o, 'Administrador', 'finished', 'Trabajo terminado', 'El mecánico terminó la reparación y queda disponible. La orden sigue pendiente de validación y entrega.');
                msg = complete ? 'Servicio registrado; mecánico disponible para otra orden.' : 'Trabajos pendientes registrados; mecánico ocupado.';
            }
            break;
        case 'validateWork':
            auth(role, 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            ok(o.status === 'Trabajo registrado' && o.work?.complete, 'El trabajo aún no está terminado.');
            if (!p.accept) ok(!mechanicBusy(s, o.mechanic, o.id), 'El mecánico ya está ocupado en otra orden. Espera a que termine antes de solicitar revisión.');
            o.status = p.accept ? 'Esperando conformidad' : 'Revisión pendiente';
            o.deliveryNotes = p.accept ? 'Costos y trabajos validados' : txt(p.reason, 'observaciones de revisión');
            if (p.accept) notify(s, o, 'Cliente', 'delivery', 'Vehículo listo para revisión', 'El trabajo fue validado. Revisa los costos y confirma la entrega.');
            msg = p.accept ? 'Costos y trabajos validados; conformidad solicitada.' : 'Revisión de importes o trabajos solicitada.';
            break;
        case 'conform':
            auth(role, 'Cliente', 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            v = find(s.vehicles, o.vehicle, 'Vehículo');
            own(s, role, v.client);
            ok(o.status === 'Esperando conformidad', 'No hay conformidad pendiente.');
            o.status = p.accept ? 'Listo para entrega' : 'Entrega pendiente';
            if (p.accept) notify(s, o, 'Administrador', 'conform', 'Entrega autorizada', `El cliente autorizó la entrega. Saldo pendiente: ${money(billing(o).due)}.`);
            o.deliveryNotes = p.accept ? 'Cliente autoriza entrega' : txt(p.reason, 'observaciones');
            msg = p.accept ? 'Cliente autorizó la entrega.' : 'Observaciones registradas; entrega pendiente.';
            break;
        case 'reopen':
            auth(role, 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            ok(o.status === 'Entrega pendiente', 'No hay entrega pendiente.');
            o.status = 'Esperando conformidad';
            msg = 'Se solicitó nuevamente conformidad.';
            break;
        case 'close':
            auth(role, 'Administrador');
            o = editable(find(s.orders, p.id, 'Orden'));
            ok(o.status === 'Listo para entrega' && o.work?.complete, 'Falta autorización del cliente o trabajo completo.');
            if (o.diagnosisFee > 0) ok(billing(o).due === 0, 'Registre los cobros pendientes antes de entregar el vehículo.');
            o.status = 'Entregado';
            o.closed = date();
            v = find(s.vehicles, o.vehicle, 'Vehículo');
            const finalKm = p.km === undefined ? v.km : num(p.km, 'Kilometraje final', true);
            ok(finalKm >= v.km, 'El kilometraje debe ser igual o mayor al anterior.');
            if (finalKm !== v.km) v.updates.push({ at: date(), old: v.km, new: finalKm, by: actorId(s) });
            v.km = finalKm;
            o.work.km = finalKm;
            o.closedBy = actorId(s);
            o.closureObservations = String(p.observations || '').trim();
            r = find(s.reservations, o.reservation, 'Reserva');
            r.status = 'Finalizada';
            notify(s, o, 'Cliente', 'delivered', 'Servicio finalizado', 'El vehículo fue entregado y su historial actualizado.');
            msg = 'Orden cerrada, historial actualizado y vehículo entregado.';
            break;
        default:
            throw Error('Acción desconocida.');
    }
    if (o && o.history)
        o.history.push({ at: date(), role, actor: actorId(s), action, msg });
    auditChanges(state, s, action, msg);
    return { state: s, msg };
}

// Consultas puras reutilizables por la interfaz y las pruebas.
export function historyBy(state, vehicles, orders, query = '') {
    const key = String(query).trim().toUpperCase().replace(/[\s-]/g, '');
    return vehicles.filter(v => !key || v.plate.toUpperCase().replace(/[\s-]/g, '').includes(key) || state.clients.find(c => c.id === v.client)?.ci.includes(key)).map(v => ({ vehicle: v, records: orders.filter(o => o.vehicle === v.id && o.status === 'Entregado').sort((a,b) => b.closed.localeCompare(a.closed)) }));
}

export function operationalReport(reservations, orders, from = '', to = '') {
    const inRange = day => (!from || day >= from) && (!to || day <= to);
    return {
        reservations: reservations.filter(r => inRange(r.day)),
        diagnoses: orders.filter(o => o.diagnosis?.complete && inRange(o.diagnosis.at.slice(0,10))),
        services: orders.filter(o => o.status === 'Entregado' && inRange(o.closed.slice(0,10)))
    };
}
