import { useState, type FormEvent } from "react";

interface Props {
  onSearch: (city: string) => void;
  loading: boolean;
}

export function SearchForm({ onSearch, loading }: Props) {
  const [city, setCity] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (city.trim()) onSearch(city.trim());
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="city">City or town</label>
      <div className="search-row">
        <input
          id="city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Durban"
          maxLength={100}
          required
        />
        <button disabled={loading}>Rank activities</button>
      </div>
    </form>
  );
}
