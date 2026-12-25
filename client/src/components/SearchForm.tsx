import { useState, type FormEvent } from "react";
import { SearchIcon } from "./Icons.tsx";

interface Props {
  onSearch: (city: string) => void;
  loading: boolean;
  autoFocus?: boolean;
}

export function SearchForm({ onSearch, loading, autoFocus }: Props) {
  const [city, setCity] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (city.trim()) onSearch(city.trim());
  }

  return (
    <form className="search" role="search" onSubmit={handleSubmit}>
      <label htmlFor="city" className="visually-hidden">
        City or town
      </label>
      <SearchIcon />
      <input
        id="city"
        value={city}
        onChange={(e) => setCity(e.target.value)}
        placeholder="Search for a city or town"
        maxLength={100}
        autoComplete="off"
        autoFocus={autoFocus}
        required
      />
      <button disabled={loading}>{loading ? "…" : "Go"}</button>
    </form>
  );
}
