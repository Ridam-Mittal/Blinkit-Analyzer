
import { useState, useEffect } from "react";

export default function App() {
  const [pincode, setPincode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 🔹 PIPELINE STATES
  const [stage1, setStage1] = useState([]);
  const [stage2, setStage2] = useState([]);
  const [search, setSearch] = useState("");
  const [stage3, setStage3] = useState([]);
  const [stage3Progress, setStage3Progress] = useState("");
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);


  const isValidPincode = (pin) => /^\d{6}$/.test(pin);

  // =================================================
  // STAGE 1 + STAGE 2
  // =================================================
  const runPipeline = async () => {
    setError("");
    setLoading(true);

    if (!isValidPincode(pincode)) {
      setError("Please enter a valid 6-digit pincode");
      setLoading(false);
      return;
    }

    try {
      const suggestRes = await fetch(
        `https://blinkit.com/location/autoSuggest?query=${pincode}&lat=28.6&lng=77.2&session_token=test123`,
        { headers: { accept: "application/json" } }
      );

      const suggestData = await suggestRes.json();

      const stage1Data =
        suggestData?.ui_data?.suggestions?.map(s => ({
          place_id: s?.meta?.place_id,
          place_name: [
            s?.title?.text,
            s?.subtitle?.text
          ].filter(Boolean).join(" — ")
        })) || [];

      setStage1(stage1Data);

      const results = [];

      for (const item of stage1Data) {
        if (!item.place_id) continue;

        const infoRes = await fetch(
          `https://blinkit.com/location/info?place_id=${item.place_id}&title=${pincode}&description=test&is_pin_moved=false`,
          { headers: { accept: "application/json" } }
        );

        const data = await infoRes.json().catch(() => null);

        if (data?.is_serviceable && data?.coordinate) {
          results.push({
            place_id: item.place_id,
            pincode,
            lat: data.coordinate.lat,
            lon: data.coordinate.lon
          });
        }
      }

      setStage2(results);

    } catch {
      setError("Pipeline failed");
    } finally {
      setLoading(false);
    }
  };

  // =================================================
  // STAGE 3 — OPTIMIZED PRODUCT SEARCH
  // =================================================
  const runStage3 = async () => {
    if (!search.trim()) {
      setError("Please enter a search keyword");
      return;
    }

    setLoading(true);
    setStage3([]);
    setStage3Progress("");

    const seen = new Set(); // ✅ frontend dedupe

    try {
      const finalResults = [];

      const LIMIT = 24;
      const MAX_LOCATIONS = 4;
      const MAX_PRODUCTS_PER_LOCATION = 40;
      const MAX_PAGES = search.length > 5 ? 3 : 2;

      const locations = stage2.slice(0, MAX_LOCATIONS);

      for (let i = 0; i < locations.length; i++) {
        const loc = locations[i];
        let offset = 0;
        let collected = 0;

        setStage3Progress(
          `Processing location ${i + 1} / ${locations.length}`
        );

        for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
          const url =
            `https://blinkit.com/v1/layout/search` +
            `?actual_query=${encodeURIComponent(search)}` +
            `&q=${encodeURIComponent(search)}` +
            `&offset=${offset}` +
            `&limit=${LIMIT}` +
            `&search_type=type_to_search`;

          const res = await fetch(url, {
            method: "POST",
            headers: {
              accept: "application/json",
              "content-type": "application/json",
              app_client: "consumer_web",
              lat: loc.lat,
              lon: loc.lon,
              "user-agent": navigator.userAgent
            },
            body: "{}"
          });

          const data = await res.json().catch(() => null);
          const snippets = data?.response?.snippets || [];

          if (!snippets.length) break;

          const products = snippets
            .map(s => s?.data)
            .filter(p => p?.product_id && p?.name?.text);

          for (const p of products) {
            if (collected >= MAX_PRODUCTS_PER_LOCATION) break;

            const key = `${loc.place_id}_${p.product_id}`;
            if (seen.has(key)) continue;
            seen.add(key);

            finalResults.push({
              place_id: loc.place_id,
              pincode: loc.pincode,
              // locationName:  || "",

              product_id: p.product_id,
              name: p.name?.text || "",
              brand: p.brand_name?.text || "",
              variant: p.variant?.text || "",

              price: p.normal_price?.text || "",
              mrp: p.mrp?.text || "",

              availability:
                p.product_state === "available" ? "In Stock" : "Out of Stock",

              rating: p.rating?.bar?.value
                ? Number(p.rating.bar.value).toFixed(2)
                : "",

              image: p.image?.url || "",
              inventory: p.inventory || 0
            });


            collected++;
          }

          if (products.length < LIMIT) break;
          if (collected >= MAX_PRODUCTS_PER_LOCATION) break;

          offset += LIMIT;
          await new Promise(r =>
            setTimeout(r, 900 + Math.random() * 600)
          );
        }
      }

      setStage3(finalResults);
      setStage3Progress("Stage 3 complete");

    } catch {
      setError("Stage 3 failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [stage3]);

  // const totalPages = Math.ceil(stage3.length / PAGE_SIZE);
  const totalPages = stage3.length
  ? Math.ceil(stage3.length / PAGE_SIZE)
  : 1;


const paginatedData = stage3.slice(
  (page - 1) * PAGE_SIZE,
  page * PAGE_SIZE
);

  const styles = {
  app: {
    minHeight: "100vh",
    background: "radial-gradient(circle at top, #0f2027, #020617)",
    padding: 32,
    color: "#e5e7eb",
    fontFamily: "Inter, monospace"
  },

  card: {
    maxWidth: 900,
    margin: "0 auto",
    background: "#020617",
    borderRadius: 14,
    padding: 24,
    boxShadow: "0 10px 40px rgba(0,0,0,.5)"
  },

  title: {
    fontSize: 28,
    fontWeight: 700,
    marginBottom: 6
  },

  subtitle: {
    opacity: 0.7,
    marginBottom: 24
  },

  row: {
    display: "flex",
    gap: 12
  },

  input: {
    flex: 1,
    padding: "12px 14px",
    borderRadius: 10,
    border: "1px solid #1f2933",
    background: "#020617",
    color: "#e5e7eb",
    fontSize: 14
  },

  primaryBtn: {
    padding: "12px 18px",
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
    background: "linear-gradient(135deg,#22c55e,#16a34a)",
    color: "#022c22",
    fontWeight: 600
  },

  secondaryBtn: {
    padding: "12px 18px",
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
    background: "#1f2933",
    color: "#e5e7eb"
  },

  progress: {
    marginTop: 16,
    color: "#22c55e",
    fontSize: 14
  },

  error: {
    marginTop: 16,
    color: "#f87171"
  },

  tableCard: {
    maxWidth: 1100,
    margin: "32px auto",
    background: "#020617",
    borderRadius: 14,
    boxShadow: "0 10px 40px rgba(0,0,0,.5)"
  },

  tableHeader: {
    padding: 16,
    display: "flex",
    justifyContent: "space-between",
    borderBottom: "1px solid #1f2933",
    fontWeight: 600
  },

  tableWrap: {
    overflowX: "auto",
    maxHeight: 520
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  img: {
    width: 42,
    height: 42,
    objectFit: "contain",
    borderRadius: 6
  },

  bold: { fontWeight: 600 },
  muted: { opacity: 0.6 },
  price: { color: "#22c55e", fontWeight: 600 },

  badge: {
    padding: "4px 8px",
    borderRadius: 8,
    fontSize: 12,
    color: "#e5e7eb"
  },

  pagination: {
    padding: 16,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  pageBtn: {
    padding: "8px 14px",
    borderRadius: 8,
    border: "1px solid #1f2933",
    background: "#020617",
    color: "#e5e7eb",
    cursor: "pointer"
  }
};
  // =================================================
  // UI (UNCHANGED)
  // =================================================
  return (
  <div style={styles.app}>
    <div style={styles.card}>
      <h1 style={styles.title}>🛒 Blinkit Product Intelligence</h1>
      <p style={styles.subtitle}>
        Location pipeline → product discovery → deduped insights
      </p>

      {/* PIPELINE INPUT */}
      <div style={styles.row}>
        <input
          style={styles.input}
          placeholder="Enter 6-digit pincode"
          value={pincode}
          onChange={(e) =>
            setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
        <button
          style={styles.primaryBtn}
          onClick={runPipeline}
          disabled={loading}
        >
          {loading ? "Running..." : "Run Pipeline"}
        </button>
      </div>

      {/* STAGE 3 */}
      <div style={{ ...styles.row, marginTop: 20 }}>
        <input
          style={styles.input}
          placeholder="Search brand / keyword (e.g. maggi)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          style={styles.secondaryBtn}
          onClick={runStage3}
          disabled={!stage2.length || loading}
        >
          Run Search
        </button>
      </div>

      {stage3Progress && (
        <div style={styles.progress}>{stage3Progress}</div>
      )}

      {error && <div style={styles.error}>{error}</div>}
    </div>

    {/* RESULTS */}
    {stage3.length > 0 && (
      <div style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <span>Results</span>
          <span style={{ opacity: 0.7 }}>
            {stage3.length} products
          </span>
        </div>

        <div style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr>
                {[
                  "Image",
                  "Product ID",
                  "Name",
                  "Brand",
                  "Variant",
                  "Price",
                  "MRP",
                  "Availability",
                  "Rating",
                  "Inventory"
                ].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {paginatedData.map(p => (
                <tr key={`${p.place_id}_${p.product_id}`}>
                  <td>
                    {p.image && (
                      <img
                        src={p.image}
                        alt=""
                        style={styles.img}
                      />
                    )}
                  </td>
                  <td>{p.product_id}</td>
                  <td style={styles.bold}>{p.name}</td>
                  <td>{p.brand}</td>
                  <td>{p.variant}</td>
                  <td style={styles.price}>{p.price}</td>
                  <td style={styles.muted}>{p.mrp}</td>
                  <td>
                    <span
                      style={{
                        ...styles.badge,
                        background:
                          p.availability === "In Stock"
                            ? "#1f7a3a"
                            : "#7a1f1f"
                      }}
                    >
                      {p.availability}
                    </span>
                  </td>
                  <td>{p.rating}</td>
                  <td>{p.inventory}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div style={styles.pagination}>
          <button
            style={styles.pageBtn}
            disabled={page === 1}
            onClick={() => setPage(p => p - 1)}
          >
            ← Prev
          </button>

          <span>
            Page <b>{page}</b> / {totalPages}
          </span>

          <button
            style={styles.pageBtn}
            disabled={page === totalPages}
            onClick={() => setPage(p => p + 1)}
          >
            Next →
          </button>
        </div>
      </div>
    )}
  </div>
);


const preStyle = {
  background: "#111",
  color: "#0f0",
  padding: 12,
  maxHeight: 300,
  overflow: "auto"
};



}