// Copias del prototipo. No sustituyen un respaldo en servidor.
import { localDay, actorId } from './model.js';

const BACKUP_KEY = 'pistonia-daily-backup-v3';
const collections = ['clients', 'vehicles', 'mechanics', 'suppliers', 'parts', 'reservations', 'orders', 'requests', 'accounts', 'notifications', 'log'];

export function makeBackup(state, day = localDay()) {
    return { format: 'pistonia-backup-v3', day, createdAt: new Date().toISOString(), state: structuredClone(state) };
}

export function backupInfo(storage = globalThis.localStorage) {
    try { return JSON.parse(storage.getItem(BACKUP_KEY)); }
    catch { return null; }
}

export function dailyBackup(state, storage = globalThis.localStorage, day = localDay()) {
    try {
        if (backupInfo(storage)?.day === day) return false;
        storage.setItem(BACKUP_KEY, JSON.stringify(makeBackup(state, day)));
        return true;
    } catch { return false; }
}

export function restoreBackup(backup, current) {
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    check(current.session.role === 'Administrador', 'Solo administración puede restaurar copias.');
    check(backup?.format === 'pistonia-backup-v3' && backup.state, 'Formato de copia inválido.');
    const s = structuredClone(backup.state);
    check(collections.every(k => Array.isArray(s[k])) && Number.isSafeInteger(s.seq), 'Copia incompleta.');
    const ids = k => new Set(s[k].map(x => x.id));
    const unique = (arr, key) => new Set(arr.map(x => x[key])).size === arr.length;
    for (const k of collections.slice(0,8)) check(s[k].every(x => typeof x.id === 'string') && unique(s[k], 'id'), 'Identificadores duplicados o inválidos: ' + k);
    check(unique(s.clients,'ci') && unique(s.vehicles,'plate'), 'CI o placa duplicada.');
    check(s.vehicles.every(v => ids('clients').has(v.client) && Number.isInteger(v.km) && v.km >= 0), 'Vehículo sin propietario o kilometraje inválido.');
    check(s.reservations.every(r => ids('vehicles').has(r.vehicle) && (!r.mechanic || ids('mechanics').has(r.mechanic)) && (!r.order || ids('orders').has(r.order))), 'Reserva sin referencias válidas.');
    check(s.orders.every(o => ids('reservations').has(o.reservation) && ids('vehicles').has(o.vehicle) && ids('mechanics').has(o.mechanic)), 'Orden sin referencias válidas.');
    check(s.parts.every(p => ids('suppliers').has(p.supplier) && Number.isInteger(p.stock) && p.stock >= 0 && (p.price === null || Number.isFinite(p.price) && p.price >= 0)), 'Repuesto inválido.');
    check(s.accounts.every(a => ids('clients').has(a.client) && typeof a.salt === 'string' && typeof a.hash === 'string'), 'Cuenta inválida.');
    check(unique(s.accounts,'client'), 'Cuentas duplicadas.');
    // Se conserva la sesión de administración actual y se audita la restauración.
    s.session = structuredClone(current.session);
    s.log.unshift({at: new Date().toISOString(), role: 'Administrador', actor: actorId(current), action: 'restoreBackup', records: [], msg: 'Copia local restaurada.'});
    return s;
}
