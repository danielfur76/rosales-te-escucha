import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad · Rosales Te Escucha",
  description: "Cómo se tratan los datos de los reclamos vecinales en Rosales Te Escucha",
};

const SECCIONES: { titulo: string; items: string[] }[] = [
  {
    titulo: "Responsable del tratamiento",
    items: [
      "«Rosales Te Escucha» es una propuesta de participación ciudadana en etapa de evaluación. Mientras dure esta etapa, el responsable de los datos cargados es el operador de la plataforma.",
      "Una vez adoptada formalmente, la Municipalidad de Coronel Rosales será la responsable de la base de datos de reclamos, con domicilio en Coronel Rosales, Provincia de Buenos Aires.",
    ],
  },
  {
    titulo: "Qué datos se recolectan",
    items: [
      "Ubicación del reclamo: coordenadas del punto marcado en el mapa, dirección y barrio detectados.",
      "Contenido del reclamo: categoría, descripción del problema y fotos que el vecino adjunte.",
      "Correo electrónico (opcional): solo si el vecino decide dejarlo para recibir avisos de cambio de estado.",
      "Identificador técnico del dispositivo: un código aleatorio guardado en el navegador, utilizado únicamente para el control anti-spam (límite de reclamos por hora) y para contar adhesiones. No identifica a la persona.",
      "Valoración de la atención: puntaje de 1 a 5 estrellas y comentario opcional al resolverse un reclamo.",
    ],
  },
  {
    titulo: "Qué datos NO se piden",
    items: [
      "No se solicita nombre, documento, teléfono ni ningún dato identificatorio. Los reclamos son anónimos salvo el correo electrónico opcional.",
      "No hay registro de usuarios vecinos ni contraseñas.",
    ],
  },
  {
    titulo: "Qué información es pública",
    items: [
      "El contenido del reclamo — ubicación, categoría, descripción y fotos — es visible públicamente en el mapa, ya que la plataforma funciona como instrumento de transparencia urbana.",
      "El correo electrónico nunca se publica: solo lo ve el equipo municipal en el panel administrativo y se usa exclusivamente para los avisos de estado.",
      "Las estadísticas públicas (página de transparencia, cartelera) solo muestran datos agregados, sin información individual.",
    ],
  },
  {
    titulo: "Finalidad del tratamiento",
    items: [
      "Gestionar la recepción, seguimiento y resolución de los reclamos vecinales.",
      "Enviar avisos por correo electrónico sobre cambios de estado (solo si el vecino dejó su email).",
      "Elaborar estadísticas agregadas de gestión y transparencia pública.",
      "Los datos no se utilizan para fines comerciales ni se ceden a terceros.",
    ],
  },
  {
    titulo: "Derechos de las personas (Ley 25.326)",
    items: [
      "Toda persona tiene derecho a acceder, rectificar y suprimir sus datos personales (artículos 14 a 16 de la Ley 25.326 de Protección de Datos Personales).",
      "Para ejercer estos derechos, presentarse en las oficinas del Municipio de Coronel Rosales con el código del reclamo (REC-AAAA-NNNN), que permite identificar el registro.",
      "La Agencia de Acceso a la Información Pública (AAIP) es el órgano de control de la Ley 25.326, ante quien pueden presentarse reclamos por el tratamiento de datos personales (www.argentina.gob.ar/aaip/datospersonales).",
    ],
  },
  {
    titulo: "Conservación y seguridad",
    items: [
      "Los reclamos se conservan como registro histórico de la gestión municipal.",
      "La información se almacena en servidores con cifrado en tránsito (HTTPS) y acceso restringido al personal municipal autorizado mediante contraseñas individuales.",
      "Los correos electrónicos pueden eliminarse de la base a pedido del titular, sin afectar el reclamo publicado.",
    ],
  },
];

export default function PrivacidadPage() {
  return (
    <main className="min-h-[100dvh] bg-slate-50">
      <header className="bg-rosales px-4 py-5 text-white">
        <div className="mx-auto max-w-3xl">
          <Link href="/" className="text-sm text-white/80 hover:text-white">← Volver al mapa</Link>
          <h1 className="mt-2 text-2xl font-bold">Política de privacidad</h1>
          <p className="mt-1 text-sm text-white/80">Rosales Te Escucha · Municipio de Coronel Rosales</p>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <p className="rounded-xl border bg-white p-4 text-sm text-slate-600">
          Esta política describe qué datos se recolectan al hacer un reclamo, para qué se usan y
          cómo ejercer los derechos que otorga la Ley 25.326 de Protección de Datos Personales.
        </p>

        {SECCIONES.map((s) => (
          <section key={s.titulo} className="rounded-2xl border bg-white p-5">
            <h2 className="mb-3 text-base font-bold text-rosales">{s.titulo}</h2>
            <ul className="space-y-2">
              {s.items.map((item, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-600">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rosales" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="pb-4 text-center text-xs text-slate-400">
          Última actualización: diciembre de 2025 · Consultas en las oficinas del Municipio de Coronel Rosales
        </p>
      </div>
    </main>
  );
}
