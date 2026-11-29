import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

const TASA_IVA = 0.21;

// Formateador de moneda en pesos argentinos
const formatearMoneda = (monto) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(monto);

function Carrito({ onNavigate, onCompraRealizada }) {
  const { carrito, setCarrito } = useCart();
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [ventana, setVentana] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const cambiarCantidad = (_id, cambio) => {
    setCarrito((carritoAnterior) =>
      carritoAnterior.map((producto) =>
        producto._id === _id && producto.cantidad + cambio > 0
          ? { ...producto, cantidad: producto.cantidad + cambio }
          : producto,
      ),
    );
  };

  const eliminarProducto = (_id) => {
    setCarrito((carritoAnterior) =>
      carritoAnterior.filter((producto) => producto._id !== _id),
    );
  };

  const cerrarVentana = () => setVentana(null);

  // Pregunta antes de vaciar el carrito
  const pedirVaciarCarrito = () => {
    setVentana({
      titulo: "Vaciar carrito",
      mensaje: "¿Estás seguro de que deseas vaciar el carrito?",
      mostrarCancelar: true,
      alAceptar: () => {
        setCarrito([]);
        cerrarVentana();
      },
    });
  };
  // enviar el pedido al back y si el token sale bien vacia el corrito
  const confirmarCompra = async () => {
    cerrarVentana(); // saca el botón Aceptar, evita el doble clic
    setProcesando(true);
    try {
      const base = import.meta.env.VITE_API_URL || "";
      const respuesta = await fetch(`${base}/api/pedidos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: carrito.map((p) => ({
            producto: p._id,
            cantidad: p.cantidad,
          })),
        }),
      });
      const data = await respuesta.json();

      // Token vencido  se limpia la sesión, se conserva el carrito
      if (respuesta.status === 401) {
        setVentana({
          titulo: "Sesión vencida",
          mensaje:
            "Tu sesión expiró. Iniciá sesión de nuevo para finalizar la compra.",
          mostrarCancelar: false,
          alAceptar: () => {
            cerrarVentana();
            logout();
            navigate("/login", { state: { desde: "/carrito" } });
          },
        });
        return;
      }

      if (!respuesta.ok) {
        onCompraRealizada?.(); // el stock cambió: refresca el catálogo
        throw new Error(
          data.mensaje ||
            data.error?.mensaje ||
            "No se pudo finalizar la compra",
        );
      }

      setCarrito([]);
      onCompraRealizada?.(); // catálogo con el stock descontado
      setVentana({
        titulo: "Compra realizada",
        mensaje:
          "¡Gracias por tu compra en Mueblería Hermanos Jota! Tu pedido quedó registrado.",
        mostrarCancelar: false,
        alAceptar: () => {
          cerrarVentana();
          navigate("/mis-pedidos");
        },
      });
    } catch (err) {
      setVentana({
        titulo: "No se pudo completar la compra",
        mensaje: err.message,
        mostrarCancelar: false,
        alAceptar: cerrarVentana,
      });
    } finally {
      setProcesando(false);
    }
  };

  // Solo usuarios logueados pueden comprar
  const pedirFinalizarCompra = () => {
    if (!token) {
      navigate("/login", { state: { desde: "/carrito" } });
      return;
    }
    setVentana({
      titulo: "Finalizar compra",
      mensaje: "¿Estás seguro de que deseas finalizar la compra?",
      mostrarCancelar: true,
      alAceptar: confirmarCompra,
    });
  };

  //  el 21% se suma al subtotal
  const subtotal = carrito.reduce(
    (acumulado, producto) =>
      acumulado + Number(producto.precio) * Number(producto.cantidad),
    0,
  );
  const impuesto = subtotal * TASA_IVA;
  const total = subtotal + impuesto;

  return (
    <section className="pagina-carrito">
      <div className="contenedor-carrito">
        <h1 className="titulo-carrito">Tu carrito</h1>

        {carrito.length === 0 && (
          <div className="mensaje-carrito-vacio">
            <h2>Tu carrito está vacío</h2>
            <Link to="/productos" className="btn-catalogo" onClick={onNavigate}>
              Ver el catálogo
            </Link>
          </div>
        )}

        {carrito.length > 0 && (
          <div className="layout-carrito">
            <div className="lista-elementos-carrito">
              {carrito.map((producto) => (
                <article key={producto._id} className="elemento-carrito">
                  <div className="elemento-carrito__imagen-contenedor">
                    {producto.imagenUrl && (
                      <Link
                        to={`/productos/${producto._id}`}
                        className="elemento-carrito__link elemento-carrito__link--img"
                        aria-label={`Ver detalle de ${producto.nombre}`}
                      >
                        <img
                          src={producto.imagenUrl}
                          alt={producto.alt || producto.nombre}
                          className="elemento-carrito__img"
                        />
                      </Link>
                    )}
                  </div>

                  <div className="elemento-carrito__detalles">
                    <h3 className="elemento-carrito__titulo">
                      <Link
                        to={`/productos/${producto._id}`}
                        className="elemento-carrito__link"
                      >
                        {producto.nombre}
                      </Link>
                    </h3>
                    <p className="elemento-carrito__precio">
                      {formatearMoneda(producto.precio)}
                    </p>
                  </div>

                  <div className="elemento-carrito__acciones">
                    <div className="controles-cantidad">
                      <button
                        type="button"
                        className="btn-cantidad"
                        onClick={() => cambiarCantidad(producto._id, -1)}
                        aria-label={`Restar uno a ${producto.nombre}`}
                        disabled={procesando}
                      >
                        -
                      </button>
                      <span className="valor-cantidad">
                        {producto.cantidad}
                      </span>
                      <button
                        type="button"
                        className="btn-cantidad"
                        onClick={() => cambiarCantidad(producto._id, 1)}
                        disabled={
                          producto.cantidad >= producto.stock || procesando
                        }
                        aria-label={`Sumar uno a ${producto.nombre}`}
                      >
                        +
                      </button>
                    </div>
                    <p className="elemento-carrito__subtotal">
                      {formatearMoneda(producto.precio * producto.cantidad)}
                    </p>
                    <button
                      type="button"
                      className="btn-eliminar"
                      onClick={() => eliminarProducto(producto._id)}
                      aria-label={`Eliminar ${producto.nombre}`}
                      disabled={procesando}
                    >
                      &times;
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <aside className="resumen-pedido">
              <h2>Resumen del pedido</h2>
              <div className="fila-resumen">
                <span>Subtotal</span>
                <span>{formatearMoneda(subtotal)}</span>
              </div>
              <div className="fila-resumen">
                <span>IVA (21%)</span>
                <span>{formatearMoneda(impuesto)}</span>
              </div>
              <div className="fila-resumen total-resumen">
                <span>Total</span>
                <span>{formatearMoneda(total)}</span>
              </div>

              <div className="grupo-botones-carrito">
                <button
                  type="button"
                  className="btn-comprar"
                  onClick={pedirFinalizarCompra}
                  disabled={procesando}
                >
                  Finalizar compra
                </button>
                <button
                  type="button"
                  className="btn-vaciar"
                  onClick={pedirVaciarCarrito}
                  disabled={procesando}
                >
                  Vaciar carrito
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>

      {ventana && (
        <div className="ventana-emergente-overlay">
          <div
            className="ventana-emergente-caja"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ventana-emergente-titulo"
          >
            <h2
              id="ventana-emergente-titulo"
              className="ventana-emergente-titulo"
            >
              {ventana.titulo}
            </h2>
            <p className="ventana-emergente-mensaje">{ventana.mensaje}</p>
            <div className="ventana-emergente-acciones">
              {ventana.mostrarCancelar && (
                <button
                  type="button"
                  className="btn-ventana-emergente btn-ventana-emergente--cancelar"
                  onClick={cerrarVentana}
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                className="btn-ventana-emergente btn-ventana-emergente--aceptar"
                onClick={ventana.alAceptar}
                autoFocus
              >
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default Carrito;
