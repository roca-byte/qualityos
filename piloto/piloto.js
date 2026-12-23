/* Página "Pedí tu piloto": valida el formulario y guarda el pedido.
 *
 * Los pedidos van a una planilla de Google por medio de un Apps Script (ver apps-script.gs),
 * que además avisa por mail. Mientras PILOTO_CONFIG.sheetUrl esté vacío, o si el envío falla,
 * se abre un mail ya escrito para que el pedido no se pierda.
 * Para cambiar de destino más adelante (por ejemplo Supabase), solo se cambia Piloto.enviar.
 *
 * Igual que la app: script clásico, un objeto global, sin build. La validación es una función
 * pura (Piloto.validar) para poder probarla con Node (tests/piloto.test.js).
 */
var PILOTO_CONFIG = {
  // URL de la app web de Apps Script ("Implementar → Nueva implementación → App web").
  // Termina en /exec. Es pública a propósito: solo sirve para agregar filas a la planilla.
  sheetUrl: 'https://script.google.com/macros/s/AKfycbzdRQXcN-wfPiCzzgs00xRT4WuHI0mCxX8ASlmFS4g0NzUzJo4L_nBwack1K19N9FegIA/exec',
  // A dónde va el mail cuando la planilla no está conectada (o si el envío falla).
  email: 'maxyroca7@gmail.com'
};

var Piloto = (function () {
  var RUBROS = ['Alimentos', 'Bebidas', 'Químicos y agroquímicos', 'Cosmética', 'Envases', 'Otro'];
  // Un email "razonable": algo@algo.algo. El chequeo de verdad es que conteste.
  var EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function limpiar(v) { return String(v == null ? '' : v).trim().slice(0, 200); }

  // Devuelve { datos, errores }: datos limpios y un mensaje por cada campo con problema.
  function validar(entrada) {
    var d = {
      empresa: limpiar(entrada.empresa),
      nombre: limpiar(entrada.nombre),
      email: limpiar(entrada.email).toLowerCase(),
      rubro: limpiar(entrada.rubro)
    };
    var errores = {};
    if (!d.empresa) errores.empresa = 'Escribí el nombre de la empresa.';
    if (!d.nombre) errores.nombre = 'Escribí tu nombre.';
    if (!EMAIL_OK.test(d.email)) errores.email = 'Revisá el email: así no te puedo responder.';
    if (RUBROS.indexOf(d.rubro) < 0) errores.rubro = 'Elegí el rubro.';
    return { datos: d, errores: errores };
  }

  // Campo trampa: las personas no lo ven; si viene completo, lo llenó un robot.
  function esRobot(entrada) { return limpiar(entrada.web) !== ''; }

  function mailPedido(d, para) {
    var asunto = 'Piloto de QualityOS · ' + d.empresa;
    var cuerpo = 'Hola Maxi, quiero pedir el piloto de QualityOS.\n\n' +
      'Empresa: ' + d.empresa + '\nNombre: ' + d.nombre + '\nEmail: ' + d.email + '\nRubro: ' + d.rubro + '\n';
    return 'mailto:' + para + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo);
  }

  // Apps Script no responde a los pedidos "preflight" de CORS, por eso va como texto simple
  // y sin leer la respuesta (no-cors). Si la red falla, fetch igual lo avisa con un error.
  function aPlanilla(d, url) {
    return fetch(url, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(d)
    });
  }

  // Guarda el pedido. Sin planilla conectada devuelve { mail } para abrir el correo.
  function enviar(d, c) {
    c = c || PILOTO_CONFIG;
    if (!c.sheetUrl) return Promise.resolve({ mail: mailPedido(d, c.email) });
    return aPlanilla(d, c.sheetUrl).then(function () { return { ok: true }; });
  }

  return { RUBROS: RUBROS, validar: validar, esRobot: esRobot, mailPedido: mailPedido, enviar: enviar };
})();

if (typeof module !== 'undefined') module.exports = Piloto;

// ── Interfaz (solo en el navegador) ──
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('form-piloto');
    if (!form) return;
    var boton = form.querySelector('button[type=submit]');
    var estado = document.getElementById('form-estado');

    function mostrarErrores(errores) {
      form.querySelectorAll('[data-error]').forEach(function (el) {
        var campo = el.getAttribute('data-error');
        el.textContent = errores[campo] || '';
        var input = form.elements[campo];
        if (input) input.setAttribute('aria-invalid', errores[campo] ? 'true' : 'false');
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var entrada = {};
      ['empresa', 'nombre', 'email', 'rubro', 'web'].forEach(function (k) { entrada[k] = form.elements[k].value; });
      if (Piloto.esRobot(entrada)) return;
      var v = Piloto.validar(entrada);
      mostrarErrores(v.errores);
      var primero = Object.keys(v.errores)[0];
      if (primero) { form.elements[primero].focus(); return; }

      boton.disabled = true;
      estado.className = 'estado';
      estado.textContent = 'Enviando…';
      Piloto.enviar(v.datos).then(function (r) {
        if (r.mail) {
          estado.textContent = 'Se abrió tu correo con el pedido escrito: solo falta tocar Enviar.';
          location.href = r.mail;
        } else {
          form.reset();
          estado.className = 'estado ok';
          estado.textContent = '¡Listo! Recibí tu pedido. Te escribo en 1 o 2 días hábiles para coordinar el piloto.';
        }
      }).catch(function () {
        // Si el guardado falla, el pedido no se pierde: se ofrece mandarlo por mail.
        estado.className = 'estado nok';
        estado.innerHTML = 'No se pudo enviar. <a href="' + Piloto.mailPedido(v.datos, PILOTO_CONFIG.email) +
          '">Mandalo por mail</a> y te respondo igual.';
      }).then(function () { boton.disabled = false; });
    });
  });
}
