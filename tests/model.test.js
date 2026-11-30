import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, demoSeed, act, localDay, available, mechanicBusy, inbox, billing, canCollect } from '../js/model.js';
const run = (s, a, p) => act(s, a, p).state;
const setRole = (s, role) => {
    s.session.role = role;
    return s;
};

function assigned() {
    let s = seed();
    return run(s, 'assign', { id: 'RES-0005', mechanic: 'M-0001' });
}

function authorized() {
    let s = assigned();
    const id = s.orders[0].id;
    s = run(s, 'diagnosis', {
        id,
        condition: 'Revisión',
        has: 'Sí',
        faults: 'Frenos',
        cause: 'Desgaste',
        tasks: 'Cambiar frenos',
        estimate: 200,
        complete: 'Sí'
    });
    s = run(s, 'budget', { id, labor: 200, items: [{ part: 'R-0003', qty: 1 }] });
    setRole(s, 'Cliente');
    s = run(s, 'budgetDecision', { id, accept: true });
    setRole(s, 'Administrador');
    return s;
}
test('Cliente, duplicidad, vehículo y kilometraje', () => {
    let s = seed();
    s = run(s, 'client', {
        ci: '12345699',
        name: 'Prueba',
        email: 'a@b.com',
        phone: '70111222'
    });
    const c = s.clients.at(-1);
    assert.throws(() => run(s, 'client', {
        ci: c.ci,
        name: 'A',
        email: 'a@b.com',
        phone: '70111222'
    }), /registrado/);
    s = run(s, 'vehicle', {
        client: c.id,
        plate: '5555AAA',
        brand: 'Ford',
        model: 'Fiesta',
        km: 10
    });
    const v = s.vehicles.at(-1);
    assert.throws(() => run(s, 'vehicle', {
        client: c.id,
        plate: v.plate,
        brand: 'Ford',
        model: 'Fiesta',
        km: 10
    }), /registrada/);
    assert.throws(() => run(s, 'km', { id: v.id, km: 9 }), /igual o mayor/);
    s = run(s, 'km', { id: v.id, km: 15 });
    assert.equal(s.vehicles.at(-1).updates[0].new, 15);
});
test('Reserva, cambio, cancelación, horario inválido y asignación', () => {
    let s = seed();
    assert.throws(() => run(s, 'reserve', {
        vehicle: 'V-0004',
        day: localDay(),
        time: '23:00',
        specialty: 'Mecánica general',
        reason: 'Prueba'
    }), /Horario no disponible/);
    s = run(s, 'reserve', {
        vehicle: 'V-0004',
        day: localDay(),
        time: '11:00',
        specialty: 'Mecánica general',
        reason: 'Prueba'
    });
    const id = s.reservations.at(-1).id;
    s.session.client = 'C-0002';
    setRole(s, 'Cliente');
    s = run(s, 'reschedule', { id, day: localDay(), time: '12:00' });
    assert.equal(s.reservations.at(-1).status, 'Cambio solicitado');
    setRole(s, 'Administrador');
    s = run(s, 'approveChange', { id });
    assert.equal(s.reservations.at(-1).time, '12:00');
    s = run(s, 'cancel', { id, reason: 'Prueba' });
    assert.equal(s.reservations.at(-1).status, 'Cancelada');
    assert.throws(() => run(s, 'assign', { id: 'RES-0005', mechanic: 'M-0002' }), /disponibilidad/);
    s = run(s, 'assign', { id: 'RES-0005', mechanic: 'M-0001' });
    assert.equal(s.orders.length, 1);
});
test('Diagnóstico incompleto bloquea presupuesto, rechazo permite revisión', () => {
    let s = assigned(), id = s.orders[0].id;
    assert.throws(() => run(s, 'budget', { id, labor: 20, items: [] }), /diagnóstico/);
    s = run(s, 'diagnosis', {
        id,
        condition: 'Correcto',
        has: 'No',
        tasks: 'Revisión',
        estimate: 100,
        complete: 'Sí'
    });
    s = run(s, 'budget', { id, labor: 100, items: [{ part: 'R-0001', qty: 2 }] });
    assert.equal(s.orders[0].budget.total, 270);
    setRole(s, 'Cliente');
    s = run(s, 'budgetDecision', { id, accept: false });
    setRole(s, 'Administrador');
    assert.equal(s.orders[0].status, 'Cancelado');
    assert.equal(s.orders[0].budget.status, 'Rechazado');
    s = run(s, 'budget', { id, labor: 90, items: [], reopen: true });
    assert.equal(s.orders[0].budget.total, 90);
});
test('Flujo integral: repuesto sin stock, proveedor, recepción, entrega, revisión, conformidad e historial', () => {
    let s = authorized(), id = s.orders[0].id;
    setRole(s, 'Mecánico');
    s = run(s, 'request', { order: id, part: 'R-0003', qty: 1 });
    const q = s.requests.at(-1).id;
    assert.equal(s.requests.at(-1).status, 'Solicitada');
    assert.throws(() => run(s, 'work', {
        id,
        tasks: 'Trabajo',
        observations: 'OK',
        labor: 200,
        complete: 'Sí'
    }), /pendientes/);
    setRole(s, 'Proveedor');
    s.session.supplier = 'P-0002';
    s = run(s, 'quote', {
        id: q,
        available: 'Sí',
        price: 310,
        days: 2
    });
    setRole(s, 'Administrador');
    s = run(s, 'quoteDecision', { id: q, accept: true });
    setRole(s, 'Proveedor');
    s = run(s, 'dispatch', { id: q });
    setRole(s, 'Administrador');
    s = run(s, 'receive', { id: q, verified: 'Sí' });
    assert.equal(s.parts[2].stock, 1);
    s = run(s, 'deliverPart', { id: q });
    assert.equal(s.parts[2].stock, 0);
    setRole(s, 'Mecánico');
    s = run(s, 'request', { order: id, part: 'R-0001', qty: 1 });
    assert.equal(s.parts[0].stock, 11);
    s = run(s, 'work', {
        id,
        tasks: 'Frenos y filtro',
        observations: 'OK',
        labor: 200,
        complete: 'Sí'
    });
    assert.equal(s.orders[0].work.total, 595);
    setRole(s, 'Administrador');
    s = run(s, 'validateWork', { id, accept: false, reason: 'Revisar' });
    s = run(s, 'work', {
        id,
        tasks: 'Frenos y filtro',
        observations: 'Revisado',
        labor: 200,
        complete: 'Sí'
    });
    s = run(s, 'validateWork', { id, accept: true });
    setRole(s, 'Cliente');
    s = run(s, 'conform', { id, accept: false, reason: 'Revisar acabado' });
    setRole(s, 'Administrador');
    s = run(s, 'reopen', { id });
    setRole(s, 'Cliente');
    s = run(s, 'conform', { id, accept: true });
    setRole(s, 'Administrador');
    assert.throws(() => run(s, 'close', { id }), /cobros pendientes/);
    for (const kind of ['diagnosis', 'labor', 'parts']) s = run(s, 'collect', { id, kind, method: 'QR' });
    s = run(s, 'close', { id });
    assert.equal(s.orders[0].status, 'Entregado');
    assert.equal(s.reservations[0].status, 'Finalizada');
    assert.throws(() => run(s, 'close', { id }), /cerrada/);
});
test('Permisos y consulta de precio previa al presupuesto', () => {
    let s = seed();
    setRole(s, 'Cliente');
    assert.throws(() => run(s, 'client', {}), /permiso/);
    setRole(s, 'Administrador');
    s = run(s, 'part', {
        sku: 'NUEVO',
        name: 'Motor',
        stock: 0,
        price: '',
        supplier: 'P-0001'
    });
    let p = s.parts.at(-1);
    s = run(s, 'priceRequest', { part: p.id });
    let q = s.requests.at(-1);
    setRole(s, 'Proveedor');
    s = run(s, 'quote', {
        id: q.id,
        available: 'Sí',
        price: 123,
        days: 1
    });
    setRole(s, 'Administrador');
    s = run(s, 'quoteDecision', { id: q.id, accept: true });
    assert.equal(s.parts.at(-1).price, 123);
});

test('Datos de ejemplo: historial de tres servicios con kilometraje independiente', () => {
    const state = demoSeed();
    const history = state.orders.filter(o => o.vehicle === 'V-0003' && o.status === 'Entregado');
    assert.equal(history.length, 3);
    assert.deepEqual(history.map(o => o.work.km), [70200, 75000, 82500]);
    assert.equal(state.vehicles[0].km, 82500);
    assert.equal(state.reservations[0].status, 'Confirmada');
});

test('El mecánico solo puede actualizar kilometraje de un vehículo asignado', () => {
    let state = seed();
    setRole(state, 'Mecánico');
    assert.throws(() => run(state, 'km', { id: 'V-0003', km: 50000 }), /no asignado/);
    state = assigned();
    setRole(state, 'Mecánico');
    state = run(state, 'km', { id: 'V-0003', km: 50000 });
    assert.equal(state.vehicles[0].km, 50000);
    assert.throws(() => run(state, 'km', { id: 'V-0004', km: 70000 }), /no asignado/);
});

test('Registro conjunto: propietario y vehículo, asociación múltiple y guardado atómico', () => {
    const original = seed();
    const data = {
        ci: '98765432', name: 'Cliente nuevo', phone: '70123456', email: 'nuevo@example.com',
        plate: '4567ZZZ', brand: 'Toyota', model: 'Yaris', km: 100
    };
    assert.throws(() => run(original, 'clientVehicle', { ...data, plate: '4582ABC' }), /registrada/);
    assert.equal(original.clients.length, 2);
    assert.equal(original.vehicles.length, 2);
    let s = run(original, 'clientVehicle', data);
    const c = s.clients.at(-1);
    const v = s.vehicles.at(-1);
    assert.equal(v.client, c.id);
    s = run(s, 'vehicle', { ...data, client: c.id, plate: '4568ZZZ' });
    assert.equal(s.vehicles.filter(x => x.client === c.id).length, 2);
    assert.throws(() => run(s, 'vehicle', { ...data, client: 'inexistente', plate: '4569ZZZ' }), /no encontrado/);
    assert.throws(() => run(s, 'clientVehicle', { ...data, plate: '4570ZZZ' }), /registrado/);
    s.session.role = 'Cliente';
    s.session.client = c.id;
    assert.throws(() => run(s, 'reserve', { vehicle: 'V-0004', day: localDay(), time: '11:00', specialty: 'Mecánica general', reason: 'Prueba' }), /cuenta/);
    s = run(s, 'reserve', { vehicle: v.id, day: localDay(), time: '11:00', specialty: 'Mecánica general', reason: 'Prueba' });
    assert.equal(s.reservations.at(-1).vehicle, v.id);
});

// Registro y acceso de clientes: identidad, contraseña y propiedad de vehículos.
test('Registro de cuenta, acceso por correo y validaciones', async () => {
    const original = seed();
    const p = { ci: '22223333', name: 'Cliente nuevo', phone: '70012345', email: 'nuevo@example.com', password: 'Prueba2026!', confirm: 'Prueba2026!' };
    const { signup, signin } = await import('../js/model.js');
    await assert.rejects(signup(original, { ...p, confirm: 'otra' }), /no coinciden/);
    await assert.rejects(signup(original, { ...p, email: 'LUCIA@example.com' }), /correo ya está registrado/);
    const s = await signup(original, p);
    assert.equal(original.clients.length, 2);
    assert.equal(s.session.role, 'Cliente');
    assert.equal(s.accounts[0].client, s.session.client);
    assert.equal(s.accounts[0].hash.length, 64);
    assert.ok(!JSON.stringify(s).includes(p.password));
    await assert.rejects(signin(s, p.email, 'incorrecta'), /incorrectos/);
    const logged = await signin(s, 'NUEVO@example.com', p.password);
    assert.equal(logged.session.client, s.session.client);
    await assert.rejects(signup(s, { ...p, ci: '22224444' }), /correo ya está registrado/);
    await assert.rejects(signup(s, { ...p, email: 'otro@example.com' }), /cliente ya está registrado/);
});

test('Cliente añade varios vehículos propios y no puede vincular autos a otros clientes', async () => {
    const { signup } = await import('../js/model.js');
    let s = await signup(seed(), { ci: '22223333', name: 'Cliente nuevo', phone: '70012345', email: 'nuevo@example.com', password: 'Prueba2026!', confirm: 'Prueba2026!' });
    const owner = s.session.client;
    const car = { plate: '7777ABC', brand: 'Toyota', model: 'Yaris', km: 5000 };
    s = run(s, 'vehicle', car);
    s = run(s, 'vehicle', { ...car, plate: '7778ABC', client: owner });
    assert.equal(s.vehicles.filter(v => v.client === owner).length, 2);
    assert.throws(() => run(s, 'vehicle', { ...car, plate: '7779ABC', client: 'C-0001' }), /propia cuenta/);
    assert.throws(() => run(s, 'vehicle', { ...car, plate: '4582ABC' }), /placa ya está registrada/);
    assert.throws(() => run(s, 'reserve', { vehicle: 'V-0003', day: localDay(), time: '11:00', specialty: 'Mecánica general', reason: 'Prueba' }), /propia cuenta/);
    s = run(s, 'reserve', { vehicle: s.vehicles.at(-1).id, day: localDay(), time: '11:00', specialty: 'Mecánica general', reason: 'Prueba' });
    assert.equal(s.reservations.at(-1).vehicle, s.vehicles.at(-1).id);
});

test('Administrador crea cliente, cuenta y primer auto en una sola operación', async () => {
    const { adminCreateAccount, signin } = await import('../js/model.js');
    const original = seed();
    const p = { ci: '33334444', name: 'Cliente administrador', phone: '70012345', email: 'admincliente@example.com', password: 'Demo1234!', confirm: 'Demo1234!', plate: '5555AAA', brand: 'Toyota', model: 'Yaris', km: 500 };
    await assert.rejects(adminCreateAccount(original, { ...p, plate: '4582ABC' }, true), /placa ya está registrada/);
    await assert.rejects(adminCreateAccount(original, { ...p, confirm: 'error' }, true), /no coinciden/);
    assert.equal(original.clients.length, 2);
    assert.equal(original.accounts.length, 0);
    let s = await adminCreateAccount(original, p, true);
    const c = s.clients.at(-1);
    assert.equal(s.session.role, 'Administrador');
    assert.equal(s.vehicles.at(-1).client, c.id);
    assert.equal(s.accounts.at(-1).client, c.id);
    s = run(s, 'vehicle', { ...p, client: c.id, plate: '5556AAA' });
    const logged = await signin(s, p.email, p.password);
    assert.equal(logged.session.client, c.id);
    assert.equal(logged.vehicles.filter(v => v.client === c.id).length, 2);
    await assert.rejects(adminCreateAccount(logged, { id: 'C-0001', ...p }), /permiso/);
});

test('Administrador activa una cuenta de cliente existente sin duplicar su ficha o vehículos', async () => {
    const { adminCreateAccount, signin } = await import('../js/model.js');
    const p = { id: 'C-0001', password: 'Demo1234!', confirm: 'Demo1234!' };
    const s = await adminCreateAccount(seed(), p);
    assert.equal(s.clients.length, 2);
    assert.equal(s.vehicles.length, 2);
    assert.equal((await signin(s, 'lucia@example.com', p.password)).session.client, p.id);
    await assert.rejects(adminCreateAccount(s, p), /ya tiene una cuenta/);
});


test('Presupuesto notifica exclusivamente al propietario y bloquea trabajo y compra hasta aprobación', () => {
    let s = assigned();
    const id = s.orders[0].id;
    s = run(s, 'diagnosis', { id, condition: 'Correcto', has: 'No', tasks: 'Revisión', estimate: 100, complete: 'Sí' });
    s = run(s, 'budget', { id, labor: 100, items: [] });
    assert.throws(() => run(s, 'budgetDecision', { id, accept: true }), /permiso/);
    assert.throws(() => run(s, 'request', { order: id, part: 'R-0001', qty: 1 }), /aprobar/);
    assert.throws(() => run(s, 'work', { id }), /aprobar/);
    setRole(s, 'Cliente');
    s.session.client = 'C-0002';
    assert.equal(inbox(s).length, 0);
    assert.throws(() => run(s, 'budgetDecision', { id, accept: true }), /propia cuenta/);
    s.session.client = 'C-0001';
    assert.equal(inbox(s).length, 1);
    const notification = inbox(s)[0];
    s = run(s, 'readNotice', { id: notification.id });
    assert.equal(inbox(s)[0].read, true);
    s = run(s, 'budgetDecision', { id, accept: false, reason: 'Muy caro' });
    assert.equal(inbox(s).find(n => n.id === notification.id).resolved, true);
    setRole(s, 'Administrador');
    assert.equal(inbox(s)[0].title, 'Presupuesto rechazado');
    assert.throws(() => run(s, 'request', { order: id, part: 'R-0001', qty: 1 }), /cancelada/);
    s = run(s, 'budget', { id, labor: 80, items: [], reopen: true });
    setRole(s, 'Cliente');
    assert.equal(inbox(s).filter(n => n.kind === 'budget' && !n.resolved).length, 1);
    s = run(s, 'budgetDecision', { id, accept: true });
    assert.equal(s.orders[0].budget.decidedBy, 'C-0001');
    setRole(s, 'Administrador');
    assert.equal(inbox(s)[0].title, 'Presupuesto aprobado');
    setRole(s, 'Mecánico');
    assert.equal(inbox(s)[0].kind, 'authorized');
    s = run(s, 'request', { order: id, part: 'R-0001', qty: 1 });
    assert.equal(s.requests.length, 1);
});

test('Mecánico ocupado hasta trabajo completo; nueva asignación sin cerrar la anterior', () => {
    let s = authorized();
    const id = s.orders[0].id;
    const work = { id, tasks: 'Revisión', observations: 'OK', labor: 100 };
    const free = () => available(s, localDay(), '10:00', 'Mecánica general').some(m => m.id === 'M-0001');
    assert.equal(mechanicBusy(s, 'M-0001'), true);
    assert.equal(free(), false);
    s = run(s, 'work', { ...work, complete: 'No' });
    assert.equal(free(), false);
    s = run(s, 'work', { ...work, complete: 'Sí' });
    assert.equal(free(), true);
    assert.equal(s.orders[0].status, 'Trabajo registrado');
    assert.equal(s.orders[0].mechanic, 'M-0001');
    assert.equal(inbox(s)[0].kind, 'finished');
    s = run(s, 'reserve', { vehicle: 'V-0004', day: localDay(), time: '10:00', specialty: 'Mecánica general', reason: 'Revisión' });
    s = run(s, 'assign', { id: s.reservations.at(-1).id, mechanic: 'M-0001' });
    assert.equal(free(), false);
    assert.throws(() => run(s, 'validateWork', { id, accept: false, reason: 'Revisar' }), /ocupado/);
    s = run(s, 'validateWork', { id, accept: true });
    assert.equal(s.orders[0].status, 'Esperando conformidad');
});


test('Diagnóstico independiente: tarifa fija por reserva, cobro único y rechazo', () => {
    let s = seed();
    s = run(s, 'diagnosisRate', { amount: 95 });
    s = run(s, 'assign', { id: 'RES-0005', mechanic: 'M-0001' });
    const id = s.orders[0].id;
    assert.equal(s.orders[0].diagnosisFee, 80);
    assert.equal(billing(s.orders[0]).due, 0);
    const diagnosis = { id, condition: 'Correcto', has: 'No', tasks: 'Revisión', estimate: 100, complete: 'Sí' };
    s = run(s, 'diagnosis', diagnosis);
    assert.equal(billing(s.orders[0]).due, 80);
    s = run(s, 'budget', { id, labor: 100, items: [] });
    assert.equal(s.orders[0].budget.diagnosisFee, 80);
    setRole(s, 'Cliente');
    assert.match(inbox(s)[0].message, /Diagnóstico independiente/);
    s = run(s, 'budgetDecision', { id, accept: false });
    setRole(s, 'Administrador');
    assert.equal(s.orders[0].status, 'Cancelado');
    assert.equal(mechanicBusy(s, 'M-0001'), false);
    assert.equal(billing(s.orders[0]).due, 80);
    assert.throws(() => run(s, 'collect', { id, kind: 'labor', method: 'QR' }), /no está habilitado/);
    s = run(s, 'collect', { id, kind: 'diagnosis', method: 'QR' });
    assert.equal(billing(s.orders[0]).due, 0);
    assert.equal(s.orders[0].payments.length, 1);
    assert.throws(() => run(s, 'collect', { id, kind: 'diagnosis', method: 'QR' }), /ya fue pagado/);
});

test('Mano de obra: cotización, autorización, finalización y pago por el mecánico', () => {
    let s = assigned();
    const id = s.orders[0].id;
    s = run(s, 'diagnosis', { id, condition: 'Correcto', has: 'No', tasks: 'Revisión', estimate: 100, complete: 'Sí' });
    setRole(s, 'Mecánico');
    s.session.mechanic = 'M-0002';
    assert.throws(() => run(s, 'laborQuote', { id, amount: 150, description: 'Revisión' }), /asignad/);
    s.session.mechanic = 'M-0001';
    s = run(s, 'laborQuote', { id, amount: 150, description: 'Revisión' });
    assert.equal(s.orders[0].laborQuote.amount, 150);
    assert.throws(() => run(s, 'collect', { id, kind: 'diagnosis', method: 'QR' }), /solo puede/);
    setRole(s, 'Administrador');
    assert.equal(inbox(s)[0].kind, 'laborQuote');
    s = run(s, 'budget', { id, labor: 150, items: [] });
    s = run(s, 'collect', { id, kind: 'diagnosis', method: 'Efectivo' });
    setRole(s, 'Cliente');
    s = run(s, 'budgetDecision', { id, accept: true });
    setRole(s, 'Mecánico');
    s = run(s, 'work', { id, tasks: 'Revisión', observations: 'OK', labor: 150, complete: 'Sí' });
    assert.equal(mechanicBusy(s, 'M-0001'), false);
    assert.equal(canCollect(s.orders[0], 'labor'), false);
    setRole(s, 'Administrador');
    s = run(s, 'validateWork', { id, accept: true });
    setRole(s, 'Cliente');
    s = run(s, 'conform', { id, accept: true });
    setRole(s, 'Mecánico');
    assert.equal(canCollect(s.orders[0], 'labor'), true);
    s = run(s, 'collect', { id, kind: 'labor', method: 'QR' });
    assert.equal(billing(s.orders[0]).total, 230);
    assert.equal(billing(s.orders[0]).paid, 230);
    setRole(s, 'Administrador');
    assert.equal(inbox(s)[0].title, 'Mano de obra cobrada');
    assert.throws(() => run(s, 'collect', { id, kind: 'labor', method: 'QR' }), /ya fue pagado/);
    s = run(s, 'close', { id });
    assert.equal(s.orders[0].status, 'Entregado');
});
