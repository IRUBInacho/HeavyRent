'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../validation.js');

test('Cálculo inclusivo de fechas con addRentalDays y rentalDays', () => {
  assert.equal(V.addRentalDays('2026-12-19', 1), '2026-12-19');
  assert.equal(V.addRentalDays('2026-12-19', 4), '2026-12-22');
  assert.equal(V.rentalDays('2026-12-19', '2026-12-22'), 4);
  assert.equal(V.addRentalDays('2026-12-19', 31), '');
});

test('Estado automático de maquinaria: ocupado solo durante reserva confirmada vigente', () => {
  const machine = { code: 'HR-105', status: 'disponible' };
  const maintenanceMachine = { code: 'HR-004', status: 'mantenimiento' };
  const orders = [{
    id: 'HR-SOL-MXUTQIP2',
    status: 'confirmada',
    machineCodes: ['HR-105', 'HR-104'],
    start: '2026-12-19',
    end: '2026-12-22',
    items: [
      { code: 'HR-105', start: '2026-12-19', end: '2026-12-22', days: 4, subtotal: 1180000 },
      { code: 'HR-104', start: '2026-12-19', end: '2026-12-20', days: 2, subtotal: 1580000 }
    ]
  }];

  assert.equal(V.equipmentStatus(machine, orders, '2026-12-18'), 'disponible');
  assert.equal(V.equipmentStatus(machine, orders, '2026-12-20'), 'ocupado');
  assert.equal(V.equipmentStatus(machine, orders, '2026-12-23'), 'disponible');
  assert.equal(V.equipmentStatus({ code: 'HR-104', status: 'disponible' }, orders, '2026-12-21'), 'disponible');
  assert.equal(V.equipmentStatus(maintenanceMachine, orders, '2026-12-20'), 'mantenimiento');
});

test('Detección de conflictos respeta rangos independientes por equipo y excluye el propio folio', () => {
  const orders = [{
    id: 'HR-SOL-1',
    status: 'confirmada',
    machineCodes: ['HR-105', 'HR-104'],
    start: '2026-12-19',
    end: '2026-12-22',
    items: [
      { code: 'HR-105', start: '2026-12-19', end: '2026-12-22', days: 4 },
      { code: 'HR-104', start: '2026-12-19', end: '2026-12-20', days: 2 }
    ]
  }];

  assert.equal(V.bookingConflicts('2026-12-21', '2026-12-22', ['HR-104'], orders).length, 0);
  assert.equal(V.bookingConflicts('2026-12-21', '2026-12-22', ['HR-105'], orders).length, 1);
  assert.equal(V.bookingConflicts('2026-12-21', '2026-12-22', ['HR-105'], orders, 'HR-SOL-1').length, 0);
});
