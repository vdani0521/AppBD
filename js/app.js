/* Punto de entrada de la aplicación. */
(function () {
  document.addEventListener("DOMContentLoaded", async () => {
    try {
      await App.Database.init();
      App.Controlador.init();
    } catch (error) {
      const view = document.getElementById("view");
      view.innerHTML = `<section class="panel"><h3>No se pudo iniciar la aplicación</h3><p class="panel-sub">${String(error.message || error).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}</p><p class="panel-sub">Comprueba tu conexión a Internet para cargar sql.js desde la CDN y vuelve a abrir index.html en Chrome o Edge.</p></section>`;
    }
  });
})();
