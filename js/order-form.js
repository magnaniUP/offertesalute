(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'guid', 'first_guid'];

  var forms = document.querySelectorAll('.js-order-form');
  forms.forEach(function (form) {
    var urlInput = form.querySelector('input[name="url"]');
    if (urlInput) {
      urlInput.value = window.location.href;
    }

    utmKeys.forEach(function (key) {
      var val = params.get(key);
      if (val) {
        var input = form.querySelector('input[name="' + key + '"]');
        if (input) {
          input.value = val;
        }
      }
    });
  });

  var errorCode = params.get('error');
  if (errorCode) {
    var messages = {
      phone: 'Inserisci un numero di telefono valido per completare la richiesta.',
      offer: 'Si è verificato un errore con l\'offerta. Riprova.',
      country: 'Paese non valido. Riprova.'
    };
    var msg = messages[errorCode] || 'Controlla i dati inseriti e riprova.';
    document.querySelectorAll('.js-order-error').forEach(function (el) {
      el.textContent = msg;
      el.classList.add('is-visible');
    });
  }
})();
