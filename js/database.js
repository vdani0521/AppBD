/* Capa de persistencia SQLite + IndexedDB. */
(function () {
  const DB_NAME = "datapanel_sqlite";
  const STORE = "archivos";
  const KEY = "base_comercial";
  const CDN_BASE = "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/";
  let sqlite = null;
  let database = null;
  let idb = null;

  function openIndexedDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("Este navegador no permite IndexedDB."));
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => { idb = request.result; resolve(idb); };
      request.onerror = () => reject(request.error || new Error("No se pudo abrir el almacenamiento local."));
    });
  }

  function readSavedBytes() {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  function persist() {
    return new Promise((resolve, reject) => {
      const bytes = database.export();
      const tx = idb.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(bytes, KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("No se pudieron guardar los cambios."));
      tx.onabort = () => reject(tx.error || new Error("Se canceló el guardado."));
    });
  }

  const schema = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      correo_electronico TEXT NOT NULL UNIQUE,
      telefono TEXT
    );
    CREATE TABLE IF NOT EXISTS proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT
    );
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      precio NUMERIC NOT NULL CHECK (precio >= 0),
      unidades_disponibles INTEGER NOT NULL CHECK (unidades_disponibles >= 0),
      proveedor_id INTEGER NOT NULL,
      FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha_venta TEXT NOT NULL,
      cliente_id INTEGER NOT NULL,
      producto_id INTEGER NOT NULL,
      cantidad INTEGER NOT NULL CHECK (cantidad > 0),
      precio_unitario NUMERIC NOT NULL CHECK (precio_unitario >= 0),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT,
      FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
    );
  `;

  async function init() {
    if (!window.initSqlJs) throw new Error("No se pudo cargar sql.js. Comprueba tu conexión a Internet y vuelve a abrir index.html.");
    const SQL = await window.initSqlJs({ locateFile: file => CDN_BASE + file });
    await openIndexedDB();
    const saved = await readSavedBytes();
    database = saved ? new SQL.Database(new Uint8Array(saved)) : new SQL.Database();
    sqlite = SQL;
    database.run("PRAGMA foreign_keys = ON;");
    database.run(schema);
    await persist();
    return database;
  }

  function getDB() {
    if (!database) throw new Error("La base de datos todavía no está inicializada.");
    database.run("PRAGMA foreign_keys = ON;");
    return database;
  }

  window.App = window.App || {};
  window.App.Database = { init, getDB, persist };
})();
