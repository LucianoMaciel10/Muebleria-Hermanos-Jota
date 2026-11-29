import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { SkeletonPerfil } from "../components/Skeletons";

const base = import.meta.env.VITE_API_URL || "";

function Perfil() {
  const { token, usuario: usuarioSesion, logout } = useAuth();
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) return;
    const abortController = new AbortController();

    async function cargarPerfil() {
      try {
        const respuesta = await fetch(`${base}/api/usuarios/perfil`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: abortController.signal,
        });

        if (respuesta.status === 401) {
          logout();
          return;
        }

        const datos = await respuesta.json();
        if (!respuesta.ok) {
          throw new Error(
            datos.mensaje ||
              datos.error?.mensaje ||
              `Error ${respuesta.status} al obtener el perfil`,
          );
        }

        setUsuario(datos);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        if (!abortController.signal.aborted) setCargando(false);
      }
    }

    cargarPerfil();
    return () => abortController.abort();
  }, [token, logout]);

  if (cargando) {
    return <SkeletonPerfil mostrarPedidos={usuarioSesion?.rol === "cliente"} />;
  }

  if (error) {
    return (
      <section className="pagina-perfil">
        <p role="alert">{error}</p>
      </section>
    );
  }

  if (!usuario) return null;

  return (
    <section className="pagina-perfil">
      <header className="perfil__encabezado">
        <h1>Hola, {usuario.nombre}</h1>
        <p>Bienvenido a Mueblería Hermanos Jota</p>
      </header>

      <article className="perfil__tarjeta">
        <h2>Tus datos</h2>
        <dl className="perfil__datos">
          <div className="perfil__dato">
            <dt>Email</dt>
            <dd className="perfil__valor">{usuario.email}</dd>
          </div>
          <div className="perfil__dato">
            <dt>Rol</dt>
            <dd className="perfil__valor">{usuario.rol}</dd>
          </div>
        </dl>
        {usuario.rol === "cliente" && (
          <Link to="/mis-pedidos" className="perfil__enlace-pedidos">
            Ver mis pedidos
          </Link>
        )}
      </article>
    </section>
  );
}

export default Perfil;
