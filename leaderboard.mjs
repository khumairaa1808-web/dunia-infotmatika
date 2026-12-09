import { getStore } from "@netlify/blobs";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

export default async (request) => {
  const store = getStore({ name: "dunia-informatika-class-scores", consistency: "strong" });

  if (request.method === "GET") {
    try {
      const { blobs } = await store.list();
      const records = await Promise.all(
        blobs.slice(0, 1000).map(async ({ key }) => {
          const record = await store.get(key, { type: "json", consistency: "strong" });
          return record;
        })
      );

      // Keep only each nickname's best score.
      const best = new Map();
      for (const item of records) {
        if (!item || typeof item.name !== "string" || !Number.isInteger(item.score)) continue;
        const id = item.name.toLocaleLowerCase("id-ID");
        const previous = best.get(id);
        if (!previous || item.score > previous.score) best.set(id, item);
      }
      const entries = [...best.values()]
        .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
        .slice(0, 100);
      return new Response(JSON.stringify({ entries }), { status: 200, headers });
    } catch {
      return new Response(JSON.stringify({ error: "Belum dapat membaca papan peringkat." }), { status: 500, headers });
    }
  }

  if (request.method === "POST") {
    try {
      const body = await request.json();
      const name = String(body.name || "").trim().replace(/\s+/g, " ");
      const score = Number(body.score);
      if (!name || name.length > 24 || !Number.isInteger(score) || score < 0 || score > 300 || score % 20 !== 0) {
        return new Response(JSON.stringify({ error: "Nama atau skor tidak valid." }), { status: 400, headers });
      }
      await store.setJSON(crypto.randomUUID(), {
        name,
        score,
        createdAt: new Date().toISOString()
      });
      return new Response(JSON.stringify({ ok: true }), { status: 201, headers });
    } catch {
      return new Response(JSON.stringify({ error: "Skor belum berhasil disimpan." }), { status: 400, headers });
    }
  }

  return new Response(JSON.stringify({ error: "Method tidak didukung." }), {
    status: 405,
    headers: { ...headers, Allow: "GET, POST" }
  });
};
