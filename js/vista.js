/* Vista: renderizado y gestión de formularios, sin acceso directo a SQL. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = n => new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(Number(n || 0));
  const dateText = value => value ? String(value).replace("T"," ").slice(0,16) : "—";

  function notify(message, type = "success") {
    const el = $("#notice"); el.textContent = message; el.className = "notice " + type; el.hidden = false;
    clearTimeout(notify.timer); notify.timer = setTimeout(() => { el.hidden = true; }, 4500);
  }
  function setTitle(title) { $("#pageTitle").textContent = title; }
  function setActive(section) {
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.section === section));
  }
  function renderDashboard(stats, recent) {
    setTitle("Resumen general");
    const cards = [
      ["Clientes",stats.clientes,"♙","Registros de clientes"],
      ["Proveedores",stats.proveedores,"▣","Proveedores registrados"],
      ["Productos",stats.productos,"◇","Productos en catálogo"],
      ["Ventas",stats.ventas,"↗","Operaciones registradas"]
    ];
    $("#view").innerHTML = `
      <div class="welcome"><div><h2>¡Bienvenido a DataPanel!</h2><p>Este es el estado actual de tu actividad comercial.</p></div><span class="badge">● Base de datos activa</span></div>
      <div class="stats-grid">${cards.map(c=>`<article class="stat-card"><div class="stat-top"><span>${c[0]}</span><span class="stat-icon">${c[2]}</span></div><div class="stat-value">${c[1]}</div><div class="stat-foot">${c[3]}</div></article>`).join("")}</div>
      <section class="panel"><div class="panel-heading"><div><h3>Ingresos registrados</h3><div class="panel-sub">Suma de cantidad × precio unitario de todas las ventas</div></div></div><div class="stat-value money">${money(stats.ingresos)}</div></section>
      <section class="panel"><div class="panel-heading"><div><h3>Accesos rápidos</h3><div class="panel-sub">Gestiona los datos de cada sección</div></div></div>
        <div class="quick-grid">
          ${["clientes","proveedores","productos","ventas"].map(t=>`<button class="quick-link" data-go="${t}"><b>${App.Modelo.tables[t].icon} ${App.Modelo.tables[t].label}</b><small>Consultar y gestionar registros</small></button>`).join("")}
        </div>
      </section>
      <section class="panel"><div class="panel-heading"><div><h3>Últimas ventas</h3><div class="panel-sub">Actividad comercial más reciente</div></div><button class="btn btn-secondary btn-small" data-go="ventas">Ver todas</button></div>
      <div class="recent-list">${recent.length ? recent.map(v=>`<div class="recent-row"><div><b>${esc(v.producto_nombre)}</b><br><small>${esc(v.cliente_nombre)} · ${dateText(v.fecha_venta)}</small></div><div><b>${v.cantidad} uds.</b><br><small>${money(v.cantidad*v.precio_unitario)}</small></div></div>`).join("") : '<div class="empty">Todavía no hay ventas registradas.</div>'}</div></section>`;
    $("#view").querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => App.Controlador.navigate(b.dataset.go)));
  }

  function renderTable(table, data, term = "") {
    const cfg = App.Modelo.tables[table];
    setTitle(cfg.label);
    const headers = cfg.columns.map(c=>`<th>${esc(c.label)}</th>`).join("");
    const body = data.map(row => `<tr>${cfg.columns.map(c=>{
      let value = row[c.key];
      if (c.key === "precio" || c.key === "precio_unitario") value = money(value);
      if (c.key === "fecha_venta") value = dateText(value);
      return `<td>${c.key==="id" ? `<span class="muted">#${esc(value)}</span>` : `<span class="${c.key==="nombre"?"cell-main":""}">${esc(value ?? "—")}</span>`}</td>`;
    }).join("")}<td><div class="actions"><button class="action-btn" data-edit="${row.id}" title="Editar">✎ Editar</button><button class="action-btn" data-delete="${row.id}" title="Eliminar">⌫ Eliminar</button></div></td></tr>`).join("");
    $("#view").innerHTML = `
      <div class="toolbar"><div class="toolbar-left"><div class="search"><input id="tableSearch" type="search" placeholder="Buscar ${cfg.label.toLowerCase()}…" value="${esc(term)}" aria-label="Buscar registros"></div><span class="count-label">${data.length} registro(s)</span></div><button class="btn btn-primary" id="addRecord">＋ Nuevo ${cfg.singular}</button></div>
      <section class="table-card"><div class="table-heading"><div><h3>${cfg.label}</h3><p>Consulta, modifica o elimina los registros almacenados.</p></div><span class="count-label">${data.length} resultados</span></div>
      <div class="table-wrap"><table><thead><tr>${headers}<th>Acciones</th></tr></thead><tbody>${body}</tbody></table>
      ${data.length ? "" : `<div class="empty">${term ? "No se encontraron coincidencias." : "No hay registros todavía. Utiliza «Nuevo» para añadir el primero."}</div>`}</div></section>`;
  }

  function openForm(table, record, optionSets) {
    const cfg = App.Modelo.tables[table], editing = !!record;
    const fields = cfg.fields.map(f => {
      const value = record ? record[f.name] : (f.type==="datetime-local" ? new Date().toISOString().slice(0,16) : "");
      let control;
      if (f.type === "select") {
        const opts = optionSets[f.source] || [];
        control = `<select class="input" name="${f.name}" ${f.required?"required":""}><option value="">Selecciona…</option>${opts.map(o=>`<option value="${o.id}" ${String(value)===String(o.id)?"selected":""}>${esc(o.nombre)}</option>`).join("")}</select>`;
      } else {
        control = `<input class="input" name="${f.name}" type="${f.type}" value="${esc(value)}" ${f.required?"required":""} ${f.max?`maxlength="${f.max}"`:""} ${f.min!==undefined?`min="${f.min}"`:""} ${f.step?`step="${f.step}"`:""}>`;
      }
      return `<div class="field"><label for="field_${f.name}">${esc(f.label)}${f.required?" *":""}</label>${control.replace('class="input"','class="input" id="field_'+f.name+'"')} ${f.name==="precio"||f.name==="precio_unitario"?'<small>Introduce un importe igual o superior a cero.</small>':""}</div>`;
    }).join("");
    $("#modalRoot").innerHTML = `<div class="modal-backdrop" id="modalBackdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modal-head"><h2 id="modalTitle">${editing?"Editar":"Nuevo"} ${cfg.singular}</h2><button class="close" type="button" id="closeModal" aria-label="Cerrar">×</button></div><div class="modal-body"><form id="recordForm"><div class="form-grid">${fields}</div><div class="modal-actions"><button type="button" class="btn btn-secondary" id="cancelModal">Cancelar</button><button class="btn btn-primary" type="submit">${editing?"Guardar cambios":"Crear registro"}</button></div></form></div></section></div>`;
    $("#closeModal").onclick = closeForm; $("#cancelModal").onclick = closeForm;
    $("#modalBackdrop").addEventListener("click", e => { if (e.target.id==="modalBackdrop") closeForm(); });
    $("#recordForm").addEventListener("submit", e => {
      e.preventDefault();
      const form = e.currentTarget;
      if (!form.reportValidity()) return;
      const data = {};
      cfg.fields.forEach(f => {
        const raw = form.elements[f.name].value.trim();
        data[f.name] = raw === "" ? null : (f.type==="number" || f.type==="select" ? Number(raw) : raw);
      });
      App.Controlador.save(table, record && record.id, data);
    });
    const first = $("#recordForm input, #recordForm select"); if(first) first.focus();
  }
  function closeForm(){ $("#modalRoot").innerHTML = ""; }
  function confirmDelete(label) { return window.confirm(`¿Seguro que deseas eliminar ${label}? Esta acción no se puede deshacer.`); }

  window.App = window.App || {};
  window.App.Vista = { $, esc, notify, setActive, renderDashboard, renderTable, openForm, closeForm, confirmDelete };
})();
