/*
 * Netlify Identity widget loader.
 * Tries Netlify's official hosted widget first, then pinned public package mirrors.
 * The authentication API and authorization remain with this Netlify site.
 */
(function (global) {
  "use strict";

  var SOURCES = [
    "https://identity.netlify.com/v1/netlify-identity-widget.js",
    "https://cdn.jsdelivr.net/npm/netlify-identity-widget@2.0.3/build/netlify-identity-widget.js",
    "https://unpkg.com/netlify-identity-widget@2.0.3/build/netlify-identity-widget.js"
  ];

  var loadPromise = null;

  function loadFrom(url) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var finished = false;
      var timeoutId = setTimeout(function () {
        finish(new Error("timeout"));
      }, 12000);

      function finish(error) {
        if (finished) return;
        finished = true;
        clearTimeout(timeoutId);
        if (error) {
          script.remove();
          reject(error);
        } else if (global.netlifyIdentity) {
          resolve(global.netlifyIdentity);
        } else {
          script.remove();
          reject(new Error("widget-global-missing"));
        }
      }

      script.async = true;
      script.src = url;
      script.crossOrigin = "anonymous";
      script.onload = function () { finish(null); };
      script.onerror = function () { finish(new Error("network-error")); };
      document.head.appendChild(script);
    });
  }

  global.loadNetlifyIdentityWidget = function (options) {
    options = options || {};
    if (global.netlifyIdentity) return Promise.resolve(global.netlifyIdentity);
    if (loadPromise && !options.retry) return loadPromise;

    loadPromise = (async function () {
      var failures = [];
      for (var i = 0; i < SOURCES.length; i += 1) {
        try {
          return await loadFrom(SOURCES[i]);
        } catch (error) {
          failures.push({ source: SOURCES[i], error: String(error && error.message || error) });
        }
      }
      var finalError = new Error("تعذر تحميل مكتبة Netlify Identity من مصادرها المتاحة.");
      finalError.failures = failures;
      throw finalError;
    })();

    loadPromise.catch(function () { loadPromise = null; });
    return loadPromise;
  };
})(window);
