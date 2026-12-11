(() => {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js?v=20261212-capture2000-v1", {
      scope: "/", updateViaCache: "none"
    }).catch(() => {});
  });
})();
