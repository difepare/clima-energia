import { useState } from "react";
import { useDebouncedValue } from "./useDebouncedValue";
import { useCitySearch } from "./useCitySearch";
import type { City } from "./types";

interface Props {
  onSelect: (city: City) => void;
}

export function CitySearch({ onSelect }: Props) {
  const [text, setText] = useState("");
  const [onlyAmericas, setOnlyAmericas] = useState(true);
  const debounced = useDebouncedValue(text, 400);
  const { results, loading, error } = useCitySearch(debounced, onlyAmericas);

  const showEmpty =
    debounced.trim().length >= 3 && !loading && !error && results.length === 0;

  return (
    <section style={{ marginBottom: 16 }}>
      <label htmlFor="city-search" style={{ display: "block", fontWeight: 600 }}>
        Buscar ciudad
      </label>
      <input
        id="city-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ej.: Medellín, Quito, Lima…"
        style={{ padding: 8, width: "100%", maxWidth: 360 }}
      />
      <label style={{ display: "block", marginTop: 6 }}>
        <input
          type="checkbox"
          checked={onlyAmericas}
          onChange={(e) => setOnlyAmericas(e.target.checked)}
        />{" "}
        Solo América
      </label>

      {loading && <p>Buscando…</p>}
      {error && <p role="alert">Error al buscar: {error}</p>}
      {showEmpty && <p>Sin resultados.</p>}

      {results.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, maxWidth: 360 }}>
          {results.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect({
                    name: r.name,
                    latitude: r.latitude,
                    longitude: r.longitude,
                  });
                  setText("");
                }}
                style={{ width: "100%", textAlign: "left", padding: 8 }}
              >
                {r.name}
                {r.admin1 ? `, ${r.admin1}` : ""}
                {r.country ? ` · ${r.country}` : ""}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}