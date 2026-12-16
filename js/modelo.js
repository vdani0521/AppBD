/* Modelo: metadatos, consultas parametrizadas y reglas de negocio. */
(function () {
  const tables = {
    clientes: {
      label: "Clientes", singular: "cliente", icon: "♙",
      fields: [
        { name: "nombre", label: "Nombre completo", type: "text", required: true, max: 255 },
        { name: "correo_electronico", label: "Correo electrónico", type: "email", required: true, max: 255 },
        { name: "telefono", label: "Teléfono", type: "tel", required: false, max: 20 }
      ],
      columns: [{key:"id",label:"ID"},{key:"nombre",label:"Nombre"},{key:"correo_electronico",label:"Correo electrónico"},{key:"telefono",label:"Teléfono"}],
      search: ["nombre","correo_electronico","telefono"]
    },
    proveedores: {
      label: "Proveedores", singular: "proveedor", icon: "▣",
      fields: [
        { name: "nombre", label: "Nombre", type: "text", required: true, max: 255 },
        { name: "telefono", label: "Teléfono", type: "tel", required: false, max: 20 }
      ],
      columns: [{key:"id",label:"ID"},{key:"nombre",label:"Nombre"},{key:"telefono",label:"Teléfono"}],
      search: ["nombre","telefono"]
    },
    productos: {
      label: "Productos", singular: "producto", icon: "◇",
      fields: [
        { name: "nombre", label: "Nombre del producto", type: "text", required: true, max: 255 },
        { name: "precio", label: "Precio (€)", type: "number", required: true, min: 0, step: "0.01" },
        { name: "unidades_disponibles", label: "Unidades disponibles", type: "number", required: true, min: 0, step: "1" },
        { name: "proveedor_id", label: "Proveedor", type: "select", required: true, source: "proveedores" }
      ],
      columns: [{key:"id",label:"ID"},{key:"nombre",label:"Producto"},{key:"precio",label:"Precio"},{key:"unidades_disponibles",label:"Unidades"},{key:"proveedor_nombre",label:"Proveedor"}],
      search: ["nombre","proveedor_nombre"]
    },
    ventas: {
      label: "Ventas", singular: "venta", icon: "↗",
      fields: [
        { name: "fecha_venta", label: "Fecha y hora de venta", type: "datetime-local", required: true },
        { name: "cliente_id", label: "Cliente", type: "select", required: true, source: "clientes" },
        { name: "producto_id", label: "Producto", type: "select", required: true, source: "productos" },
        { name: "cantidad", label: "Cantidad", type: "number", required: true, min: 1, step: "1" },
        { name: "precio_unitario", label: "Precio unitario (€)", type: "number", required: true, min: 0, step: "0.01" }
      ],
      columns: [{key:"id",label:"ID"},{key:"fecha_venta",label:"Fecha"},{key:"cliente_nombre",label:"Cliente"},{key:"producto_nombre",label:"Producto"},{key:"cantidad",label:"Cantidad"},{key:"precio_unitario",label:"Precio unitario"}],
      search: ["cliente_nombre","producto_nombre","fecha_venta"]
    }
  };

  function rows(sql, params = []) {
    const stmt = App.Database.getDB().prepare(sql);
    try {
      stmt.bind(params);
      const result = [];
      while (stmt.step()) result.push(stmt.getAsObject());
      return result;
    } finally { stmt.free(); }
  }
  function run(sql, params = []) {
    const db = App.Database.getDB();
    db.run(sql, params);
    return App.Database.persist();
  }
  function list(table, term = "") {
    const config = tables[table];
    if (!config) throw new Error("Tabla no reconocida.");
    const joins = table === "productos" ? " LEFT JOIN proveedores p ON p.id=t.proveedor_id " :
      table === "ventas" ? " LEFT JOIN clientes c ON c.id=t.cliente_id LEFT JOIN productos pr ON pr.id=t.producto_id " : "";
    const select = table === "productos" ? "t.*, p.nombre AS proveedor_nombre" :
      table === "ventas" ? "t.*, c.nombre AS cliente_nombre, pr.nombre AS producto_nombre" : "t.*";
    let sql = `SELECT ${select} FROM ${table} t ${joins}`;
    const params = [];
    if (term.trim()) {
      sql += " WHERE " + config.search.map(k => `${k.includes("_nombre") ? (k === "proveedor_nombre" ? "p.nombre" : k === "cliente_nombre" ? "c.nombre" : "pr.nombre") : "t."+k} LIKE ?`).join(" OR ");
      config.search.forEach(() => params.push("%" + term.trim() + "%"));
    }
    sql += " ORDER BY t.id DESC";
    return rows(sql, params);
  }
  function get(table, id) { return rows(`SELECT * FROM ${table} WHERE id = ?`, [Number(id)])[0] || null; }
  function options(table) { return rows(`SELECT id, nombre FROM ${table} ORDER BY nombre COLLATE NOCASE`); }
  function create(table, data) {
    const keys = Object.keys(data);
    return run(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`, keys.map(k => data[k]));
  }
  function update(table, id, data) {
    const keys = Object.keys(data);
    return run(`UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(",")} WHERE id = ?`, [...keys.map(k => data[k]), Number(id)]);
  }
  function remove(table, id) { return run(`DELETE FROM ${table} WHERE id = ?`, [Number(id)]); }
  function stats() {
    const count = t => rows(`SELECT COUNT(*) AS n FROM ${t}`)[0].n;
    const sales = rows("SELECT COALESCE(SUM(cantidad * precio_unitario),0) AS total FROM ventas")[0].total;
    return { clientes:count("clientes"), proveedores:count("proveedores"), productos:count("productos"), ventas:count("ventas"), ingresos:Number(sales || 0) };
  }
  function recentSales() {
    return rows(`SELECT v.id,v.fecha_venta,v.cantidad,v.precio_unitario,c.nombre AS cliente_nombre,p.nombre AS producto_nombre
      FROM ventas v JOIN clientes c ON c.id=v.cliente_id JOIN productos p ON p.id=v.producto_id
      ORDER BY v.id DESC LIMIT 6`);
  }

  window.App = window.App || {};
  window.App.Modelo = { tables, list, get, options, create, update, remove, stats, recentSales };
})();
