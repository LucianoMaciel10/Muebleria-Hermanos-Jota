import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";

function validarCampos(email, password) {
  const errores = {};
  const correo = email.trim();

  if (!correo) {
    errores.email = "El email es obligatorio.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    errores.email = "Ingresá un email válido.";
  }

  if (!password) {
    errores.password = "La contraseña es obligatoria.";
  }

  return errores;
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (enviando) return;
    const nuevosErrores = validarCampos(email, password);
    setErrores(nuevosErrores);

    if (Object.keys(nuevosErrores).length > 0) {
      toast.error("Revisá los campos indicados.", {
        position: "top-center",
        duration: 3000,
      });
      return;
    }

    setEnviando(true);
    try {
      await login(email.trim(), password);
      toast.success("Inicio de sesión exitoso.", {
        position: "top-center",
        duration: 3000,
      });
      navigate(location.state?.desde || "/", { replace: true });
    } catch (err) {
      setEnviando(false);
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : "No pudimos iniciar sesión.",
        {
          position: "top-center",
          duration: 4000,
        },
      );
    }
  }

  return (
    <section className="pagina-auth">
      <h1 className="form-title">Ingresar</h1>
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          name="email"
          placeholder="ejemplo@gmail.com"
          autoComplete="email"
          required
          aria-invalid={Boolean(errores.email)}
          aria-describedby="email-error"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrores((actuales) => ({ ...actuales, email: "" }));
          }}
        />
        <p id="email-error" className="input-error-msg" role="alert">
          {errores.email || ""}
        </p>
        <label htmlFor="password">Contraseña</label>
        <input
          type="password"
          id="password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errores.password)}
          aria-describedby="password-error"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrores((actuales) => ({ ...actuales, password: "" }));
          }}
        />
        <p id="password-error" className="input-error-msg" role="alert">
          {errores.password || ""}
        </p>
        <button type="submit" className="enviar-form" disabled={enviando}>
          {enviando ? "Ingresando..." : "Ingresar"}
        </button>
        <p>
          ¿No tiene una cuenta?{" "}
          <Link to="/registro" state={location.state}>
            Regístrese aquí
          </Link>
        </p>
      </form>
    </section>
  );
}
