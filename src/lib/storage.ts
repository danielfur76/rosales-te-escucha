function dataUrlToBytes(dataUrl: string) {
  const [header, base64] = dataUrl.split(",");
  if (!header.startsWith("data:image/webp;base64,") || !base64) {
    throw new Error("Formato de imagen inválido");
  }
  return {
    mime: "image/webp",
    bytes: Buffer.from(base64, "base64"),
  };
}

export async function guardarImagen(dataUrl: string): Promise<{ url: string; storage: "supabase" | "inline" }> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "reclamos";

  if (!supabaseUrl || !serviceRoleKey) {
    return { url: dataUrl, storage: "inline" };
  }

  const { bytes } = dataUrlToBytes(dataUrl);
  if (bytes.length > 150 * 1024) {
    throw new Error("La imagen supera 150 KB después de comprimir");
  }

  const path = `reclamos/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.webp`;
  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${bucket}/${path}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "image/webp",
      "Cache-Control": "max-age=31536000",
    },
    body: new Uint8Array(bytes),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase Storage respondió ${response.status}: ${text.slice(0, 200)}`);
  }

  return {
    url: `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${path}`,
    storage: "supabase",
  };
}
