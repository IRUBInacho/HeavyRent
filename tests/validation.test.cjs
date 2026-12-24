'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../validation.js');

const TODAY = '2026-12-19';
const MACHINES = [
  { code: 'HR-001', type: 'Retroexcavadora', brand: 'JCB', model: '3CX', year: 2022, rate: 185000, status: 'disponible' },
  { code: 'HR-004', type: 'Bulldozer', brand: 'Komatsu', model: 'D65EX', year: 2020, rate: 375000, status: 'mantenimiento' },
  { code: 'HR-104', type: 'Cosechadora', brand: 'New Holland', model: 'CR7.90', year: 2022, rate: 790000, status: 'disponible' },
  { code: 'HR-105', type: 'Tractor agrícola', brand: 'Case IH', model: 'Puma 185', year: 2024, rate: 295000, status: 'disponible' }
];

function validPersonaForm(overrides = {}) {
  return {
    customerType: 'persona',
    name: 'Camila Torres',
    rut: '12.345.678-5',
    email: 'camila.torres@ejemplo.cl',
    phone: '912345678',
    company: '',
    location: 'San Vicente de Tagua Tagua, Región de O\'Higgins',
    start: '2026-12-19',
    itemDays: { 'HR-105': 4 },
    terms: true,
    ...overrides
  };
}

test('01. Valida RUN/RUT chileno con dígito verificador numérico, 0 y K', () => {
  assert.equal(V.validRut('12.345.678-5'), true);
  assert.equal(V.validRut('11111112k'), true);
  assert.equal(V.validRut('11.111.117-0'), true);
  assert.equal(V.validRut('76.543.210-3'), true);
});

test('02. Rechaza RUN/RUT con dígito verificador incorrecto o formato inválido', () => {
  assert.equal(V.validRut('12.345.678-9'), false);
  assert.equal(V.validRut('12345-6'), false);
  assert.equal(V.validRut(''), false);
});

test('03. Exige nombre y apellido (5–80 caracteres) para solicitante o contacto', () => {
  const shortName = V.validateBooking(validPersonaForm({ name: 'Camila' }), [MACHINES[3]], [], TODAY);
  assert.equal(shortName.ok, false);
  assert.ok(shortName.errors.name);
});

test('04. Diferencia persona natural vs. empresa exigiendo razón social a empresas', () => {
  const missingCompany = V.validateBooking(
    validPersonaForm({ customerType: 'empresa', rut: '76.543.210-3', company: '' }),
    [MACHINES[3]],
    [],
    TODAY
  );
  assert.equal(missingCompany.ok, false);
  assert.ok(missingCompany.errors.company);

  const validCompany = V.validateBooking(
    validPersonaForm({ customerType: 'empresa', rut: '76.543.210-3', company: 'Constructora Los Andes SpA' }),
    [MACHINES[3]],
    [],
    TODAY
  );
  assert.equal(validCompany.ok, true);
});

test('05. Valida formato de correo electrónico', () => {
  const badEmail = V.validateBooking(validPersonaForm({ email: 'correo-sin-arroba.cl' }), [MACHINES[3]], [], TODAY);
  assert.equal(badEmail.ok, false);
  assert.ok(badEmail.errors.email);
});

test('06. Valida teléfono móvil chileno de 9 dígitos (9XXXXXXXX)', () => {
  const badPhone = V.validateBooking(validPersonaForm({ phone: '22345678' }), [MACHINES[3]], [], TODAY);
  assert.equal(badPhone.ok, false);
  assert.equal(badPhone.errors.phone, 'Ingresa un teléfono móvil chileno de 9 dígitos (9XXXXXXXX).');

  const spacedPhone = V.validateBooking(validPersonaForm({ phone: '9 8765-4321' }), [MACHINES[3]], [], TODAY);
  assert.equal(spacedPhone.ok, true);
});

test('07. Rechaza fechas de inicio anteriores al día actual', () => {
  const past = V.validateBooking(validPersonaForm({ start: '2026-12-18' }), [MACHINES[3]], [], TODAY);
  assert.equal(past.ok, false);
  assert.ok(past.errors.start);
});

test('08. Aplica rango permitido de 1 a 30 días por equipo', () => {
  const zeroDays = V.validateBooking(validPersonaForm({ itemDays: { 'HR-105': 0 } }), [MACHINES[3]], [], TODAY);
  const overLimit = V.validateBooking(validPersonaForm({ itemDays: { 'HR-105': 31 } }), [MACHINES[3]], [], TODAY);
  const maxAllowed = V.validateBooking(validPersonaForm({ itemDays: { 'HR-105': 30 } }), [MACHINES[3]], [], TODAY);
  assert.equal(zeroDays.ok, false);
  assert.ok(zeroDays.errors.duration);
  assert.equal(overLimit.ok, false);
  assert.ok(overLimit.errors.duration);
  assert.equal(maxAllowed.ok, true);
});

test('09. Calcula devoluciones inclusivas y subtotales independientes por maquinaria', () => {
  const res = V.validateBooking(
    validPersonaForm({ itemDays: { 'HR-105': 4, 'HR-104': 2 } }),
    [MACHINES[3], MACHINES[2]],
    [],
    TODAY
  );
  assert.equal(res.ok, true);
  assert.equal(res.days, 4);
  assert.equal(res.total, 2760000);
  const tractor = res.lines.find(l => l.code === 'HR-105');
  const harvester = res.lines.find(l => l.code === 'HR-104');
  assert.equal(tractor.end, '2026-12-22');
  assert.equal(tractor.subtotal, 1180000);
  assert.equal(harvester.end, '2026-12-20');
  assert.equal(harvester.subtotal, 1580000);
});

test('10. Exige ubicación de obra válida y aceptación explícita de condiciones', () => {
  const noLocation = V.validateBooking(validPersonaForm({ location: 'Rancag' }), [MACHINES[3]], [], TODAY);
  const noTerms = V.validateBooking(validPersonaForm({ terms: false }), [MACHINES[3]], [], TODAY);
  assert.equal(noLocation.ok, false);
  assert.ok(noLocation.errors.location);
  assert.equal(noTerms.ok, false);
  assert.ok(noTerms.errors.terms);
});

test('11. Bloquea solapamiento sobre reservas confirmadas vigentes', () => {
  const orders = [{
    id: 'HR-SOL-CONF1',
    status: 'confirmada',
    machineCodes: ['HR-105'],
    start: '2026-12-20',
    end: '2026-12-23',
    items: [{ code: 'HR-105', start: '2026-12-20', end: '2026-12-23', days: 4 }]
  }];
  const conflict = V.validateBooking(validPersonaForm({ start: '2026-12-19', itemDays: { 'HR-105': 4 } }), [MACHINES[3]], orders, TODAY);
  assert.equal(conflict.ok, false);
  assert.ok(conflict.errors.end);
});

test('12. Permite cotizar cuando solo existe una cotización pendiente en esas fechas', () => {
  const orders = [{
    id: 'HR-SOL-PEND1',
    status: 'pendiente',
    machineCodes: ['HR-105'],
    start: '2026-12-19',
    end: '2026-12-22',
    items: [{ code: 'HR-105', start: '2026-12-19', end: '2026-12-22', days: 4 }]
  }];
  const allowed = V.validateBooking(validPersonaForm(), [MACHINES[3]], orders, TODAY);
  assert.equal(allowed.ok, true);
});

test('13. Libera fechas tras la cancelación administrativa de una reserva', () => {
  const orders = [{
    id: 'HR-SOL-CANC1',
    status: 'cancelada',
    machineCodes: ['HR-105'],
    start: '2026-12-19',
    end: '2026-12-22',
    items: [{ code: 'HR-105', start: '2026-12-19', end: '2026-12-22', days: 4 }]
  }];
  const allowed = V.validateBooking(validPersonaForm(), [MACHINES[3]], orders, TODAY);
  assert.equal(allowed.ok, true);
});

test('14. Restringe solicitudes que incluyan maquinaria en mantenimiento', () => {
  const maintenanceRes = V.validateBooking(
    validPersonaForm({ itemDays: { 'HR-004': 2 } }),
    [MACHINES[1]],
    [],
    TODAY
  );
  assert.equal(maintenanceRes.ok, false);
  assert.ok(maintenanceRes.errors.machine);
});

test('15. Valida alta de inventario: rechaza códigos duplicados o inválidos y acepta equipo nuevo', () => {
  const duplicated = V.validateMachine({
    code: 'hr-001',
    type: 'Retroexcavadora',
    brand: 'JCB',
    model: '4CX',
    year: 2024,
    rate: 210000,
    status: 'disponible'
  }, MACHINES, 2026);
  assert.equal(duplicated.ok, false);
  assert.ok(duplicated.errors.code);

  const badRate = V.validateMachine({
    code: 'HR-007',
    type: 'Tractor agrícola',
    brand: 'John Deere',
    model: '6150M',
    year: 2024,
    rate: 10000,
    status: 'disponible'
  }, MACHINES, 2026);
  assert.equal(badRate.ok, false);
  assert.ok(badRate.errors.rate);

  const created = V.validateMachine({
    code: 'hr-007',
    type: 'Tractor agrícola',
    brand: 'John Deere',
    model: '6150M',
    year: 2024,
    rate: 265000,
    status: 'disponible'
  }, MACHINES, 2026);
  assert.equal(created.ok, true);
  assert.equal(created.code, 'HR-007');
});
