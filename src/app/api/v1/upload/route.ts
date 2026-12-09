import { NextRequest, NextResponse } from "next/server";
import { guardarImagen } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const image = body?.image;
    if (typeof image !== "string" || !image.startsWith("data:image/")) {
      return NextResponse.json({ error: "Se requiere una imagen en formato base64" }, { status: 400 });
    }
    if (!image.startsWith("data:image/webp;base64,") && !image.startsWith("data:image/jpeg;base64,") && !image.startsWith("data:image/png;base64,")) {
      return NextResponse.json({ error: "Formato de imagen inválido" }, { status: 400 });
    }
    if (image.length > 300000) {
      return NextResponse.json({ error: "La imagen supera el tamaño permitido" }, { status: 400 });
    }

    const result = await guardarImagen(image);
    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/v1/upload", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "No se pudo guardar la imagen" },
      { status: 500 }
    );
  }
}
