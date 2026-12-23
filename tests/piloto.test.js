// Pruebas de piloto/piloto.js (formulario de la página de venta).
// Correr con:  node --test 'tests/*.test.js'
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../piloto/piloto.js');

const BIEN = { empresa: ' Planta Sur SA ', nombre: 'Ana', email: 'Ana@Planta.com.ar', rubro: 'Alimentos' };

test('un pedido completo pasa y queda limpio', () => {
  const v = P.validar(BIEN);
  assert.deepEqual(v.errores, {});
  assert.equal(v.datos.empresa, 'Planta Sur SA', 'sin espacios de más');
  assert.equal(v.datos.email, 'ana@planta.com.ar', 'email en minúsculas');
});

test('marca cada campo que falta o está mal', () => {
  const v = P.validar({ empresa: '', nombre: '  ', email: 'ana@planta', rubro: 'Minería' });
  assert.deepEqual(Object.keys(v.errores).sort(), ['email', 'empresa', 'nombre', 'rubro']);
});

test('recorta textos muy largos', () => {
  assert.equal(P.validar(Object.assign({}, BIEN, { empresa: 'x'.repeat(500) })).datos.empresa.length, 200);
});

test('el campo trampa delata a los robots', () => {
  assert.equal(P.esRobot(BIEN), false);
  assert.equal(P.esRobot(Object.assign({ web: 'http://spam' }, BIEN)), true);
});

test('sin planilla conectada, el pedido sale por mail con los datos', async () => {
  const r = await P.enviar(P.validar(BIEN).datos, { sheetUrl: '', email: 'yo@ejemplo.com' });
  assert.ok(r.mail.startsWith('mailto:yo@ejemplo.com?subject='));
  assert.match(decodeURIComponent(r.mail), /Empresa: Planta Sur SA/);
});

test('con planilla conectada, manda los 4 datos a la URL', async () => {
  const pedidos = [];
  global.fetch = (url, op) => { pedidos.push({ url, op }); return Promise.resolve({}); };
  const r = await P.enviar(P.validar(BIEN).datos, { sheetUrl: 'https://script.google.com/macros/s/x/exec', email: 'yo@ejemplo.com' });
  assert.deepEqual(r, { ok: true });
  assert.equal(pedidos[0].url, 'https://script.google.com/macros/s/x/exec');
  assert.deepEqual(JSON.parse(pedidos[0].op.body), P.validar(BIEN).datos);
  delete global.fetch;
});
