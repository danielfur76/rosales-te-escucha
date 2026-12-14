"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Operador {
  id: number;
  nombre: string;
  area: string;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [usuarios, setUsuarios] = useState<Operador[]>([]);
  const [usuarioId, setUsuarioId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    fetch("/api/v1/login", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const lista = (d?.usuarios || []) as Operador[];
        setUsuarios(lista);
        // Si hay un solo operador, preseleccionarlo; si no hay, queda la clave maestra
        if (lista.length === 1) setUsuarioId(String(lista[0].id));
      })
      .catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, usuario_id: usuarioId ? Number(usuarioId) : null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Contraseña incorrecta");
        return;
      }
      router.push("/admin");
    } catch {
      setError("No se pudo conectar, probá de nuevo");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-rosales p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold text-rosales">Rosales Te Escucha</h1>
          <p className="mt-1 text-sm text-slate-500">Administración municipal</p>
        </div>

        <form onSubmit={submit}>
          {usuarios.length > 0 && (
            <label className="mb-4 block text-sm font-medium text-slate-700">
              Operador
              <select
                className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-slate-900"
                value={usuarioId}
                onChange={(e) => setUsuarioId(e.target.value)}
              >
                <option value="">Administrador (clave general)</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}{u.area ? ` — ${u.area}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="mb-4 block text-sm font-medium text-slate-700">
            Contraseña
            <input
              type="password"
              className="mt-1 w-full rounded-lg border px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
          </label>

          {error && (
            <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={cargando || !password}
            className="w-full rounded-lg bg-rosales px-4 py-2.5 text-sm font-bold text-white hover:bg-rosales-dark disabled:opacity-50"
          >
            {cargando ? "Ingresando…" : "Ingresar"}
          </button>
        </form>

        {usuarios.length === 0 && (
          <p className="mt-3 text-center text-xs text-slate-400">
            Ingresá la clave general del panel. Cuando se creen operadores con contraseña, podrán ingresar con su usuario.
          </p>
        )}

        <Link href="/" className="mt-4 block text-center text-xs text-slate-500 hover:text-slate-700">
          ← Volver al mapa de reclamos
        </Link>
      </div>
    </div>
  );
}
