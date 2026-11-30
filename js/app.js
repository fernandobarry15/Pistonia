import { KEY, load, save, demoSeed, act, roles, money, localDay, available, mechanicBusy, inbox, total, billing, canCollect, DEFAULT_DIAGNOSIS_FEE, signup, signin, adminCreateAccount, historyBy, operationalReport, actorId } from './model.js';
import { icon } from './icons.js';
import { dailyBackup, backupInfo, makeBackup, restoreBackup } from './backup.js';
// Estado de la interfaz y acceso a entidades.
let s = load();
let reportFrom = '';
let reportTo = '';
dailyBackup(s);
let personal = false;
const sessionKey = 'pistonia-session';

function restoreSession() {
    try {
        const stored = JSON.parse(sessionStorage.getItem(sessionKey));
        if (!stored || !roles.includes(stored.identity?.role)) return false;
        if (stored.personal) {
            if (stored.identity.role !== 'Cliente' || !s.accounts.some(a => a.client === stored.identity.client)) return false;
            personal = true;
        } else if (stored.identity.role === 'Cliente' && !demoClients().some(c => c.id === stored.identity.client)) {
            return false;
        }
        s.session = { ...s.session, ...stored.identity };
        return true;
    } catch {
        return false;
    }
}

function rememberSession() {
    sessionStorage.setItem(sessionKey, JSON.stringify({ personal, identity: s.session }));
}

function demoClients() {
    return s.clients.filter(c => !(s.accounts || []).some(a => a.client === c.id));
}
let page = 'home';
let query = '';
let modalHandler = null;
let timer;

const $ = id => document.getElementById(id);
const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));

const by = (arr, id) => arr.find(x => x.id === id);
const vehicle = id => by(s.vehicles, id);
const client = id => by(s.clients, id);
const mechanic = id => by(s.mechanics, id);
const supplier = id => by(s.suppliers, id);
const part = id => by(s.parts, id);
const role = () => s.session.role;
const is = (...allowed) => allowed.includes(role());

// Cada perfil consulta únicamente los registros que le corresponden.
function visibleV() {
    if (is('Administrador')) return s.vehicles;
    if (is('Cliente')) return s.vehicles.filter(v => v.client === s.session.client);
    if (is('Mecánico')) return s.vehicles.filter(v => s.orders.some(o => o.vehicle === v.id && o.mechanic === s.session.mechanic));
    return [];
}

function visibleO() {
    if (is('Administrador')) return s.orders;
    if (is('Cliente')) return s.orders.filter(o => vehicle(o.vehicle)?.client === s.session.client);
    if (is('Mecánico')) return s.orders.filter(o => o.mechanic === s.session.mechanic);
    return [];
}

function visibleR() {
    if (is('Administrador')) return s.reservations;
    if (is('Cliente')) return s.reservations.filter(r => vehicle(r.vehicle)?.client === s.session.client);
    if (is('Mecánico')) return s.reservations.filter(r => r.mechanic === s.session.mechanic);
    return [];
}

function visibleQ() {
    if (is('Administrador')) return s.requests;
    if (is('Proveedor')) return s.requests.filter(q => q.supplier === s.session.supplier);
    if (is('Mecánico')) return s.requests.filter(q => visibleO().some(o => o.id === q.order));
    return [];
}

function notifications() {
    if (is('Administrador')) return s.log;
    const logs = is('Proveedor')
        ? visibleQ().map(q => ({ at: q.at, role: 'Sistema', msg: q.id + ' · ' + q.status }))
        : visibleO().flatMap(o => o.history);
    return logs.filter((l, i, arr) => arr.findIndex(x => x.at === l.at && x.msg === l.msg) === i)
        .sort((a, b) => b.at.localeCompare(a.at));
}

const stamp = x => x ? new Date(x).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const nav = [
    ['home', 'home', 'Panel', roles],
    [
        'clients',
        'users',
        'Clientes',
        ['Administrador', 'Cliente']
    ],
    [
        'vehicles',
        'car',
        'Vehículos',
        ['Administrador', 'Cliente', 'Mecánico']
    ],
    [
        'reservations',
        'calendar',
        'Reservas y turnos',
        ['Administrador', 'Cliente', 'Mecánico']
    ],
    [
        'orders',
        'clipboard',
        'Órdenes de trabajo',
        ['Administrador', 'Cliente', 'Mecánico']
    ],
    [
        'history',
        'history',
        'Historial',
        ['Administrador', 'Cliente', 'Mecánico']
    ],
    [
        'parts',
        'wrench',
        'Repuestos',
        ['Administrador', 'Mecánico', 'Proveedor']
    ],
    [
        'reports',
        'chart',
        'Reportes',
        ['Administrador', 'Cliente', 'Mecánico', 'Proveedor']
    ],
    ['billing', 'wallet', 'Cobros y pagos', ['Administrador', 'Cliente', 'Mecánico']],
    ['settings', 'settings', 'Configuración', roles]
];
function navLabel(entry) {
    if (is('Cliente')) {
        const names = { clients: 'Mis datos', vehicles: 'Mis vehículos', reservations: 'Mis reservas', orders: 'Mis servicios' };
        return names[entry[0]] || entry[2];
    }
    if (entry[0] === 'billing' && is('Mecánico')) return 'Mano de obra';
    if (entry[0] === 'billing' && is('Cliente')) return 'Mis pagos';
    if (is('Mecánico') && entry[0] === 'orders') return 'Mis órdenes de trabajo';
    if (is('Proveedor') && entry[0] === 'parts') return 'Repuestos y pedidos';
    return entry[2];
}

const btn = (label, action, id = '', cls = 'secondary small') => `<button type="button" class="btn ${cls}" data-action="${e(action)}" data-id="${e(id)}">${e(label)}</button>`;
const go = (label, p) => btn(label, 'go', p, 'secondary');
const status = x => `<span class="status ${['Entregado', 'Finalizada', 'Aprobado', 'Confirmada', 'Autorizado', 'Listo para entrega', 'Recibido', 'Disponible'].includes(x) ? 'good' : ['Cancelada', 'Anulada', 'No disponible', 'Presupuesto rechazado', 'Rechazado', 'Cancelado'].includes(x) ? 'bad' : ['En espera', 'Cambio solicitado', 'Solicitada', 'Cotizada', 'Presupuestado', 'Entrega pendiente', 'Revisión pendiente', 'Esperando conformidad', 'Ocupado'].includes(x) ? 'wait' : 'blue'}">${e(x)}</span>`;
const empty = t => `<div class="empty">${e(t)}</div>`;
const search = placeholder => `<div class="search"><span class="search-icon">${icon('search')}</span><input id="search" type="search" aria-label="Buscar registros" placeholder="${e(placeholder)}" value="${e(query)}">${btn('Limpiar', 'clear')}</div>`;
const match = (...v) => v.join(' ').toLowerCase().includes(query.toLowerCase());
const plateKey = value => String(value || '').toUpperCase().replace(/[\s-]/g, '');
const head = (name, sub, actions = '') => `<div class="page-head"><div><div class="eyebrow">GESTIÓN DEL TALLER / ${e(role().toUpperCase())}</div><h1>${e(name)}</h1><p class="subtitle">${e(sub)}</p></div><div class="actions">${actions}</div></div>`;
const panel = (title, sub, body, actions = '') => `<section class="panel"><div class="panel-head"><div><h2>${e(title)}</h2>${sub ? `<p>${e(sub)}</p>` : ''}</div><div class="actions">${actions}</div></div>${body}</section>`;
const table = (headers, rows, msg = 'No hay registros disponibles.') => rows.length ? `<div class="scroll"><table><thead><tr>${headers.map(x => `<th scope="col">${e(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty(msg);
const loghtml = (logs) => logs.length ? `<div class="timeline">${logs.map(l => `<div class="event"><span class="event-dot"></span><div>${e(l.msg)}<small>${e(l.role)} · ${e(stamp(l.at))}</small></div></div>`).join('')}</div>` : empty('Sin movimientos.');

function noticeHTML(list) {
    return list.length ? `<div class="notice-list">${list.map(n => {
        const o = visibleO().find(o => o.id === n.order);
        const r = visibleR().find(r => r.id === n.reservation);
        const review = is('Cliente') && n.kind === 'budget' && !n.resolved && o?.status === 'Presupuestado';
        return `<article class="notice-item ${n.read ? '' : 'unread'}">
            <div><strong>${e(n.title)}</strong>${n.read ? '' : '<span class="notice-new">Nuevo</span>'}
            <small>${e(n.order || n.reservation)} · ${e(n.plate)} · ${e(stamp(n.at))}</small>
            <p>${e(n.message)}</p></div>
            <div class="actions">${review ? btn('Revisar y decidir', 'budgetReview', n.order, 'primary small') : o ? btn('Ver orden', 'orderDetail', n.order) : r ? btn('Ver reserva', 'reservationDetail', r.id) : ''}
            ${!n.read ? btn('Marcar leída', 'readNotice', n.id) : ''}</div>
        </article>`;
    }).join('')}</div>` : empty('No tienes notificaciones.');
}

function toast(msg, bad = false) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(timer);
    timer = setTimeout(() => t.className = '', 4500);
}

function latestState() {
    const fresh = load();
    fresh.session = structuredClone(s.session);
    return fresh;
}

function locked(task) {
    return navigator.locks?.request ? navigator.locks.request('pistonia-write', task) : Promise.resolve().then(task);
}

async function commit(action, p) {
    return locked(() => {
    try {
        const out = act(latestState(), action, p);
        save(out.state);
        s = out.state;
        dailyBackup(s);
        render();
        toast(out.msg);
        return true;
    }
    catch (err) {
        if ($('modal').open)
            $('form-error').textContent = err.message;
        else
            toast(err.message, true);
        return false;
    }
    });
}

function setPage(p) {
    if (!nav.some(n => n[0] === p && n[3].includes(role())))
        p = 'home';
    page = p;
    query = '';
    location.hash = p;
    render();
    $('sidebar').classList.remove('open');
    $('menu').setAttribute('aria-expanded', 'false');
    $('main').focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

function render() {
    if (!nav.some(n => n[0] === page && n[3].includes(role())))
        page = 'home';
    $('nav').innerHTML = nav.filter(n => n[3].includes(role())).map(n => `<button data-action="go" data-id="${n[0]}" class="${n[0] === page ? 'active' : ''}" ${n[0] === page ? 'aria-current="page"' : ''}><span class="navicon" aria-hidden="true">${icon(n[1])}</span>${navLabel(n)}</button>`).join('');
    $('crumb').textContent = navLabel(nav.find(n => n[0] === page));
    $('role').disabled = personal;
    $('role').innerHTML = (personal ? ['Cliente'] : roles).map(r => `<option ${r === role() ? 'selected' : ''}>${e(r)}</option>`).join('');
    $('avatar').textContent = role()[0];
    const identity = personal ? null : demoAccountList(role());
    $('identity').hidden = !identity;
    if (identity)
        $('identity').innerHTML = identity[1].map(x => `<option value="${e(x.id)}" ${x.id === s.session[identity[0]] ? 'selected' : ''}>${e(x.name)}</option>`).join('');
    $('side-avatar').textContent = role()[0];
    $('side-user').textContent = accountName();
    $('side-role').textContent = role();
    $('logout').textContent = personal ? 'Cerrar sesión' : 'Cambiar de perfil / Salir';
    const unread = inbox(s).filter(n => !n.read).length;
    $('badge').hidden = unread === 0;
    $('badge').textContent = unread > 99 ? '99+' : String(unread);
    $('bell').setAttribute('aria-label', `Notificaciones: ${unread} sin leer`);
    $('main').innerHTML = views[page]();
    const input = $('search');
    if (input)
        input.addEventListener('input', () => {
            const pos = input.selectionStart;
            query = input.value;
            render();
            $('search').focus();
            try {
                $('search').setSelectionRange(pos, pos);
            }
            catch { }
        });
}

// Panel principal: indicadores y accesos según el perfil activo.
function dashboard() {
    const orders = visibleO();
    const res = visibleR();
    const qs = visibleQ();
    const closed = orders.filter(o => o.status === 'Entregado');
    const open = orders.filter(o => !['Entregado', 'Cancelado'].includes(o.status));
    const provider = is('Proveedor');
    const k = (label, value, sub, symbol) => `
        <div class="card kpi">
            <div class="kpi-top">${e(label)}<span class="kpi-icon">${icon(symbol)}</span></div>
            <strong>${e(value)}</strong>
            <small>${e(sub)}</small>
        </div>`;
    const primary = provider ? go('Gestionar solicitudes', 'parts') : go('Ver órdenes de trabajo', 'orders');
    const hero = `<section class="hero">
        <div>
            <div class="eyebrow">OPERACIÓN CENTRALIZADA</div>
            <h2>${e(dashboardCopy[role()][0])}</h2>
            <p>${e(dashboardCopy[role()][1])}</p>
            <div class="actions" style="margin-top:17px">
                ${primary}
                ${is('Cliente') ? btn('+ Añadir vehículo', 'vehicle', s.session.client, 'primary') : ''}
                ${is('Administrador', 'Cliente') ? go('Consultar reservas', 'reservations') : ''}
            </div>
        </div>
        <div class="hero-art" aria-hidden="true">${icon(provider ? 'truck' : 'car')}</div>
    </section>`;
    const indicators = provider
        ? k('Solicitudes', qs.length, 'Solicitudes de tus repuestos', 'wrench')
          + k('Por cotizar', qs.filter(q => q.status === 'Solicitada').length, 'Pendientes de respuesta', 'history')
          + k('Pedidos emitidos', qs.filter(q => q.status === 'Pedido emitido').length, 'Confirmados por el taller', 'clipboard')
          + k('Entregados', qs.filter(q => q.status === 'Entregado').length, 'Pedidos completados', 'check')
        : k('Vehículos', visibleV().length, 'Vehículos disponibles', 'car')
          + k('Reservas activas', res.filter(r => !['Cancelada', 'Finalizada'].includes(r.status)).length, 'Agenda de atención', 'calendar')
          + k('Órdenes abiertas', open.length, 'Trabajos en proceso', 'clipboard')
          + k(is('Administrador') ? 'Importe de servicios' : 'Servicios entregados',
              is('Administrador') ? money(closed.reduce((sum, o) => sum + billing(o).total, 0)) : closed.length,
              'Órdenes finalizadas', 'check');
    const states = ['Asignado', 'Diagnosticado', 'Presupuestado', 'Autorizado', 'En reparación',
        'Trabajo registrado', 'Esperando conformidad', 'Listo para entrega', 'Entregado'];
    const bars = states.map(state => {
        const count = orders.filter(o => o.status === state).length;
        const width = orders.length ? count / orders.length * 100 : 0;
        return `<div class="barrow">
            <div><span>${e(state)}</span><b>${count}</b></div>
            <div class="track"><div class="fill" style="width:${width}%"></div></div>
        </div>`;
    }).join('');
    const recent = provider
        ? panel('Solicitudes recientes', 'Cotizaciones y pedidos de tu cuenta',
            table(['Solicitud', 'Repuesto', 'Estado'], qs.slice(-6).reverse().map(q => [e(q.id), e(part(q.part)?.name), status(q.status)])))
        : `<div class="two">
            ${panel('Estado de mantenimiento', 'Distribución de órdenes por etapa', `<div class="panel-body">${bars}</div>`)}
            ${panel('Agenda y próximos trabajos', 'Reservas recientes', table(['Vehículo', 'Horario', 'Estado'],
                res.slice(-6).reverse().map(r => [e(vehicle(r.vehicle)?.plate), `${e(r.day)}<br><small>${e(r.time)}</small>`, status(r.status)])))}
        </div>`;
    return head('Panel de control', 'Vista general del sistema transaccional del taller.')
        + hero + (inbox(s).length ? panel('Notificaciones', 'Autorizaciones y avances de tus órdenes', noticeHTML(inbox(s).slice(0, 5))) : '') + `<div class="kpis">${indicators}</div>` + recent
        + panel('Actividad reciente', 'Registro de movimientos del perfil', `<div class="panel-body">${loghtml(notifications().slice(0, 6))}</div>`);
}

function clientVehicles(id) {
    return s.vehicles.filter(v => v.client === id);
}

function clients() {
    const rows = s.clients
        .filter(c => (!is('Cliente') || c.id === s.session.client)
            && match(c.name, c.ci, c.email, ...clientVehicles(c.id).map(v => v.plate)))
        .map(c => {
            const linked = clientVehicles(c.id);
            const hasAccount = s.accounts.some(a => a.client === c.id);
            return [
                `<strong>${e(c.name)}</strong><small>${e(c.id)}</small>`,
                e(c.ci),
                e(c.phone),
                e(c.email) + (is('Administrador') ? `<br><small>${hasAccount ? 'Cuenta activa' : 'Sin cuenta de acceso'}</small>` : ''),
                linked.length ? `<div class="linked-vehicles">${linked.map(v => `<span class="linked-plate">${e(v.plate)} · ${e(v.brand + ' ' + v.model)}</span>`).join('')}</div>` : '<small>Sin vehículos</small>',
                `<div class="actions">
                    ${btn('Ver ficha', 'clientDetail', c.id, 'primary small')}
                    ${btn('Editar datos', 'editClient', c.id)}
                    ${is('Administrador') && !hasAccount ? btn('Crear cuenta', 'activateClient', c.id) : ''}
                    ${is('Administrador', 'Cliente') ? btn('+ Vehículo', 'vehicle', c.id) : ''}
                </div>`
            ];
        });
    const actions = is('Administrador')
        ? btn('+ Cliente, cuenta y vehículo', 'clientVehicle', '', 'primary') + btn('Cliente y cuenta sin vehículo', 'client')
        : btn('+ Añadir vehículo', 'vehicle', s.session.client, 'primary');
    return head(is('Cliente') ? 'Mis datos' : 'Clientes y vehículos', 'Cada cliente tiene su propia ficha y sus vehículos asociados.', actions)
        + search('Buscar por nombre, CI, correo o placa')
        + panel('Directorio de clientes', `${rows.length} registros`, table(['Cliente', 'CI', 'Teléfono', 'Correo', 'Vehículos asociados', 'Acciones'], rows));
}

function vehicles() {
    const rows = visibleV()
        .filter(v => match(v.plate, v.brand, v.model, client(v.client)?.name, client(v.client)?.ci))
        .map(v => {
            const owner = client(v.client);
            return [
                `<strong>${e(v.plate)}</strong><small>${e(v.id)}</small>`,
                e(v.brand + ' ' + v.model + (v.year ? ' · ' + v.year : '')),
                `<strong>${e(owner?.name)}</strong><small>CI: ${e(owner?.ci)}</small>${is('Administrador', 'Cliente') ? btn('Ver propietario', 'clientDetail', v.client) : ''}`,
                `${v.km.toLocaleString('es-BO')} km`,
                `<div class="actions">${(is('Administrador') || (is('Mecánico') && visibleO().some(o => o.vehicle === v.id && !['Entregado', 'Cancelado'].includes(o.status)))) ? btn('Actualizar km', 'km', v.id) : ''}${is('Administrador') ? btn('Editar ficha', 'editVehicle', v.id) : ''}${btn('Ficha', 'vehicleDetail', v.id)}${btn('Historial', 'vehicleHistory', v.id)}</div>`
            ];
        });
    return head(is('Cliente') ? 'Mis vehículos' : 'Vehículos', 'Control de placas, propietarios, kilometraje y mantenimiento.', is('Administrador') ? btn('+ Registrar vehículo', 'vehicle', '', 'primary') : is('Cliente') ? btn('+ Añadir vehículo', 'vehicle', s.session.client, 'primary') : '')
        + search('Buscar placa, modelo, propietario o CI')
        + panel('Vehículos registrados', `${rows.length} registros`, table(['Placa', 'Marca y modelo', 'Propietario', 'Kilometraje', 'Acciones'], rows));
}

function reservations() {
    const rows = visibleR().filter(r => match(r.id, vehicle(r.vehicle)?.plate, r.status, r.day, r.reason)).map(r => {
        let a = btn('Detalle', 'reservationDetail', r.id);
        if (is('Cliente', 'Administrador') && ['Solicitada', 'Confirmada', 'En espera', 'Cambio solicitado'].includes(r.status))
            a += btn('Cambiar horario', 'reschedule', r.id) + btn('Cancelar', 'cancel', r.id, 'danger small');
        if (r.order && by(s.orders,r.order)?.status === 'Asignado' && ['Asignada','Cambio solicitado'].includes(r.status)) {
            if (is('Mecánico','Cliente','Administrador')) a += btn('Reprogramar orden','reschedule',r.id);
            if (is('Cliente','Administrador') && r.status === 'Asignada') a += btn('Cancelar cita','cancel',r.id,'danger small');
        }
        if (is('Administrador') && r.status === 'Solicitada')
            a += btn('Confirmar cita', 'confirmReserve', r.id, 'primary small');
        if (is('Administrador') && r.status === 'Cambio solicitado')
            a += btn('Confirmar cambio', 'approveChange', r.id, 'primary small');
        if (is('Administrador') && ['Confirmada', 'En espera'].includes(r.status))
            a += btn('Asignar mecánico', 'assign', r.id, 'primary small');
        return [`<strong>${e(r.id)}</strong><small>${e(vehicle(r.vehicle)?.plate)}</small>`, `${e(r.day)}<br><strong>${e(r.time)}</strong>`, e(r.specialty), e(mechanic(r.mechanic)?.name || 'Por asignar'), status(r.status), `<div class="actions">${a}</div>`];
    });
    const shifts = s.mechanics.map(m => {
        const busy = mechanicBusy(s, m.id);
        return [e(m.name), e(m.specialty), e(m.start + ' – ' + m.end), status(!m.enabled ? 'No disponible' : busy ? 'Ocupado' : 'Disponible')];
    });
    return head('Reservas y turnos', 'Consulta de horarios, confirmación, cambios y asignaciones.', is('Administrador', 'Cliente') ? btn('+ Reservar cita', 'reserve', '', 'primary') : '') + search('Buscar reserva, placa, fecha o estado') + panel('Agenda de reservas', `${rows.length} registros`, table(['Reserva / vehículo', 'Fecha y hora', 'Especialidad', 'Mecánico', 'Estado', 'Acciones'], rows)) + panel('Turnos de mecánicos', 'Un trabajo activo por mecánico. Se libera al registrar el trabajo como terminado.', table(['Mecánico', 'Especialidad', 'Turno', 'Estado'], shifts));
}

function orderActions(o) {
    let a = btn('Ver detalle', 'orderDetail', o.id);
    if (is('Administrador', 'Mecánico') && ['Asignado', 'Diagnosticado', 'Presupuestado', 'Presupuesto rechazado'].includes(o.status))
        a += btn(o.diagnosis ? 'Actualizar diagnóstico' : 'Registrar diagnóstico', 'diagnosis', o.id, 'primary small');
    if (is('Mecánico') && o.diagnosis?.complete && ['Diagnosticado', 'Presupuesto rechazado'].includes(o.status))
        a += btn('Cotizar mano de obra', 'laborQuote', o.id);
    if (is('Administrador') && ['Diagnosticado', 'Presupuestado', 'Presupuesto rechazado'].includes(o.status))
        a += btn('Elaborar presupuesto', 'budget', o.id, 'primary small');
    if (is('Cliente') && o.status === 'Presupuestado')
        a += btn('Aprobar o rechazar presupuesto', 'budgetReview', o.id, 'primary small');
    if (is('Administrador') && o.status === 'Presupuestado')
        a += '<span class="muted">Esperando autorización del cliente</span>';
    if (is('Administrador') && o.status === 'Presupuesto rechazado')
        a += btn('Cancelar orden', 'cancelOrder', o.id, 'danger small');
    if (o.status === 'Cancelado' && o.budget?.status === 'Rechazado') {
        a += '<span class="muted">Reparación cancelada · Solo diagnóstico</span>';
        if (is('Administrador')) {
            if (canCollect(o, 'diagnosis')) a += btn('Cobrar diagnóstico', 'collect-diagnosis', o.id, 'primary small');
            a += btn('Proponer presupuesto corregido', 'budget', o.id);
        }
    }
    if (is('Administrador', 'Mecánico') && o.budget?.status === 'Aprobado' && ['Autorizado', 'En reparación'].includes(o.status))
        a += btn('Solicitar repuesto', 'request', o.id) + btn('Registrar servicio', 'work', o.id, 'primary small');
    if (is('Administrador', 'Mecánico') && o.status === 'Revisión pendiente')
        a += btn('Editar servicio', 'work', o.id);
    if (is('Administrador') && o.status === 'Trabajo registrado')
        a += btn('Validar trabajo y costos', 'validateWork', o.id, 'primary small');
    if (is('Administrador', 'Cliente') && o.status === 'Esperando conformidad')
        a += btn('Conformidad del cliente', 'conform', o.id, 'primary small');
    if (is('Administrador') && o.status === 'Entrega pendiente')
        a += btn('Solicitar nueva conformidad', 'reopen', o.id);
    if (is('Administrador') && o.status === 'Listo para entrega')
        a += btn('Cerrar y entregar', 'close', o.id, 'primary small');
    if (is('Administrador', 'Mecánico', 'Cliente')) a += btn('Ver cobros', 'billDetail', o.id);
    return a;
}

function orders() {
    const flow = ['Asignación', 'Diagnóstico', 'Presupuesto', 'Reparación', 'Validación', 'Entrega'];
    const idx = o => ['Cancelado'].includes(o.status) ? 2 : ['Asignado'].includes(o.status) ? 0 : o.status === 'Diagnosticado' ? 1 : ['Presupuestado', 'Presupuesto rechazado'].includes(o.status) ? 2 : ['Autorizado', 'En reparación', 'Revisión pendiente'].includes(o.status) ? 3 : ['Trabajo registrado', 'Esperando conformidad', 'Entrega pendiente'].includes(o.status) ? 4 : 5;
    const list = visibleO().filter(o => match(o.id, vehicle(o.vehicle)?.plate, o.status, mechanic(o.mechanic)?.name)).slice().reverse();
    return head('Órdenes de trabajo', 'Seguimiento del diagnóstico, presupuesto, servicio y entrega.', is('Administrador') ? go('Asignar desde reservas', 'reservations') : '') + search('Buscar orden, placa, mecánico o estado') + (list.length ? list.map(o => `<article class="card order-card"><div class="order-head"><div><h3>${e(o.id)} · ${e(vehicle(o.vehicle)?.plate)}</h3><div class="muted">${e(vehicle(o.vehicle)?.brand + ' ' + vehicle(o.vehicle)?.model)} · ${e(client(vehicle(o.vehicle)?.client)?.name)}</div></div>${status(o.status)}</div><div class="steps">${flow.map((x, i) => `<div class="step ${i < idx(o) || o.status === 'Entregado' ? 'done' : i === idx(o) ? 'current' : ''}">${i + 1}. ${x}</div>`).join('')}</div><div class="order-info"><div><b>Mecánico</b>${e(mechanic(o.mechanic)?.name)}</div><div><b>${o.budget?.status === 'Rechazado' ? 'Total cobrable (solo diagnóstico)' : 'Presupuesto con diagnóstico'}</b>${o.budget ? e(money(o.budget.status === 'Rechazado' ? billing(o).total : o.budget.total + (o.diagnosisFee || 0))) : 'Por calcular'}</div><div><b>Diagnóstico</b>${e(money(o.diagnosisFee || 0))}</div><div><b>Saldo facturable</b>${e(money(billing(o).due))}</div></div><div class="actions">${orderActions(o)}</div></article>`).join('') : panel('Órdenes de mantenimiento', 'Se generan al asignar una reserva.', empty('No hay órdenes en esta vista.')));
}

function parts() {
    const rows = s.parts.filter(p => (!is('Proveedor') || p.supplier === s.session.supplier) && match(p.name, p.sku, supplier(p.supplier)?.name)).map(p => [`<strong>${e(p.name)}</strong><small>${e(p.sku)}</small>`, String(p.stock), p.price === null ? 'Sin cotización' : e(money(p.price)), e(supplier(p.supplier)?.name), status(p.stock > 0 ? 'Disponible' : 'Sin stock'), is('Administrador') ? `<div class="actions">${btn('Editar', 'editPart', p.id)}${btn('Actualizar precio', 'partPrice', p.id)}${btn('Pedir cotización', 'priceRequest', p.id)}</div>` : '—']);
    const qr = visibleQ().filter(q => match(q.id, q.order, part(q.part)?.name, q.status)).slice().reverse().map(q => {
        let a = btn('Detalle', 'requestDetail', q.id);
        if (is('Proveedor', 'Administrador') && q.status === 'Solicitada')
            a += btn('Cotizar', 'quote', q.id, 'primary small');
        if (is('Administrador') && q.status === 'Cotizada')
            a += btn('Decidir cotización', 'quoteDecision', q.id, 'primary small');
        if (is('Proveedor', 'Administrador') && q.status === 'Pedido emitido')
            a += btn('Registrar despacho', 'dispatch', q.id);
        if (is('Administrador') && ['Pedido emitido', 'Enviado'].includes(q.status))
            a += btn('Recibir y verificar', 'receive', q.id, 'primary small');
        if (is('Administrador') && q.status === 'Recibido')
            a += btn('Entregar al mecánico', 'deliverPart', q.id, 'primary small');
        return [e(q.id), e(q.order), e(part(q.part)?.name), String(q.qty), q.quote ? e(money(q.quote.price)) + '<br><small>' + q.quote.days + ' días</small>' : '—', status(q.status), `<div class="actions">${a}</div>`];
    });
    return head('Repuestos y compras', 'Inventario, proveedores, cotizaciones, recepción y entrega.', is('Administrador') ? btn('+ Nuevo repuesto', 'part', '', 'primary') + btn('+ Proveedor', 'supplier', '', 'secondary') : '') + search('Buscar repuesto, código, solicitud o estado') + panel('Inventario de repuestos', 'Disponibilidad y precios registrados', table(['Repuesto', 'Stock', 'Precio unitario', 'Proveedor', 'Estado', 'Acciones'], rows)) + panel('Solicitudes y pedidos', 'Seguimiento de repuestos asociados a órdenes', table(['Solicitud', 'Orden', 'Repuesto', 'Cantidad', 'Cotización', 'Estado', 'Acciones'], qr)) + panel('Proveedores', 'Directorio de suministro', table(['Proveedor', 'Teléfono', 'Dirección / correo', 'Estado', 'Acción'], s.suppliers.filter(p => !is('Proveedor') || p.id === s.session.supplier).map(p => [e(p.name), e(p.phone), e([p.address,p.email].filter(Boolean).join(' · ') || '—'), status(p.enabled ? 'Disponible' : 'No disponible'), is('Administrador') ? btn('Editar', 'supplier', p.id) : '—'])));
}

// Historial: búsqueda por placa y ficha de cada vehículo, como en el boceto.

function history() {
    const vehicles = historyBy(s, visibleV(), visibleO(), query);
    const cards = vehicles.map(({ vehicle: v, records }) => {
        const rows = records.map(o => [
            e(new Date(o.closed).toLocaleDateString('es-BO')),
            o.work.km == null ? 'No registrado' : `${Number(o.work.km).toLocaleString('es-BO')} km`,
            e(o.work.tasks),
            e(mechanic(o.mechanic)?.name),
            btn('Ver detalle', 'orderDetail', o.id)
        ]);
        return `<article class="panel history-card">
            <div class="vehicle-banner">
                <div class="vehicle-symbol">${icon('car')}</div>
                <div class="vehicle-title">
                    <span class="eyebrow">VEHÍCULO REGISTRADO</span>
                    <h2>${e(v.brand)} ${e(v.model)}</h2>
                    <p>Placa <strong class="plate">${e(v.plate)}</strong></p>
                    <p>Propietario: ${e(client(v.client)?.name)}</p>
                </div>
                <div class="mileage">${icon('gauge')}
                    <div><small>Kilometraje actual</small><strong>${v.km.toLocaleString('es-BO')} <span>km</span></strong></div>
                </div>
            </div>
            ${table(['Fecha', 'Kilometraje', 'Servicio', 'Mecánico', 'Detalle'], rows, 'Sin servicios registrados para este vehículo.')}
            <div class="history-footer">
                <span class="muted">${records.length} servicio(s) registrados</span>
                ${btn('Consultar historial', 'historyDetail', v.id, 'primary')}
            </div>
        </article>`;
    });
    return head('Registro del historial', 'Consulta los mantenimientos realizados por placa o CI del propietario.')
        + `<div class="search history-search">
            <span class="search-icon">${icon('search')}</span>
            <input id="search" type="search" aria-label="Buscar vehículo por placa o CI" placeholder="Buscar vehículo por placa o CI…" value="${e(query)}">
            ${btn('Buscar', 'searchHistory', '', 'primary')}
            ${btn('Limpiar', 'clear')}
        </div>`
        + (cards.length ? cards.join('') : panel('Resultados', '', empty('No se encontraron vehículos con esa placa o CI.')));
}

function reports() {
    const report = operationalReport(visibleR(), visibleO(), reportFrom, reportTo);
    const orders = report.services;
    const requests = visibleQ().filter(q => (!reportFrom || q.at.slice(0,10) >= reportFrom) && (!reportTo || q.at.slice(0,10) <= reportTo));
    const amount = orders.reduce((sum, o) => sum + billing(o).total, 0);
    const summary = `<div class="kpis report-kpis">
        <div class="card kpi"><div class="kpi-top">${is('Proveedor') ? 'Pedidos' : 'Servicios cerrados'} ${icon('clipboard')}</div><strong>${is('Proveedor') ? requests.length : orders.length}</strong><small>Registros de tu perfil</small></div>
        <div class="card kpi"><div class="kpi-top">${is('Proveedor') ? 'Pedidos entregados' : 'Costo de servicios'} ${icon('chart')}</div><strong>${is('Proveedor') ? requests.filter(q => q.status === 'Entregado').length : e(money(amount))}</strong><small>Acumulado local</small></div>
    </div>`;
    const rows = is('Proveedor') ? requests.map(q => [e(q.id), e(part(q.part)?.name), String(q.qty), status(q.status), btn('Detalle', 'requestDetail', q.id)])
        : orders.slice().reverse().map(o => [e(o.id), e(vehicle(o.vehicle)?.plate), e(stamp(o.closed)), e(o.work?.tasks), e(money(billing(o).total)), btn('Ver reporte', 'orderDetail', o.id, 'primary small')]);
    return head('Reportes operativos', 'Consulta reservas, diagnósticos y servicios por período.', btn('Filtrar período', 'reportRange', '', 'secondary') + btn('Exportar CSV', 'exportOperational', '', 'primary'))
        + `<div class="notice">Período: ${e(reportFrom || 'Inicio')} — ${e(reportTo || 'Actualidad')}</div>` + summary
        + (is('Proveedor') ? '' : panel('Reservas agendadas', `${report.reservations.length} registros`, table(['Reserva','Placa','Fecha','Hora','Estado'], report.reservations.map(r => [e(r.id),e(vehicle(r.vehicle)?.plate),e(r.day),e(r.time),status(r.status)])))
        + panel('Diagnósticos ejecutados', `${report.diagnoses.length} registros`, table(['Orden','Placa','Fecha','Fallas','Mecánico'],report.diagnoses.map(o => [e(o.id),e(vehicle(o.vehicle)?.plate),e(stamp(o.diagnosis.at)),e(o.diagnosis.faults),e(mechanic(o.mechanic)?.name)])))) + panel(is('Proveedor') ? 'Reporte de pedidos' : 'Reporte de servicios', 'Datos disponibles para el perfil actual', table(is('Proveedor') ? ['Solicitud', 'Repuesto', 'Cantidad', 'Estado', 'Detalle'] : ['Orden', 'Placa', 'Fecha', 'Servicio', 'Total', 'Reporte'], rows));
}

const chargeLabels = { diagnosis: 'Diagnóstico', labor: 'Mano de obra', parts: 'Repuestos' };

function chargeTable(o, onlyLabor = false) {
    const b = billing(o);
    const rows = b.charges.filter(c => (!onlyLabor || c.kind === 'labor') && c.amount > 0).map(c => {
        const action = (is('Administrador') || (is('Mecánico') && c.kind === 'labor')) && canCollect(o, c.kind)
            ? btn('Registrar cobro', 'collect-' + c.kind, o.id, 'primary small') : '';
        const state = c.paid >= c.amount ? 'Pagado' : canCollect(o, c.kind) ? 'Pendiente' : 'Por confirmar entrega';
        return [e(chargeLabels[c.kind]), e(money(c.amount)), e(money(c.paid)), e(state), c.receipt ? btn('Comprobante', 'receipt-' + c.kind, o.id) : action];
    });
    return table(['Concepto', 'Importe', 'Pagado', 'Estado', 'Acción'], rows, 'No hay conceptos facturables todavía.');
}

function billingPage() {
    const onlyLabor = is('Mecánico');
    const list = visibleO().filter(o => match(o.id, vehicle(o.vehicle)?.plate, client(vehicle(o.vehicle)?.client)?.name, o.status));
    const charges = list.flatMap(o => billing(o).charges).filter(c => !onlyLabor || c.kind === 'labor');
    const paid = charges.reduce((sum, c) => sum + c.paid, 0);
    const due = charges.reduce((sum, c) => sum + c.amount - c.paid, 0);
    const kpi = (label, value) => `<div class="card kpi"><div class="kpi-top">${e(label)} ${icon('wallet')}</div><strong>${e(money(value))}</strong><small>Registros del perfil</small></div>`;
    return head(onlyLabor ? 'Mano de obra' : is('Cliente') ? 'Mis pagos' : 'Cobros y pagos',
        onlyLabor ? 'Cotiza el trabajo, consulta el importe validado y registra su cobro.' : 'Diagnóstico independiente, mano de obra, repuestos y comprobantes.',
        is('Administrador') ? btn('Configurar tarifa de diagnóstico', 'diagnosisRate', '', 'primary') : '')
        + `<div class="kpis report-kpis">${kpi('Importes registrados', paid + due)}${kpi('Pagado / cobrado', paid)}${kpi('Saldo pendiente', due)}</div>`
        + search('Buscar orden, vehículo o cliente')
        + (list.length ? list.slice().reverse().map(o => {
            const proposal = onlyLabor && o.diagnosis?.complete && ['Diagnosticado', 'Presupuesto rechazado'].includes(o.status)
                ? btn(o.laborQuote ? 'Editar cotización' : 'Cotizar mano de obra', 'laborQuote', o.id, 'primary small') : '';
            const summary = onlyLabor ? `<p>Propuesta: ${o.laborQuote ? e(money(o.laborQuote.amount)) : 'Sin cotizar'} · Autorizada: ${o.budget?.status === 'Aprobado' ? e(money(o.budget.labor)) : (o.budget?.status === 'Rechazado' ? 'Rechazada' : 'Pendiente')} · Trabajo registrado: ${o.work ? e(money(o.work.labor)) : 'Pendiente'}</p>` : `<p>Tarifa del diagnóstico: ${e(money(o.diagnosisFee || 0))} · ${o.diagnosis?.complete ? 'Diagnóstico realizado' : 'Aún no facturable'}${o.budget?.status === 'Rechazado' || o.status === 'Cancelado' ? ' · Reparación no autorizada' : ''}</p>`;
            return panel(`${o.id} · ${vehicle(o.vehicle)?.plate}`, o.status, `<div class="panel-body">${summary}${chargeTable(o, onlyLabor)}</div>`, proposal + btn('Detalle', 'orderDetail', o.id));
        }).join('') : empty('No hay órdenes disponibles.'));
}

function settings() {
    const backup = backupInfo();
    const audit = is('Administrador') ? panel('Auditoría transaccional', 'Fecha, hora, usuario, operación y registros afectados', table(['Fecha y hora','Usuario','Rol','Operación','Registros','Resultado'], s.log.map(l => [e(stamp(l.at)),e(l.actor || 'Anterior / sin ID'),e(l.role),e(l.action || '—'),e((l.records || []).join(', ')),e(l.msg)]))) : '';
    return head('Configuración', 'Datos locales y documentación técnica.') + panel('Datos de demostración', 'El sistema guarda sus registros en este navegador.', `<div class="panel-body"><div class="notice warn">No es un sistema de producción: las cuentas y los perfiles se guardan localmente, sin autenticación de servidor ni base de datos central. No introduzcas datos ni contraseñas reales.</div><div class="actions">${btn('Exportar respaldo JSON', 'export', '', 'primary')}${is('Administrador') ? btn('Descargar copia completa', 'backupFull', '', 'secondary') + btn('Descargar última copia diaria', 'backupDaily') + btn('Restaurar copia JSON', 'backupRestore') + btn('Restablecer datos de ejemplo', 'reset', '', 'danger') : ''}</div>${is('Administrador') ? `<p>Última copia diaria local: ${e(backup?.day || 'No disponible')}. Solo se crea si el sistema está abierto; no es un respaldo de servidor.</p>` : ''}</div>`) + audit;
}
const views = {
    home: dashboard,
    clients,
    vehicles,
    reservations,
    orders,
    parts,
    history,
    reports,
    billing: billingPage,
    settings
};
const field = (name, label, type = 'text', value = '', opts = {}) => `<div class="field ${opts.full ? 'full' : ''}"><label for="f-${e(name)}">${e(label)}</label>${type === 'select' ? `<select id="f-${e(name)}" name="${e(name)}" ${opts.optional ? '' : 'required'}>${(opts.options || []).map(x => `<option value="${e(x[0])}" ${String(x[0]) === String(value) ? 'selected' : ''}>${e(x[1])}</option>`).join('')}</select>` : type === 'textarea' ? `<textarea id="f-${e(name)}" name="${e(name)}" ${opts.optional ? '' : 'required'}>${e(value)}</textarea>` : `<input id="f-${e(name)}" name="${e(name)}" type="${type}" value="${e(value)}" ${opts.optional ? '' : 'required'} ${opts.min !== undefined ? `min="${e(opts.min)}"` : ''} ${opts.step ? `step="${e(opts.step)}"` : ''} ${opts.placeholder ? `placeholder="${e(opts.placeholder)}"` : ''}>`}${opts.help ? `<small>${e(opts.help)}</small>` : ''}</div>`;
const sel = (n, l, options, v = '', optional = false) => field(n, l, 'select', v, { options, optional });
const text = (n, l, v = '', optional = false) => field(n, l, 'textarea', v, { full: true, optional });
const numeric = (n, l, v = '', integer = false, optional = false) => field(n, l, 'number', v, { min: 0, step: integer ? '1' : '0.01', optional });
const yes = (n, l, v = 'Sí') => sel(n, l, [['Sí', 'Sí'], ['No', 'No']], v);
const options = (arr, label = x => x.name) => [['', 'Seleccione…'], ...arr.map(x => [x.id, label(x)])];
const info = x => `<div class="notice full">${e(x)}</div>`;

function modal(title, html, handler, submit = 'Guardar') {
    modalHandler = handler;
    $('modal-title').textContent = title;
    $('fields').innerHTML = handler ? `<div class="fields">${html}</div>` : html;
    $('form-error').textContent = '';
    $('submit').textContent = submit;
    $('form').classList.toggle('read-only', !handler);
    if (!$('modal').open)
        $('modal').showModal();
}

function detail(title, html) {
    modal(title, `<div class="receipt">${html}</div>`, null);
}

function formAct(title, fields, action, extra = {}, submit = 'Guardar') {
    modal(title, fields, d => commit(action, { ...d, ...extra }), submit);
}

function confirmAct(title, description, action, extra, submit = 'Confirmar') {
    formAct(title, info(description), action, extra, submit);
}

function orderDetail(o) {
    const v = vehicle(o.vehicle), d = o.diagnosis, b = o.budget, w = o.work;
    const items = arr => table(['Repuesto', 'Cantidad', 'Precio', 'Subtotal'], arr.map(i => [e(i.name), String(i.qty), e(money(i.price)), e(money(i.price * i.qty))]), 'Sin repuestos.');
    detail(`Orden ${o.id}`, `<p>${status(o.status)}</p><p><b>Vehículo:</b> ${e(v.plate + ' · ' + v.brand + ' ' + v.model)}<br><b>Cliente:</b> ${e(client(v.client)?.name)}<br><b>Mecánico:</b> ${e(mechanic(o.mechanic)?.name)}<br><b>Fecha:</b> ${e(stamp(o.created))}</p>${d ? `<hr><h3>Diagnóstico</h3><p>Estado: ${e(d.condition)}<br>Fallas: ${e(d.faults)}<br>Causa: ${e(d.cause)}<br>Trabajos: ${e(d.tasks)}<br>Estimado: ${e(money(d.estimate))}<br>Completo: ${d.complete ? 'Sí' : 'No'} · ${e(stamp(d.at))}</p>` : ''}${b ? `<hr><h3>Presupuesto · ${e(b.status)}</h3><p>Mano de obra: ${e(money(b.labor))}</p>${items(b.items)}${b.decisionAt ? `<p><b>Respuesta del cliente:</b> ${e(b.status)} · ${e(stamp(b.decisionAt))}<br>Observaciones: ${e(b.reason || '—')}</p>` : ''}<p class="sum">Reparación: ${e(money(b.total))} · Diagnóstico: ${e(money(o.diagnosisFee || 0))} · Total si acepta: ${e(money(b.total + (o.diagnosisFee || 0)))}</p>` : ''}${w ? `<hr><h3>Reporte de servicio realizado</h3><p><b>Trabajo:</b> ${e(w.tasks)}<br><b>Observaciones:</b> ${e(w.observations)}<br><b>Mano de obra:</b> ${e(money(w.labor))}</p>${items(w.items)}<p class="sum">Total reparación: ${e(money(w.total))} · Con diagnóstico: ${e(money(w.total + (o.diagnosisFee || 0)))}</p>` : ''}${o.deliveryNotes ? `<p><b>Entrega:</b> ${e(o.deliveryNotes)}</p>` : ''}<hr><h3>Cobros y pagos</h3>${chargeTable(o, is('Mecánico'))}${o.budgetHistory?.length ? `<hr><h3>Presupuestos anteriores</h3>${table(['Fecha', 'Estado', 'Reparación', 'Respuesta'], o.budgetHistory.map(b => [e(stamp(b.at)), e(b.status), e(money(b.total)), e(b.reason || '—')]))}` : ''}<hr><h3>Movimientos</h3>${loghtml(o.history)}<div class="actions" style="margin-top:18px">${btn('Imprimir / guardar PDF', 'print', '', 'primary')}</div>`);
}

function budgetForm(o) {
    const items = o.budget?.items || [];
    const row = (i = {}) => `<div class="item-row">${sel('part' + Math.random().toString(36).slice(2), 'Repuesto', options(s.parts, p => `${p.name} · ${p.price === null ? 'Sin precio' : money(p.price)}`), i.part || '', true).replace(/name="part[^\"]+"/, 'name="itemPart"')}${numeric('qty' + Math.random().toString(36).slice(2), 'Cantidad', i.qty || 1, true).replace(/name="qty[^\"]+"/, 'name="itemQty"')}<button type="button" class="btn danger" data-action="removeItem" aria-label="Quitar repuesto">×</button></div>`;
    const revision = o.status === 'Cancelado' && o.budget?.status === 'Rechazado';
    modal(revision ? 'Reactivar con presupuesto corregido' : 'Elaborar presupuesto', (revision ? info('Al enviar, se reactivará la orden solo si el mecánico está disponible. El diagnóstico conserva su importe y cualquier pago previo. Se solicitará una nueva autorización.') : '') + info(`Diagnóstico: ${o.diagnosis?.tasks || 'No registrado'}. Si falta información, solicite completar el diagnóstico.`) + numeric('labor', 'Costo de mano de obra (Bs)', o.laborQuote?.amount ?? o.budget?.labor ?? o.diagnosis?.estimate ?? 0) + `<div class="field full"><label>Repuestos necesarios</label><div class="items" id="budget-items">${items.map(row).join('')}</div>${btn('+ Añadir repuesto', 'addItem', '', 'secondary small')}<p class="sum" id="budget-total" style="margin-top:12px;font-size:20px;font-weight:800"></p></div>`, d => {
        const items = [...$('budget-items').querySelectorAll('.item-row')].map(r => ({ part: r.querySelector('[name=itemPart]').value, qty: r.querySelector('[name=itemQty]').value }));
        return commit('budget', { id: o.id, labor: d.labor, items, reopen: revision });
    }, 'Enviar presupuesto al cliente');
    const calc = () => {
        const rows = [...$('budget-items').querySelectorAll('.item-row')];
        const items = rows.map(r => ({ price: part(r.querySelector('[name=itemPart]').value)?.price || 0, qty: Number(r.querySelector('[name=itemQty]').value) || 0 }));
        $('budget-total').textContent = 'Reparación: ' + money(total(Number($('f-labor').value) || 0, items)) + ' · Diagnóstico: ' + money(o.diagnosisFee || 0) + ' · Total: ' + money(total(Number($('f-labor').value) || 0, items) + (o.diagnosisFee || 0));
    };
    $('fields').oninput = calc;
    $('fields').onclick = ev => {
        const b = ev.target.closest('[data-action]');
        if (b?.dataset.action === 'addItem') {
            $('budget-items').insertAdjacentHTML('beforeend', row());
            calc();
        }
        else if (b?.dataset.action === 'removeItem') {
            b.closest('.item-row').remove();
            calc();
        }
    };
    calc();
}

function clientFields() {
    return field('ci', 'Documento de identidad (CI)')
        + field('name', 'Nombre completo')
        + field('phone', 'Teléfono', 'tel')
        + field('email', 'Correo electrónico', 'email')
        + field('address', 'Dirección (opcional)', 'text', '', { optional: true });
}

function vehicleFields() {
    return field('plate', 'Placa')
        + field('brand', 'Marca')
        + field('model', 'Modelo')
        + numeric('year', 'Año del vehículo (opcional)', '', true, true)
        + numeric('km', 'Kilometraje inicial', 0, true);
}

function adminAccountForm(c, withVehicle) {
    if (!is('Administrador')) return toast('Acción reservada a administración.', true);
    const title = c ? 'Crear cuenta de acceso' : withVehicle ? 'Registrar cliente, cuenta y vehículo' : 'Registrar cliente y cuenta';
    const html = (c ? info('Cliente: ' + c.name + ' · Usuario: ' + c.email) :
        '<h3 class="full form-section">1. Datos del cliente</h3>' + clientFields())
        + (withVehicle ? '<h3 class="full form-section">2. Primer vehículo asociado</h3>' + vehicleFields() : '')
        + '<h3 class="full form-section">Acceso del cliente</h3>'
        + info('El correo del cliente será su usuario. Define una contraseña ficticia y entrégasela para la demostración.')
        + field('password', 'Contraseña inicial', 'password', '', { help: 'Mínimo 8 caracteres.' })
        + field('confirm', 'Confirmar contraseña', 'password');
    modal(title, html, async data => {
        await locked(async () => {
            const updated = await adminCreateAccount(latestState(), { ...data, ...(c ? { id: c.id } : {}) }, withVehicle);
            save(updated); s = updated;
        });
        query = '';
        render();
        toast(withVehicle ? 'Cliente, cuenta y vehículo registrados.' : 'Cuenta de cliente creada.');
        return true;
    }, withVehicle ? 'Registrar y vincular' : 'Crear cuenta');
    $('f-password').autocomplete = 'new-password';
    $('f-password').minLength = 8;
    $('f-password').maxLength = 128;
    $('f-confirm').autocomplete = 'new-password';
    $('f-confirm').maxLength = 128;
}

function showClientDetail(c) {
    const hasAccount = s.accounts.some(a => a.client === c.id);
    const linked = clientVehicles(c.id);
    const rows = linked.map(v => [
        `<strong>${e(v.plate)}</strong>`,
        e(v.brand + ' ' + v.model),
        `${v.km.toLocaleString('es-BO')} km`,
        btn('Ficha', 'vehicleDetail', v.id) + btn('Historial', 'vehicleHistory', v.id)
    ]);
    detail('Ficha del cliente · ' + c.name, `
        <p><b>CI:</b> ${e(c.ci)}<br><b>Teléfono:</b> ${e(c.phone)}<br><b>Correo:</b> ${e(c.email)}<br><b>Dirección:</b> ${e(c.address || '—')}</p>
        ${is('Administrador') ? `<p><b>Acceso:</b> ${hasAccount ? 'Cuenta activa · ' + e(c.email) : 'Sin cuenta de acceso'}</p>` : ''}
        <h3>Vehículos asociados (${linked.length})</h3>
        ${table(['Placa', 'Marca y modelo', 'Kilometraje', 'Acciones'], rows, 'Este cliente aún no tiene vehículos.')}
        <div class="actions" style="margin-top:18px">
            ${is('Administrador', 'Cliente') ? btn('+ Añadir otro vehículo', 'vehicle', c.id, 'primary') : ''}
            ${btn('Editar datos', 'editClient', c.id)}
            ${is('Administrador') && !hasAccount ? btn('Crear cuenta de acceso', 'activateClient', c.id) : ''}
        </div>`);
}

function handle(action, id) {
    const c = client(id), v = vehicle(id), r = by(s.reservations, id), o = by(s.orders, id), q = by(s.requests, id), p = part(id);
    const sup = supplier(id);
    // Protección de vistas: no mostrar fichas que no pertenecen al perfil.
    if (o && !visibleO().some(x => x.id === id))
        return toast('Orden no disponible para este perfil.', true);
    if (v && !visibleV().some(x => x.id === id))
        return toast('Vehículo no disponible para este perfil.', true);
    if (r && !visibleR().some(x => x.id === id))
        return toast('Reserva no disponible para este perfil.', true);
    if (q && !visibleQ().some(x => x.id === id))
        return toast('Solicitud no disponible para este perfil.', true);
    if (c && !is('Administrador') && !(is('Cliente') && c.id === s.session.client))
        return toast('Cliente no disponible para este perfil.', true);
    if (action.startsWith('collect-') && o) {
        const kind = action.slice(8);
        if (!(is('Administrador') || (is('Mecánico') && kind === 'labor')) || !canCollect(o, kind)) return toast('Cobro no disponible.', true);
        const amount = billing(o).charges.find(c => c.kind === kind).amount;
        return formAct('Registrar cobro · ' + chargeLabels[kind], info(`${o.id} · ${money(amount)}. Confirma únicamente un pago recibido. No se procesa dinero real.`) + sel('method', 'Método de pago', [['', 'Seleccione…'], ['Efectivo', 'Efectivo'], ['QR', 'QR'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']]) + field('reference', 'Referencia (opcional)', 'text', '', { optional: true }), 'collect', { id, kind }, 'Confirmar cobro');
    }
    if (action.startsWith('receipt-') && o) {
        const kind = action.slice(8);
        if (is('Mecánico') && kind !== 'labor') return toast('Comprobante no disponible.', true);
        const receipt = billing(o).charges.find(c => c.kind === kind)?.receipt;
        if (!receipt) return toast('No existe comprobante.', true);
        return detail('Comprobante interno ' + receipt.id, `<p><b>Orden:</b> ${e(o.id)}<br><b>Cliente:</b> ${e(client(vehicle(o.vehicle)?.client)?.name)}<br><b>Concepto:</b> ${e(chargeLabels[kind])}<br><b>Importe:</b> ${e(money(receipt.amount))}<br><b>Método:</b> ${e(receipt.method)}<br><b>Fecha:</b> ${e(stamp(receipt.at))}<br><b>Referencia:</b> ${e(receipt.reference || '—')}</p><p>Comprobante interno de demostración; no es factura fiscal.</p>${btn('Imprimir comprobante', 'print', '', 'primary')}`);
    }
    switch (action) {
        case 'confirmReserve':
            return confirmAct('Confirmar solicitud', 'Se comprobará el cupo y se avisará al cliente.', action, { id });
        case 'editVehicle':
            return formAct('Editar ficha del vehículo', info(v.plate) + field('brand','Marca','text',v.brand) + field('model','Modelo','text',v.model) + numeric('year','Año (opcional)',v.year ?? '',true,true), action, { id });
        case 'supplier':
            if (!is('Administrador')) return toast('Acción no permitida.', true);
            return formAct(sup ? 'Editar proveedor' : 'Registrar proveedor', field('name','Nombre','text',sup?.name || '') + field('phone','Teléfono','tel',sup?.phone || '') + field('address','Dirección','text',sup?.address || '', {optional:true}) + field('email','Correo','email',sup?.email || '', {optional:true}) + field('specialty','Especialidad','text',sup?.specialty || '', {optional:true}) + yes('enabled','¿Disponible?',sup?.enabled === false ? 'No' : 'Sí'), action, { id });
        case 'editPart':
            return formAct('Editar catálogo', info(p.sku) + field('name','Nombre','text',p.name) + text('description','Descripción',p.description || '',true) + numeric('price','Precio (Bs)',p.price ?? '',false,true) + sel('supplier','Proveedor',options(s.suppliers),p.supplier), action, { id });
        case 'reportRange':
            return modal('Período de reportes', field('from','Desde','date',reportFrom,{optional:true}) + field('to','Hasta','date',reportTo,{optional:true}), d => {
                if (d.from && d.to && d.from > d.to) { $('form-error').textContent = 'La fecha inicial no puede ser posterior a la final.'; return false; }
                reportFrom = d.from; reportTo = d.to; render(); return true;
            }, 'Aplicar filtro');
        case 'exportOperational':
            return exportOperational();
        case 'backupFull':
        case 'backupDaily': {
            if (!is('Administrador')) return toast('Acción no permitida.',true);
            const backup = action === 'backupDaily' ? backupInfo() : makeBackup(s);
            if (!backup) return toast('No hay copia diaria disponible.',true);
            return downloadJSON(backup,'pistonia-copia-' + backup.day + '.json');
        }
        case 'backupRestore':
            if (!is('Administrador')) return toast('Acción no permitida.',true);
            return modal('Restaurar copia local', info('Reemplaza todos los datos locales. Usa únicamente una copia de Pistonia de confianza con datos ficticios.') + field('file','Archivo JSON','file'), async d => {
                try {
                    const backup = JSON.parse(await d.file.text());
                    await locked(() => { const next = restoreBackup(backup, latestState()); save(next); s = next; }); render(); toast('Copia restaurada correctamente.'); return true;
                } catch (err) { $('form-error').textContent = err.message; return false; }
            }, 'Restaurar');
        case 'diagnosisRate':
            return formAct('Tarifa de diagnóstico', info('Se aplica a nuevas reservas. Las anteriores conservan su tarifa.') + numeric('amount', 'Tarifa (Bs)', s.diagnosisFee ?? DEFAULT_DIAGNOSIS_FEE), 'diagnosisRate');
        case 'laborQuote':
            return formAct('Cotizar mano de obra', info('El administrador recibirá tu propuesta antes de enviar el presupuesto al cliente.') + numeric('amount', 'Importe de mano de obra (Bs)', o.laborQuote?.amount ?? o.diagnosis?.estimate ?? 0) + text('description', 'Detalle de trabajos', o.laborQuote?.description || o.diagnosis?.tasks || ''), 'laborQuote', { id }, 'Enviar al administrador');
        case 'billDetail':
            return detail('Cobros · ' + o.id, `<p>${is('Mecánico') ? 'Mano de obra asignada' : 'Saldo pendiente: ' + e(money(billing(o).due))}</p>${chargeTable(o, is('Mecánico'))}`);
        case 'readNotice':
            return commit('readNotice', { id }).then(ok => { if (ok && $('modal').open) detail('Notificaciones', noticeHTML(inbox(s))); });
        case 'cancelOrder':
            return confirmAct('Cancelar orden rechazada', 'Se cancelará la orden y se liberará al mecánico.', action, { id });
        case 'go':
            return setPage(id);
        case 'searchHistory':
            return render();
        case 'historyDetail':
            {
                const records = visibleO().filter(o => o.vehicle === id && o.status === 'Entregado').sort((a, b) => b.closed.localeCompare(a.closed));
                return detail('Historial · ' + v.plate, `<p><b>Vehículo:</b> ${e(v.brand + ' ' + v.model)} · ${e(v.plate)}</p>${table(['Fecha', 'Servicio', 'Mecánico', 'Costo'], records.map(o => [e(stamp(o.closed)), e(o.work.tasks), e(mechanic(o.mechanic)?.name), e(money(o.work.total))]))}<div class="actions">${btn('Imprimir / guardar PDF', 'print', '', 'primary')}</div>`);
            }
        case 'exportCSV':
            return exportCSV();
        case 'clear':
            query = '';
            return render();
        case 'client':
            return adminAccountForm(null, false);
        case 'clientVehicle':
            return adminAccountForm(null, true);
        case 'activateClient':
            return adminAccountForm(c, false);
        case 'clientDetail':
            return showClientDetail(c);
        case 'editClient':
            return formAct('Actualizar datos personales', info('CI: ' + c.ci) + field('name', 'Nombre completo', 'text', c.name) + field('phone', 'Teléfono', 'tel', c.phone) + field('email', 'Correo', 'email', c.email) + field('address','Dirección','text',c.address || '',{optional:true}), 'editClient', { id });
        case 'vehicle':
            if (!is('Administrador', 'Cliente')) return toast('Acción no permitida.', true);
            if (is('Cliente')) {
                const owner = client(s.session.client);
                return formAct('Añadir vehículo a mi cuenta',
                    info('Propietario: ' + owner.name + ' · El auto se asociará automáticamente a tu cuenta.') + vehicleFields(),
                    'vehicle', { client: owner.id }, 'Añadir vehículo');
            }
            if (c) {
                return formAct('Asociar vehículo',
                    info('Propietario: ' + c.name + ' · CI: ' + c.ci) + vehicleFields(),
                    'vehicle', { client: c.id }, 'Registrar y vincular');
            }
            return formAct('Registrar vehículo',
                sel('client', 'Propietario (CI y nombre)', options(s.clients, c => c.ci + ' · ' + c.name)) + vehicleFields(),
                'vehicle');
        case 'km':
            return formAct('Actualizar kilometraje', info(`${v.plate} · Kilometraje actual: ${v.km} km`) + numeric('km', 'Nuevo kilometraje', v.km, true), 'km', { id });
        case 'vehicleDetail':
            return detail('Ficha del vehículo', `<p><b>Placa:</b> ${e(v.plate)}<br><b>Marca / modelo:</b> ${e(v.brand + ' ' + v.model)}<br><b>Cliente:</b> ${e(client(v.client)?.name)}<br><b>Año:</b> ${e(v.year || '—')}<br><b>Kilometraje:</b> ${v.km} km</p><h3>Actualizaciones</h3>${table(['Fecha', 'Anterior', 'Nuevo', 'Responsable'], v.updates.map(u => [e(stamp(u.at)), String(u.old), String(u.new), e(u.by)]))}`);
        case 'vehicleHistory':
            if ($('modal').open) $('modal').close();
            setPage('history');
            query = v.plate;
            return render();
        case 'reserve':
            {
                const specialties = [...new Set(s.mechanics.map(m => m.specialty))];
                modal('Reservar cita', info(`El diagnóstico tiene una tarifa de ${money(s.diagnosisFee ?? DEFAULT_DIAGNOSIS_FEE)}, pagadera si se realiza, incluso si rechazas la reparación.`) + sel('vehicle', 'Vehículo / placa', options(visibleV(), v => v.plate + ' · ' + v.brand + ' ' + v.model)) + field('day', 'Fecha', 'date', localDay(), { min: localDay() }) + field('time', 'Hora', 'time', '10:00') + sel('specialty', 'Especialidad', specialties.map(x => [x, x])) + text('reason', 'Motivo de atención') + `<div id="slot" class="notice full">Consulte la disponibilidad del horario.</div>`, d => commit('reserve', d), is('Cliente') ? 'Solicitar cita' : 'Confirmar reserva');
                const check = () => {
                    const day = $('f-day').value, time = $('f-time').value, sp = $('f-specialty').value, free = available(s, day, time, sp), pending = s.reservations.filter(r => r.day === day && r.time === time && r.specialty === sp && ['Solicitada','Confirmada', 'En espera','Cambio solicitado'].includes(r.status)).length;
                    $('slot').textContent = free.length > pending ? `Horario disponible · ${free.length - pending} cupo(s)` : 'Horario no disponible · Seleccione otra hora.';
                };
                $('fields').oninput = check;
                check();
                return;
            }
        case 'reschedule':
            return formAct('Cambiar fecha u horario', info('Reserva ' + r.id + ' · ' + r.specialty) + field('day', 'Nueva fecha', 'date', r.day, { min: localDay() }) + field('time', 'Nueva hora', 'time', r.time), 'reschedule', { id }, is('Cliente','Mecánico') ? 'Solicitar cambio' : 'Confirmar horario');
        case 'approveChange':
            return confirmAct('Confirmar nuevo horario', `Horario solicitado: ${r.proposed?.day} a las ${r.proposed?.time}. Se verificará la disponibilidad.`, action, { id });
        case 'cancel':
            return formAct('Cancelar reserva', info('Reserva ' + r.id) + text('reason', 'Motivo de cancelación'), 'cancel', { id }, 'Cancelar reserva');
        case 'assign':
            {
                const list = available(s, r.day, r.time, r.specialty, r.id);
                if (!list.length)
                    return confirmAct('Sin mecánico disponible', 'No hay mecánico con disponibilidad para esta orden. Déjela en espera.', 'wait', { id }, 'Dejar en espera');
                return formAct('Asignar mecánico al mantenimiento', info(`${r.id} · ${r.day} ${r.time} · ${r.specialty}`) + sel('mechanic', 'Mecánico disponible', options(list, m => m.name + ' · ' + m.start + '–' + m.end)), 'assign', { id }, 'Asignar orden');
            }
        case 'reservationDetail':
            return detail('Detalle de reserva', `<p>${status(r.status)}</p><p><b>ID:</b> ${e(r.id)}<br><b>Vehículo:</b> ${e(vehicle(r.vehicle)?.plate)}<br><b>Fecha y hora:</b> ${e(r.day + ' ' + r.time)}<br><b>Motivo:</b> ${e(r.reason)}<br><b>Especialidad:</b> ${e(r.specialty)}<br><b>Mecánico:</b> ${e(mechanic(r.mechanic)?.name || 'No asignado')}<br><b>Observaciones:</b> ${e(r.notes || 'Ninguna')}${r.proposed ? `<br><b>Nuevo horario solicitado:</b> ${e(r.proposed.day + ' ' + r.proposed.time)}` : ''}</p>`);
        case 'diagnosis':
            {
                const d = o.diagnosis || {};
                return formAct('Registrar diagnóstico', info(`${o.id} · ${vehicle(o.vehicle)?.plate} · ${mechanic(o.mechanic)?.name}`) + info(`Tarifa del diagnóstico: ${money(o.diagnosisFee || 0)}. Se genera el cobro al completarlo.`) + text('condition', 'Estado del vehículo', d.condition) + yes('has', '¿Se detectaron fallas?', d.has === false ? 'No' : 'Sí') + text('faults', 'Fallas detectadas', d.faults, true) + text('cause', 'Causa probable', d.cause, true) + text('tasks', 'Trabajos necesarios', d.tasks) + numeric('estimate', 'Costo estimado (Bs)', d.estimate ?? 0) + yes('complete', '¿Diagnóstico completo?', d.complete === false ? 'No' : 'Sí'), 'diagnosis', { id });
            }
        case 'budget':
            return budgetForm(o);
        case 'budgetReview':
            if (!is('Cliente') || o.status !== 'Presupuestado') return toast('Solo el propietario puede decidir un presupuesto pendiente.', true);
            return modal('Autorizar presupuesto', info(`${o.id} · ${vehicle(o.vehicle)?.plate} · Reparación: ${money(o.budget.total)} · Mano de obra: ${money(o.budget.labor)} · Diagnóstico obligatorio: ${money(o.diagnosisFee || 0)} · Total si aceptas: ${money(o.budget.total + (o.diagnosisFee || 0))}. Si rechazas, la reparación se cancela, el mecánico se libera de esta orden y solo pagas el diagnóstico. Al aprobar autorizas la compra y el mantenimiento.`) + `<div class="full">${table(['Repuesto', 'Cantidad', 'Precio'], o.budget.items.map(i => [e(i.name), String(i.qty), e(money(i.price))]))}</div>` + sel('decision', 'Tu decisión', [['', 'Selecciona una opción'], ['yes', 'Aprobar y autorizar servicio'], ['no', 'Rechazar y cancelar reparación']]) + text('reason', 'Motivo u observaciones (opcional)', '', true), d => commit('budgetDecision', { id, accept: d.decision === 'yes', reason: d.reason, version: o.budget.revision || o.budget.at }), 'Enviar decisión al administrador');
        case 'request':
            return formAct('Solicitar repuesto', info('Orden ' + id) + sel('part', 'Repuesto requerido', options(s.parts, p => `${p.name} · stock: ${p.stock}`)) + numeric('qty', 'Cantidad', 1, true), 'request', { order: id }, 'Verificar y solicitar');
        case 'part':
            return formAct('Registrar repuesto', field('sku', 'Código SKU') + field('name', 'Nombre de repuesto') + text('description','Descripción','',true) + numeric('stock', 'Stock inicial', 0, true) + numeric('price', 'Precio unitario (Bs) — opcional', '', false, true) + sel('supplier', 'Proveedor', options(s.suppliers)), 'part');
        case 'priceRequest':
            return confirmAct('Solicitar precio al proveedor', `Se enviará una consulta de precio de ${p.name}.`, action, { part: id });
        case 'dispatch':
            return confirmAct('Registrar despacho', 'El repuesto se enviará al taller para su recepción y verificación.', action, { id });
        case 'partPrice':
            return formAct('Actualizar precio según cotización', info(p.name) + numeric('price', 'Nuevo precio (Bs)', p.price ?? ''), 'partPrice', { id });
        case 'quote':
            return formAct('Responder solicitud de cotización', info(`${q.id} · ${part(q.part)?.name} · Cantidad: ${q.qty}`) + yes('available', '¿Proveedor dispone del repuesto?') + numeric('price', 'Precio unitario (Bs)', part(q.part)?.price ?? 0) + numeric('days', 'Plazo de entrega (días)', 1, true), 'quote', { id });
        case 'quoteDecision':
            return modal('Decidir cotización', info(`${part(q.part)?.name} · ${q.qty} unidades · ${money(q.quote.price * q.qty)} · ${q.quote.days} días`) + sel('decision', 'Decisión', [['yes', q.priceOnly ? 'Aceptar y actualizar precio' : 'Aceptar y emitir pedido'], ['no', 'Anular solicitud']]), d => commit('quoteDecision', { id, accept: d.decision === 'yes' }), 'Confirmar decisión');
        case 'receive':
            return formAct('Recibir y verificar repuesto', info(`${q.qty} unidades de ${part(q.part)?.name}. La recepción aumentará el stock.`) + yes('verified', '¿Cantidad y estado verificados?'), 'receive', { id });
        case 'deliverPart':
            return confirmAct('Entregar repuesto al mecánico', `Se descontarán ${q.qty} unidades del inventario y quedarán asociadas a ${q.order}.`, action, { id });
        case 'requestDetail':
            return detail('Solicitud ' + id, `<p>${status(q.status)}</p><p><b>Orden:</b> ${e(q.order)}<br><b>Repuesto:</b> ${e(part(q.part)?.name)}<br><b>Cantidad:</b> ${q.qty}<br><b>Proveedor:</b> ${e(supplier(q.supplier)?.name)}<br><b>Cotización:</b> ${q.quote ? e(money(q.quote.price)) + ' · ' + q.quote.days + ' días' : 'Pendiente'}</p>`);
        case 'work':
            {
                const w = o.work || {};
                const items = s.requests.filter(q => q.order === id && q.status === 'Entregado');
                return formAct('Registrar servicio realizado', info(`Repuestos entregados: ${items.map(q => part(q.part)?.name + ' × ' + q.qty).join(', ') || 'Ninguno'}. Se calcularán automáticamente los costos de los repuestos.`) + text('tasks', 'Trabajos realizados', w.tasks) + text('observations', 'Observaciones del servicio', w.observations) + numeric('labor', 'Costo real de mano de obra (Bs)', w.labor ?? o.budget?.labor ?? 0) + yes('complete', '¿Trabajo terminado?', w.complete === false ? 'No' : 'Sí') + info('Si el trabajo está terminado, el mecánico quedará disponible para otra orden. La entrega sigue pendiente.'), 'work', { id }, 'Guardar servicio');
            }
        case 'validateWork':
            return modal('Validar trabajos y costos', info(`Costo de reparación: ${money(o.work.total)} · Diagnóstico: ${money(o.diagnosisFee || 0)} · ${o.work.tasks}`) + sel('decision', 'Validación', [['yes', 'Trabajos y costos correctos'], ['no', 'Solicitar revisión']]) + text('reason', 'Observaciones de revisión', '', true), d => commit('validateWork', { id, accept: d.decision === 'yes', reason: d.reason }), 'Registrar validación');
        case 'conform':
            return modal('Conformidad del cliente', info(`${o.id} · Total final con diagnóstico: ${money(o.work.total + (o.diagnosisFee || 0))} · Ya pagado: ${money(billing(o).paid)} · Saldo: ${money(billing(o).due)}`) + sel('decision', '¿Autoriza la entrega?', [['yes', 'Sí, autorizar entrega'], ['no', 'No, registrar observaciones']]) + text('reason', 'Observaciones', '', true), d => commit('conform', { id, accept: d.decision === 'yes', reason: d.reason }), 'Registrar conformidad');
        case 'reopen':
            return confirmAct('Solicitar conformidad', 'Se reabrirá la confirmación del cliente.', action, { id });
        case 'close':
            return formAct('Finalizar mantenimiento y entregar vehículo', info(`Saldo pendiente: ${money(billing(o).due)}. Se actualizará el historial y el kilometraje en una única operación.`) + numeric('km','Kilometraje final',vehicle(o.vehicle).km,true) + text('observations','Observaciones de entrega','',true), action, { id }, 'Cerrar orden y entregar');
        case 'orderDetail':
            return orderDetail(o);
        case 'print':
            return window.print();
        case 'export':
            {
                const payload = is('Administrador') ? Object.fromEntries(Object.entries(s).filter(([key]) => key !== 'accounts')) : is('Cliente') ? {
                    clients: s.clients.filter(c => c.id === s.session.client),
                    vehicles: visibleV(),
                    reservations: visibleR(),
                    orders: visibleO()
                } : is('Mecánico') ? { orders: visibleO(), reservations: visibleR(), requests: visibleQ() } : { requests: visibleQ() };
                const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'pistonia-respaldo.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                return toast('Respaldo exportado.');
            }
        case 'reset':
            if (!is('Administrador'))
                return toast('Acción reservada a administración.', true);
            return modal('Restablecer datos', info('Se eliminarán los cambios locales y se cargarán datos ficticios. Esta acción no se puede deshacer.'), async () => {
                await locked(() => { s = demoSeed(); save(s); });
                setPage('home');
                toast('Datos de demostración restablecidos.');
                return true;
            }, 'Restablecer');
        case 'addItem':
        case 'removeItem':
            return;
    }
}

// Acceso de demostración y áreas de trabajo por rol.
const roleInfo = {
    Administrador: ['shield', 'Gestiona clientes, agenda, compras y entregas.'],
    Cliente: ['user', 'Reserva citas, aprueba presupuestos y revisa tu historial.'],
    Mecánico: ['wrench', 'Diagnostica, solicita repuestos y registra trabajos.'],
    Proveedor: ['truck', 'Responde cotizaciones y gestiona despachos.']
};
const dashboardCopy = {
    Administrador: ['El control de tu taller empieza aquí.', 'Administra reservas, órdenes, inventario y entregas desde un solo lugar.'],
    Cliente: ['Tu vehículo, siempre al día.', 'Reserva tu próxima cita, revisa presupuestos y consulta el historial de tus vehículos.'],
    Mecánico: ['Tus trabajos, listos para comenzar.', 'Revisa tus órdenes asignadas, registra diagnósticos y completa los servicios.'],
    Proveedor: ['Conecta tu inventario con el taller.', 'Consulta las solicitudes de repuestos, envía cotizaciones y registra despachos.']
};
let selectedRole = role();

function accountList(r) {
    if (r === 'Cliente')
        return ['client', s.clients];
    if (r === 'Mecánico')
        return ['mechanic', s.mechanics];
    if (r === 'Proveedor')
        return ['supplier', s.suppliers];
    return null;
}

function demoAccountList(r) {
    return r === 'Cliente' ? ['client', demoClients()] : accountList(r);
}

function accountName() {
    const account = accountList(role());
    return account ? by(account[1], s.session[account[0]])?.name || role() : 'Administrador';
}

function renderLogin() {
    $('login-roles').innerHTML = ['Administrador', 'Cliente', 'Mecánico', 'Proveedor'].map(r => `
        <button type="button" class="login-role ${r === selectedRole ? 'selected' : ''}" data-login-role="${r}" aria-pressed="${r === selectedRole}">
            <span class="login-role-icon">${icon(roleInfo[r][0])}</span>
            <span><strong>${r}</strong><small>${roleInfo[r][1]}</small></span>
            <span class="role-check">${icon('check')}</span>
        </button>`).join('');
    const account = demoAccountList(selectedRole);
    $('login-account-wrap').hidden = !account;
    if (account) {
        $('login-account').innerHTML = account[1].map(x => `<option value="${e(x.id)}" ${x.id === s.session[account[0]] ? 'selected' : ''}>${e(x.name)}</option>`).join('');
    }
}

function showLogin() {
    selectedRole = role();
    $('workspace-shell').hidden = true;
    $('login').hidden = false;
    renderLogin();
}

function enterWorkspace() {
    personal = false;
    s.session.role = selectedRole;
    const account = demoAccountList(selectedRole);
    if (account)
        s.session[account[0]] = $('login-account').value;
    if (account && !s.session[account[0]]) return toast('No hay cuentas de demostración disponibles.', true);
    openWorkspace();
}

function openWorkspace() {
    if (!localStorage.getItem(KEY)) save(s);
    rememberSession();
    $('login').hidden = true;
    $('workspace-shell').hidden = false;
    setPage('home');
}

// El registro y el acceso personal están separados del selector académico de roles.
function personalAccess(create) {
    const passwordFields = field('password', 'Contraseña', 'password', '', {
        help: create ? 'Mínimo 8 caracteres. Usa una contraseña ficticia para la demostración.' : ''
    });
    const html = create
        ? info('Crea una cuenta local de cliente. Podrás añadir tus vehículos después de ingresar.')
            + clientFields() + passwordFields + field('confirm', 'Confirmar contraseña', 'password')
        : field('email', 'Correo electrónico', 'email') + passwordFields;
    modal(create ? 'Crear cuenta de cliente' : 'Ingresar a mi cuenta', html, async data => {
        await locked(async () => {
            const current = load();
            const updated = create ? await signup(current, data) : await signin(current, data.email, data.password);
            if (create) save(updated);
            s = updated;
        });
        personal = true;
        openWorkspace();
        if (create) {
            setPage('vehicles');
            toast('¡Cuenta creada! Añade tu primer vehículo.');
        } else {
            toast('Bienvenido a Pistonia.');
        }
        return true;
    }, create ? 'Crear cuenta' : 'Iniciar sesión');
    $('f-password').autocomplete = create ? 'new-password' : 'current-password';
    $('f-password').maxLength = 128;
    if (create) {
        $('f-password').minLength = 8;
        $('f-confirm').autocomplete = 'new-password';
        $('f-confirm').maxLength = 128;
    }
}

function downloadJSON(data, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportOperational() {
    const r = operationalReport(visibleR(), visibleO(), reportFrom, reportTo);
    const rows = [['Tipo','ID','Placa / repuesto','Fecha','Detalle','Estado','Costo Bs']];
    if (is('Proveedor')) {
        for (const q of visibleQ().filter(q => (!reportFrom || q.at.slice(0,10) >= reportFrom) && (!reportTo || q.at.slice(0,10) <= reportTo))) rows.push(['Pedido',q.id,part(q.part)?.name,q.at,q.qty,q.status,'']);
    } else {
        for (const x of r.reservations) rows.push(['Reserva',x.id,vehicle(x.vehicle)?.plate,x.day,x.reason,x.status,'']);
        for (const x of r.diagnoses) rows.push(['Diagnóstico',x.id,vehicle(x.vehicle)?.plate,x.diagnosis.at,x.diagnosis.faults,x.status,x.diagnosisFee || 0]);
        for (const x of r.services) rows.push(['Servicio',x.id,vehicle(x.vehicle)?.plate,x.closed,x.work.tasks,x.status,billing(x).total]);
    }
    const csv = rows.map(row => row.map(value => '"' + String(value ?? '').replace(/^[=+@-]/,"'$&").replace(/"/g,'""') + '"').join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'pistonia-operaciones.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000); toast('Reporte operativo exportado.');
}

function exportCSV() {
    const provider = is('Proveedor');
    const rows = provider
        ? [['Solicitud', 'Repuesto', 'Cantidad', 'Estado'], ...visibleQ().map(q => [q.id, part(q.part)?.name, q.qty, q.status])]
        : [['Orden', 'Placa', 'Estado', 'Diagnóstico Bs', 'Mano de obra Bs', 'Repuestos Bs', 'Total Bs', 'Pagado Bs', 'Saldo Bs'], ...visibleO().filter(o => billing(o).total > 0).map(o => { const b = billing(o); return [o.id, vehicle(o.vehicle)?.plate, o.status, ...b.charges.map(c => c.amount), b.total, b.paid, b.due]; })];
    const csvCell = value => {
        let text = String(value ?? '');
        if (/^[=+@-]/.test(text))
            text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
    };
    const csv = rows.map(row => row.map(csvCell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pistonia-reporte.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Reporte exportado.');
}
let submitting = false;
$('form').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (submitting || !modalHandler) return;
    const data = Object.fromEntries(new FormData($('form')));
    submitting = true;
    for (const id of ['submit', 'dismiss', 'cancel-modal']) $(id).disabled = true;
    try {
        if (await modalHandler(data)) $('modal').close();
    } catch (err) {
        $('form-error').textContent = err.message;
    } finally {
        submitting = false;
        for (const id of ['submit', 'dismiss', 'cancel-modal']) $(id).disabled = false;
    }
});
$('modal').addEventListener('cancel', ev => {
    if (submitting) ev.preventDefault();
});
$('modal').addEventListener('close', () => {
    $('fields').oninput = null;
    $('fields').onclick = null;
    modalHandler = null;
});
$('dismiss').onclick = $('cancel-modal').onclick = () => $('modal').close();
document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-action]');
    if (b) {
        ev.preventDefault();
        try {
            handle(b.dataset.action, b.dataset.id);
        }
        catch (err) {
            toast(err.message, true);
        }
    }
});
$('role').onchange = () => {
    if (personal) return;
    const target = $('role').value;
    const accounts = demoAccountList(target);
    if (accounts && !accounts[1].some(c => c.id === s.session[accounts[0]])) {
        if (!accounts[1].length) { render(); return toast('No hay cuentas de demostración disponibles.', true); }
        s.session[accounts[0]] = accounts[1][0].id;
    }
    s.session.role = target;
    rememberSession();
    setPage('home');
    toast('Perfil de demostración cambiado.');
};
$('identity').onchange = () => {
    if (personal) return;
    const k = is('Cliente') ? 'client' : is('Mecánico') ? 'mechanic' : 'supplier';
    s.session[k] = $('identity').value;
    rememberSession();
    render();
};
$('bell').onclick = () => detail('Notificaciones', noticeHTML(inbox(s)));
$('menu').onclick = () => {
    const on = $('sidebar').classList.toggle('open');
    $('menu').setAttribute('aria-expanded', String(on));
};
window.addEventListener('hashchange', () => {
    const p = location.hash.slice(1);
    if (p !== page)
        setPage(p);
});
$('login-roles').addEventListener('click', ev => {
    const button = ev.target.closest('[data-login-role]');
    if (!button)
        return;
    selectedRole = button.dataset.loginRole;
    renderLogin();
});
$('login-enter').onclick = enterWorkspace;
$('create-account').onclick = () => personalAccess(true);
$('sign-in-account').onclick = () => personalAccess(false);
$('logout').onclick = () => {
    sessionStorage.removeItem(sessionKey);
    personal = false;
    showLogin();
};
$('bell').innerHTML = icon('bell') + '<span id="badge"></span>';
page = location.hash.slice(1) || 'home';
if (restoreSession()) {
    $('login').hidden = true;
    $('workspace-shell').hidden = false;
    render();
} else {
    showLogin();
}

window.addEventListener('storage', ev => {
    if (ev.key !== KEY) return;
    s = latestState();
    if (!$('workspace-shell').hidden && !$('modal').open) render();
});
setInterval(() => dailyBackup(s), 60000);
