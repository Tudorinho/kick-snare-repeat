import { genres } from "../genres";
import { Dialog } from "./Dialog";

export function About({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="About" className="about" onClose={onClose}>
      <p>
        Pick a genre, listen to its beat, and change anything in it. Your beat stays in this browser and is never sent
        anywhere.
      </p>
      <p>
        Every sound is calculated as you listen, by an engine written in Rust. There are no recordings.{" "}
        <a href="https://github.com/Tudorinho/kick-snare-repeat">See how it works on GitHub</a>. Made by{" "}
        <a href="https://tudorinho.github.io/dan-mihai-tudor/">Dan Tudor</a>.
      </p>
      <p>No sound on an iPhone? Check the silent switch on its side.</p>
      <h3>Where the tips come from</h3>
      {genres
        .filter(({ sources }) => sources.length > 0)
        .map(({ id, name, sources }) => (
          <section key={id}>
            <h4>{name}</h4>
            <ul>
              {sources.map(({ title, publisher, url }) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer">
                    {title}
                  </a>
                  , {publisher}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </Dialog>
  );
}
