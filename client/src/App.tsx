import { RankingList } from "./components/RankingList.tsx";
import { SearchForm } from "./components/SearchForm.tsx";
import { useCityRanking } from "./useCityRanking.ts";

export function App() {
  const { state, search } = useCityRanking();

  return (
    <main>
      <h1>What's the week good for?</h1>
      <p className="intro">Enter a city or town to rank four activities by the next 7 days of weather.</p>
      <SearchForm onSearch={search} loading={state.status === "loading"} />
      <div aria-live="polite">
        {state.status === "loading" && <p>Checking the forecast…</p>}
        {state.status === "notFound" && <p>No place found called "{state.city}". Check the spelling?</p>}
        {state.status === "error" && <p className="error">{state.message}</p>}
        {state.status === "success" && <RankingList ranking={state.ranking} />}
      </div>
      <footer>
        Weather data by <a href="https://open-meteo.com/">Open-Meteo.com</a>
      </footer>
    </main>
  );
}
