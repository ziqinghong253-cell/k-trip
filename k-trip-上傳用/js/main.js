/* K-Trip 啟動 */
(function () {
  "use strict";
  KT.renderNav();
  window.addEventListener("hashchange", KT.render);
  if (!location.hash) history.replaceState(null, "", "#/");
  KT.render();
})();
