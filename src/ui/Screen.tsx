import type { StudioControls } from "../app/useStudio";
import type { GenreId } from "../beat/types";
import { genreOf, genres } from "../genres";
import { Menu } from "./Menu";
import { Toast } from "./Toast";

const options = genres.map(({ id, name, beat }) => ({
  id,
  name,
  ...(id === "blank" ? {} : { hint: `${beat.bpm} BPM` }),
}));

export function GenreScreen(controls: StudioControls) {
  const { studio, sound, dispatch, toggle } = controls;
  return (
    <section className="lcd lcd-genre" aria-label="Genre">
      <Menu
        label="Start from"
        value={studio.history.present.genre}
        options={options}
        className="menu-genre"
        onChoose={(id) => dispatch({ type: "genre", id: id as GenreId })}
      />
      {sound.status === "unsupported" && (
        <p role="alert">This browser cannot play the sound. Try a recent Chrome, Edge, Firefox or Safari.</p>
      )}
      {sound.status === "failed" && (
        <p role="alert">
          The sound stopped. Your beat is safe.{" "}
          <button type="button" className="lcd-button" onClick={toggle}>
            Start sound again
          </button>
        </p>
      )}
      {studio.own && (
        <p>
          You opened a shared beat.{" "}
          <button type="button" className="lcd-button" onClick={() => dispatch({ type: "back-to-own" })}>
            Back to my beat
          </button>
        </p>
      )}
      <Toast {...controls} />
    </section>
  );
}

export function GuideScreen({ studio, dispatch }: StudioControls) {
  const endExample = () => dispatch({ type: "end-example" });
  const genre = genreOf(studio.history.present.genre);
  return (
    <section className="lcd lcd-guide" aria-labelledby="guide">
      <div className="lcd-head">
        <h2 id="guide">{genre.id === "blank" ? "Where to begin" : `How ${genre.name} works`}</h2>
        {studio.example !== null && (
          <p>
            Showing the example{" "}
            <button type="button" className="lcd-button" onClick={endExample}>
              Back to my beat
            </button>
          </p>
        )}
      </div>
      <ol>
        {genre.tips.map((tip, index) => (
          <li key={tip.title}>
            <h3>{tip.title}</h3>
            <p>{tip.text}</p>
            <button
              type="button"
              className="lcd-button"
              aria-pressed={studio.example === index}
              aria-label={`Show me: ${tip.title}`}
              onClick={() => (studio.example === index ? endExample() : dispatch({ type: "example", tip: index }))}
            >
              Show me
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
