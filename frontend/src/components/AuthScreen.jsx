import { useState } from "react";
import api from "../api";
import Brand from "./Brand";

export default function AuthScreen({ onAuthenticated, serviceError }) {
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (mode === "register" && values.password !== values.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        await api.post("/auth/register", values);
      }
      const { data } = await api.post("/auth/login", {
        email: values.email,
        password: values.password,
      });
      onAuthenticated(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? "Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function toggleMode() {
    setMode((current) => current === "login" ? "register" : "login");
    setError("");
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Brand />
        <p className="eyebrow">YOUR CITY, THROUGH LOCAL EYES</p>
        <h1>{mode === "login" ? "Find your place." : "Make this city yours."}</h1>
        <p className="muted auth-intro">
          Explore Bengaluru neighborhoods and help your community see them more clearly.
        </p>
        <form className="auth-form" onSubmit={submit}>
          {serviceError && <p className="form-error" role="alert">{serviceError}</p>}
          {mode === "register" && (
            <label>
              Full name
              <input
                autoComplete="name"
                maxLength="100"
                required
                value={values.name}
                onChange={(event) => setValues({ ...values, name: event.target.value })}
              />
            </label>
          )}
          <label>
            Email
            <input
              autoComplete="email"
              type="email"
              required
              value={values.email}
              onChange={(event) => setValues({ ...values, email: event.target.value })}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              type="password"
              minLength="8"
              required
              value={values.password}
              onChange={(event) => setValues({ ...values, password: event.target.value })}
            />
          </label>
          {mode === "register" && (
            <label>
              Confirm password
              <input
                autoComplete="new-password"
                type="password"
                minLength="8"
                required
                value={values.confirmPassword}
                onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })}
              />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button--primary button--wide" disabled={busy}>
            {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
        <p className="auth-switch">
          {mode === "login" ? "New to CityScope?" : "Already have an account?"}{" "}
          <button className="text-button" onClick={toggleMode} type="button">
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
        <p className="auth-note">Neighborhood ratings are community opinions, not verified safety data.</p>
      </section>
      <aside className="auth-art">
        <div className="art-grid" />
        <div className="art-copy">
          <span className="art-tag">BENGALURU · 12.9716° N</span>
          <p>Every neighborhood has a story. Discover yours.</p>
          <span className="art-caption">A little more local. A lot more connected.</span>
        </div>
        <span className="art-orbit art-orbit--one" />
        <span className="art-orbit art-orbit--two" />
      </aside>
    </main>
  );
}
