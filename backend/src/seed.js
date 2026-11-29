const mongoose = require("mongoose");
const conectarDB = require("./config/db");
const Producto = require("./models/Producto");
const Categoria = require("./models/Categoria");
const productos = require("./data/productos");
const Usuario = require("./models/Usuario");

const USUARIOS_DEMO = [
  {
    nombre: "Admin Jota",
    email: process.env.SEED_ADMIN_EMAIL || "admin@hermanosjota.com",
    password: process.env.SEED_ADMIN_PASSWORD,
    rol: "admin",
  },
  {
    nombre: "Cliente Jota",
    email: process.env.SEED_CLIENTE_EMAIL || "cliente@hermanosjota.com",
    password: process.env.SEED_CLIENTE_PASSWORD,
    rol: "cliente",
  },
];

// No borra usuarios: solo crea los de prueba si todavía no existen
async function crearUsuariosDemo() {
  for (const datos of USUARIOS_DEMO) {
    if (!datos.password) {
      console.log(
        `Usuario ${datos.rol} omitido: falta SEED_${datos.rol.toUpperCase()}_PASSWORD en el .env`,
      );
      continue;
    }
    const existe = await Usuario.findOne({ email: datos.email.toLowerCase() });
    if (existe) {
      console.log(
        `Usuario ${datos.rol} ya existe (${datos.email}), no se modifica`,
      );
      continue;
    }
    // create() dispara el pre("save") que hashea la contraseña
    await Usuario.create(datos);
    console.log(`Usuario ${datos.rol} creado: ${datos.email}`);
  }
}

async function seed() {
  await conectarDB();

  await Producto.deleteMany({});
  await Categoria.deleteMany({});
  console.log("Colecciones limpiadas");

  const nombres = [...new Set(productos.map((p) => p.categoria))];
  const categorias = await Categoria.insertMany(
    nombres.map((nombre) => ({ nombre })),
  );
  const idsPorNombre = Object.fromEntries(
    categorias.map((c) => [c.nombre, c._id]),
  );

  const productosConRef = productos.map((p) => ({
    ...p,
    categoria: idsPorNombre[p.categoria],
  }));

  await Producto.insertMany(productosConRef);
  console.log(
    `${categorias.length} categorías y ${productosConRef.length} productos insertados`,
  );

  await crearUsuariosDemo();

  await mongoose.disconnect();
  console.log("Conexión cerrada");
}

seed();
