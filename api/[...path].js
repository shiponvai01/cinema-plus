
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const pathname = new URL(req.url, "https://example.com").pathname;
  const path = pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");

  try {
    if (req.method === "GET" && path === "home") {
      const [popularResult, latestResult, noticeResult] = await Promise.all([
        supabase.from("movies").select("*").eq("is_published", true)
          .eq("is_popular", true).order("views", { ascending: false }).limit(12),
        supabase.from("movies").select("*").eq("is_published", true)
          .order("created_at", { ascending: false }).limit(20),
        supabase.from("settings").select("value")
          .eq("key", "notice").maybeSingle()
      ]);

      if (popularResult.error || latestResult.error || noticeResult.error) {
        console.error(popularResult.error || latestResult.error || noticeResult.error);
        return res.status(500).json({ error: "Database query failed" });
      }

      return res.status(200).json({
        popular: popularResult.data || [],
        latest: latestResult.data || [],
        settings: { notice: noticeResult.data?.value || "" }
      });
    }

    if (req.method === "GET" && path === "movies") {
      const search = String(req.query.search || "").trim();
      let query = supabase.from("movies").select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false }).limit(30);

      if (search) query = query.ilike("title", `%${search}%`);

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: "Could not load movies" });
      return res.status(200).json({ movies: data || [] });
    }

    if (req.method === "GET" && path === "categories") {
      const { data, error } = await supabase.from("movies")
        .select("category").eq("is_published", true);

      if (error) return res.status(500).json({ error: "Could not load categories" });

      const categories = [...new Set((data || [])
        .map(item => item.category).filter(Boolean))];

      return res.status(200).json({ categories });
    }

    return res.status(404).json({ error: "API route not found", path });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
