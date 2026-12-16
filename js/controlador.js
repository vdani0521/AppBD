/* Controlador: coordina eventos, modelo y vista. */
(function () {
  let current = "inicio", searchTerm = "";
  function navigate(section) {
    if (!["inicio", ...Object.keys(App.Modelo.tables)].includes(section)) return;
    current = section; searchTerm = "";
    App.Vista.setActive(section);
    if (section === "inicio") renderHome(); else renderSection();
    document.getElementById("sidebar").classList.remove("open");
  }
  function renderHome() { App.Vista.renderDashboard(App.Modelo.stats(), App.Modelo.recentSales()); }
  function renderSection() {
    const data = App.Modelo.list(current, searchTerm);
    App.Vista.renderTable(current, data, searchTerm);
    const search = App.Vista.$("#tableSearch");
    bindSearch();
    App.Vista.$("#addRecord").addEventListener("click", () => openRecordForm());
    bindTableActions();
  }
  function bindSearch() {
    const search = App.Vista.$("#tableSearch");
    search.addEventListener("input", () => {
      const pos = search.selectionStart; searchTerm = search.value;
      App.Vista.renderTable(current, App.Modelo.list(current, searchTerm), searchTerm);
      const next = App.Vista.$("#tableSearch");
      next.focus(); next.setSelectionRange(pos,pos);
      bindSearch();
      bindTableActions();
    });
  }
  function bindTableActions() {
    document.querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => openRecordForm(Number(btn.dataset.edit))));
    document.querySelectorAll("[data-delete]").forEach(btn => btn.addEventListener("click", () => deleteRecord(Number(btn.dataset.delete))));
  }
  function openRecordForm(id) {
    const record = id ? App.Modelo.get(current, id) : null;
    const config = App.Modelo.tables[current], sources = [...new Set(config.fields.filter(f=>f.source).map(f=>f.source))];
    const options = {}; sources.forEach(t => options[t] = App.Modelo.options(t));
    const empty = sources.find(t => options[t].length === 0);
    if (empty) { App.Vista.notify(`Antes de crear este registro, añade al menos un elemento en «${App.Modelo.tables[empty].label}».`, "error"); return; }
    App.Vista.openForm(current, record, options);
  }
  async function save(table, id, data) {
    try {
      // Validación adicional previa a SQLite.
      Object.entries(data).forEach(([key,value]) => {
        const field = App.Modelo.tables[table].fields.find(f=>f.name===key);
        if (field && field.required && (value === null || value === "")) throw new Error(`El campo «${field.label}» es obligatorio.`);
        if (field && field.type==="number" && value !== null && (!Number.isFinite(value) || value < (field.min ?? -Infinity))) throw new Error(`Revisa el valor del campo «${field.label}».`);
        if (field && ["unidades_disponibles","cantidad"].includes(field.name) && value !== null && !Number.isInteger(value)) throw new Error(`El campo «${field.label}» debe ser un número entero.`);
        if (field && field.type==="email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error("Introduce un correo electrónico válido.");
      });
      if (table==="ventas" && !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(data.fecha_venta)) throw new Error("Indica una fecha y hora de venta válidas.");
      if (id) await App.Modelo.update(table,id,data); else await App.Modelo.create(table,data);
      App.Vista.closeForm(); App.Vista.notify(id ? "Registro actualizado correctamente." : "Registro creado correctamente.");
      if (current==="inicio") renderHome(); else renderSection();
    } catch (error) { App.Vista.notify(explainError(error), "error"); }
  }
  async function deleteRecord(id) {
    if (!App.Vista.confirmDelete(`el registro #${id}`)) return;
    try {
      await App.Modelo.remove(current,id);
      App.Vista.notify("Registro eliminado correctamente.");
      renderSection();
    } catch (error) { App.Vista.notify(explainError(error), "error"); }
  }
  function explainError(error) {
    const message = String(error && error.message || error);
    if (/UNIQUE constraint failed/i.test(message)) return "Ese correo electrónico ya está registrado. Utiliza uno diferente.";
    if (/FOREIGN KEY constraint failed/i.test(message)) return "No se puede eliminar este registro porque está relacionado con otros datos. Elimina o reasigna primero los registros dependientes.";
    if (/CHECK constraint failed/i.test(message)) return "El valor introducido incumple una restricción de la base de datos.";
    if (/NOT NULL constraint failed/i.test(message)) return "Completa todos los campos obligatorios.";
    return message;
  }
  function init() {
    document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click",()=>navigate(btn.dataset.section)));
    document.getElementById("mobileMenu").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
    navigate("inicio");
  }
  window.App = window.App || {};
  window.App.Controlador = { init, navigate, save };
})();
