/* Apps Script de la planilla "QualityOS · Pedidos de piloto".
 * Recibe cada pedido del formulario de piloto/index.html, lo agrega como fila y te avisa por mail.
 *
 * Cómo se instala (una sola vez, desde la planilla):
 *   1. Extensiones → Apps Script. Borrá lo que haya y pegá este archivo entero. Guardá.
 *   2. Implementar → Nueva implementación → tipo "App web".
 *        Ejecutar como: Yo.   Quién tiene acceso: Cualquier usuario.
 *      Google pide permiso para escribir en tus planillas y mandar mails como vos: aceptá.
 *   3. Copiá la URL que termina en /exec y pegala en PILOTO_CONFIG.sheetUrl (piloto/piloto.js).
 * Si cambiás este código: Implementar → Gestionar implementaciones → editar → Versión nueva.
 */
var AVISAR_A = Session.getEffectiveUser().getEmail();   // te llega a vos, el dueño de la planilla
var COLUMNAS = ['Fecha', 'Empresa', 'Nombre', 'Email', 'Rubro', 'Estado'];

function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  // Solo los 4 campos del formulario y recortados: cualquiera puede llamar a esta URL.
  var fila = ['empresa', 'nombre', 'email', 'rubro'].map(function (k) {
    return String(d[k] || '').trim().slice(0, 200);
  });
  if (!fila[0] || !fila[3]) return ContentService.createTextOutput('falta');

  // Lock: si llegan dos pedidos juntos, que no se pisen en la misma fila.
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var hoja = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (hoja.getLastRow() === 0) hoja.appendRow(COLUMNAS);
    // Un texto que empieza con = + - @ la planilla lo tomaría como fórmula: se le antepone '.
    hoja.appendRow([new Date()].concat(fila.map(function (v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }), ['Nuevo']));
  } finally {
    lock.releaseLock();
  }

  MailApp.sendEmail(AVISAR_A, 'Nuevo pedido de piloto · ' + fila[0],
    'Empresa: ' + fila[0] + '\nNombre: ' + fila[1] + '\nEmail: ' + fila[2] + '\nRubro: ' + fila[3] +
    '\n\nEstá en la planilla: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  return ContentService.createTextOutput('ok');
}
