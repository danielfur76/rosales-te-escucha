function dataUrlToBytes(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,(.+)$/);
  if (!match) {
    throw new Error("Formato de imagen inválido");
  }
  return {
    mime: match[1],
    bytes: Buffer.from(match[2], "base64"),
  };
}

export async function guardarImagen(dataUrl: string): Promise<{ url: string; storage: "supabase" | "inline" }> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "reclamos";

  if (!supabaseUrl || !serviceRoleKey) {
    return { url: dataUrl, storage: "inline" };
  }

  const { mime, bytes } = dataUrlToBytes(dataUrl);
  if (bytes.length > 150 * 1024) {
    throw new Error("La imagen supera 150 KB después de comprimir");
  }

  const ext = mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : "webp";
  const path = `reclamos/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const base = supabaseUrl.replace(/\/$/, "");
  const endpoint = `${base}/storage/v1/object/${bucket}/${path}`;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": mime,
        "Cache-Control": "max-age=31536000",
      },
      body: new Uint8Array(bytes),
    });

    if (!response.ok) {
      const text = await response.text();
      console.warn(`Supabase Storage respondió ${response.status}: ${text.slice(0, 200)} — guardando inline`);
      return { url: dataUrl, storage: "inline" };
    }

    return {
      url: `${base}/storage/v1/object/public/${bucket}/${path}`,
      storage: "supabase",
    };
  } catch (error) {
    console.warn("No se pudo subir a Supabase Storage, guardando inline:", error);
    return { url: dataUrl, storage: "inline" };
  }
}
