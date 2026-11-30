import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, act, localDay, inbox, billing, mechanicBusy } from '../js/model.js';

const run = (s, action, payload) => act(s, action, payload).state;
const role = (s, name) => { s.session.role = name; return s; };

function pending() {
    let s = run(seed(), 'assign', { id: 'RES-0005', mechanic: 'M-0001' });
    const id = s.orders[0].id;
    s = run(role(s, 'Mecánico'), 'diagnosis', {
        id, condition: 'Revisión', has: 'Sí', faults: 'Freno', cause: 'Desgaste',
        tasks: 'Cambio de frenos', estimate: 150, complete: 'Sí'
    });
    s = run(s, 'laborQuote', { id, amount: 150, description: 'Cambio de frenos' });
    return run(role(s, 'Administrador'), 'budget', {
        id, labor: 150, items: [{ part: 'R-0001', qty: 1 }]
    });
}

function rejected() {
    const s = pending();
    return run(role(s, 'Cliente'), 'budgetDecision', { id: s.orders[0].id, accept: false, reason: 'No deseo reparar' });
}

test('DA-08: cargo, aviso detallado y espera antes de la respuesta', () => {
    const s = pending(), o = s.orders[0];
    assert.equal(o.budget.status, 'Pendiente');
    assert.equal(billing(o).due, 80);
    assert.equal(mechanicBusy(s, o.mechanic), true);
    assert.match(inbox(role(s, 'Cliente'))[0].message, /Diagnóstico independiente/);
    assert.throws(() => run(role(s, 'Mecánico'), 'request', { order: o.id, part: 'R-0001', qty: 1 }), /aprobar/);
});

test('DA-08: rechazo cancela orden y reserva, avisa a los tres perfiles y libera mecánico', () => {
    const s = rejected(), o = s.orders[0];
    assert.equal(o.status, 'Cancelado');
    assert.equal(o.budget.status, 'Rechazado');
    assert.equal(o.budget.decidedBy, 'C-0001');
    assert.equal(s.reservations[0].status, 'Cancelada');
    assert.equal(mechanicBusy(s, o.mechanic), false);
    assert.equal(billing(o).total, 80);
    assert.equal(o.work, null);
    assert.equal(s.requests.length, 0);
    assert.ok(inbox(s).some(n => n.title === 'Reparación cancelada'));
    assert.ok(inbox(role(s, 'Administrador')).some(n => n.title === 'Presupuesto rechazado'));
    assert.ok(inbox(role(s, 'Mecánico')).some(n => n.title === 'Reparación cancelada'));
});

test('DA-08: tras rechazo se puede reasignar al mecánico, sin reactivar una orden ocupada', () => {
    let s = rejected(), id = s.orders[0].id;
    s = run(role(s, 'Administrador'), 'reserve', { vehicle: 'V-0004', day: localDay(), time: '10:00', specialty: 'Mecánica general', reason: 'Otra revisión' });
    s = run(s, 'assign', { id: s.reservations.at(-1).id, mechanic: 'M-0001' });
    assert.throws(() => run(s, 'budget', { id, labor: 100, items: [], reopen: true }), /ocupado/);
    assert.equal(s.orders[0].status, 'Cancelado');
});

test('DA-08: revisión explícita conserva decisión, pago y exige nueva aprobación', () => {
    let s = rejected(), id = s.orders[0].id, old = s.orders[0].budget.revision;
    s = run(role(s, 'Administrador'), 'collect', { id, kind: 'diagnosis', method: 'QR' });
    assert.throws(() => run(s, 'budget', { id, labor: 90, items: [] }), /reactivar/);
    s = run(s, 'budget', { id, labor: 90, items: [], reopen: true });
    assert.equal(s.orders[0].budgetHistory[0].status, 'Rechazado');
    assert.equal(s.orders[0].payments.length, 1);
    assert.equal(billing(s.orders[0]).due, 0);
    assert.throws(() => run(role(s, 'Cliente'), 'budgetDecision', { id, accept: true, version: old }), /cambió/);
    s = run(s, 'budgetDecision', { id, accept: true, version: s.orders[0].budget.revision });
    assert.equal(s.orders[0].status, 'Autorizado');
    assert.equal(billing(s.orders[0]).due, 0);
});

test('DA-08: decisión aprobada habilita mantenimiento, avisa al administrador y no libera antes del trabajo', () => {
    let s = pending(), id = s.orders[0].id;
    s = run(role(s, 'Cliente'), 'budgetDecision', { id, accept: true });
    assert.ok(inbox(role(s, 'Administrador')).some(n => n.title === 'Presupuesto aprobado'));
    assert.equal(mechanicBusy(s, 'M-0001'), true);
    s = run(role(s, 'Mecánico'), 'request', { order: id, part: 'R-0001', qty: 1 });
    s = run(s, 'work', { id, tasks: 'Cambio', observations: 'Correcto', labor: 150, complete: 'Sí' });
    assert.equal(mechanicBusy(s, 'M-0001'), false);
    assert.equal(s.orders[0].status, 'Trabajo registrado');
});

test('DA-08: migración de una orden rechazada antes de 3.1', async () => {
    const { load, KEY } = await import('../js/model.js');
    const old = rejected();
    old.orders[0].status = 'Presupuesto rechazado';
    old.reservations[0].status = 'Asignada';
    const data = new Map([[KEY, JSON.stringify(old)]]);
    const prev = globalThis.localStorage;
    globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    try {
        const s = load();
        assert.equal(s.orders[0].status, 'Cancelado');
        assert.equal(mechanicBusy(s, 'M-0001'), false);
        assert.equal(billing(s.orders[0]).due, 80);
        assert.equal(s.log[0].action, 'migrateRejected');
        assert.equal(load().log.filter(l => l.action === 'migrateRejected').length, 1);
    } finally {
        if (prev === undefined) delete globalThis.localStorage;
        else globalThis.localStorage = prev;
    }
});
