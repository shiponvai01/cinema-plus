
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function getTelegramUser(req) {
  // Authentication is verified by the separate /api/auth endpoint.
  // Other endpoints will be connected to verified sessions in the next
  // complete frontend/backend update. Do not trust a user ID from the browser.
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const path = (req.query.path || []).join("/");
  const method = req.method;

  try {
    if (method === "GET" && path === "home") {
      const [
        { data: popular, error: popularError },
        { data: latest, error: latestError },
        { data: settings, error: settingsError }
      ] = await Promise.all([
        supabase
          .from("movies")
          .select("*")
          .eq("is_published", true)
          .eq("is_popular", true)
          .order("views", { ascending: false })
          .limit(12),

        supabase
          .from("movies")
          .select("*")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(20),

        supabase
          .from("settings")
          .select("value")
          .eq("key", "notice")
          .maybeSingle()
      ]);

      if (popularError || latestError || settingsError) {
        return res.status(500).json({ error: "Database query failed" });
      }

      return res.status(200).json({
        popular: popular || [],
        latest: latest || [],
        settings: { notice: settings?.value || "" }
      });
    }

    if (method === "GET" && path === "movies") {
      const search = String(req.query.search || "").trim();

      let query = supabase
        .from("movies")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(30);

      if (search) {
        const safeSearch = search.replace(/[,%()]/g, " ").trim();
        if (safeSearch) {
          query = query.ilike("title", `%${safeSearch}%`);
        }
      }

      const { data, error } = await query;

      if (error) {
        return res.status(500).json({ error: "Could not load movies" });
      }

      return res.status(200).json({ movies: data || [] });
    }

    if (method === "GET" && path === "categories") {
      const { data, error } = await supabase
        .from("movies")
        .select("category")
        .eq("is_published", true);

      if (error) {
        return res.status(500).json({ error: "Could not load categories" });
      }

      const categories = [...new Set(
        (data || [])
          .map((item) => item.category)
          .filter(Boolean)
      )];

      return res.status(200).json({ categories });
    }

    if (path === "saved") {
      return res.status(501).json({
        error: "Saved feature will be enabled after secure Telegram session integration."
      });
    }

    return res.status(404).json({ error: "API route not found" });
  } catch (error) {
    console.error("API error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
