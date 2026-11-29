(function () {
  if (typeof window === 'undefined' || window.__bbExtensionGuardInstalled) return;
  window.__bbExtensionGuardInstalled = true;

  var EXTENSION_PREFIXES = [
    'chrome-extension://',
    'moz-extension://',
    'safari-extension://',
    'safari-web-extension://',
    'edge-extension://',
  ];
  var APP_ORIGIN_MARKERS = ['http://', 'https://', '/_next/', 'webpack-internal://'];
  var READONLY_FETCH_MSG = 'cannot set property fetch of #<window> which has only a getter';

  function hasExtensionPrefix(value) {
    if (!value) return false;
    var lower = String(value).toLowerCase();
    for (var i = 0; i < EXTENSION_PREFIXES.length; i++) {
      if (lower.indexOf(EXTENSION_PREFIXES[i]) !== -1) return true;
    }
    return false;
  }

  function hasAppFrame(stack) {
    if (!stack) return false;
    var lines = String(stack).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf('at ') !== 0 && line.indexOf('@') === -1) continue;
      if (hasExtensionPrefix(line)) continue;
      for (var j = 0; j < APP_ORIGIN_MARKERS.length; j++) {
        if (line.indexOf(APP_ORIGIN_MARKERS[j]) !== -1) return true;
      }
    }
    return false;
  }

  function isExtensionOnlyError(filename, message, stack) {
    var f = filename ? String(filename).trim() : '';
    var m = message ? String(message).trim() : '';
    var s = stack ? String(stack).trim() : '';

    if (f && hasExtensionPrefix(f)) {
      return !s || !hasAppFrame(s);
    }
    if (s && hasExtensionPrefix(s) && !hasAppFrame(s)) {
      return true;
    }
    if (m.toLowerCase().indexOf(READONLY_FETCH_MSG) !== -1 && !hasAppFrame(s)) {
      return true;
    }
    return false;
  }

  // If window.fetch (own or inherited on Window.prototype) is defined as a getter-only
  // property, attach a safe no-op setter on window while keeping the original getter intact
  // so injected third-party extensions attempting `window.fetch = ...` do not throw.
  try {
    var proto = Object.getPrototypeOf(window);
    var ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
    var protoDesc = !ownDesc && proto ? Object.getOwnPropertyDescriptor(proto, 'fetch') : null;
    var desc = ownDesc || protoDesc;
    if (desc && typeof desc.get === 'function' && !desc.set && (!ownDesc || ownDesc.configurable)) {
      Object.defineProperty(window, 'fetch', {
        configurable: true,
        enumerable: Boolean(desc.enumerable),
        get: desc.get,
        set: function () {
          // Intentionally ignore third-party attempts to overwrite getter-only window.fetch
        },
      });
    }
  } catch (_err) {
    // Non-configurable window.fetch; rely on capture-phase error filtering below.
  }

  window.addEventListener(
    'error',
    function (event) {
      var stack =
        event && event.error && typeof event.error === 'object' && 'stack' in event.error
          ? String(event.error.stack || '')
          : '';
      if (isExtensionOnlyError(event && event.filename, event && event.message, stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    function (event) {
      var reason = event && event.reason;
      var stack =
        reason && typeof reason === 'object' && 'stack' in reason ? String(reason.stack || '') : '';
      var message =
        reason && typeof reason === 'object' && 'message' in reason
          ? String(reason.message || '')
          : typeof reason === 'string'
            ? reason
            : '';
      if (isExtensionOnlyError('', message, stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
})();
