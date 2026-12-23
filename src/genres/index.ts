import { GENRES, type GenreId } from "../beat/types";
import { afrobeats } from "./afrobeats";
import { blank } from "./blank";
import { dnb } from "./dnb";
import { drill } from "./drill";
import type { Genre } from "./genre";
import { hiphop } from "./hiphop";
import { house } from "./house";
import { lofi } from "./lofi";
import { pop } from "./pop";
import { reggaeton } from "./reggaeton";
import { rnb } from "./rnb";
import { trap } from "./trap";

const all: Record<GenreId, Genre> = {
  trap,
  hiphop,
  drill,
  reggaeton,
  rnb,
  pop,
  house,
  afrobeats,
  lofi,
  dnb,
  blank,
};

export const genreOf = (id: GenreId): Genre => all[id];

/** What a first visit starts with. */
export const firstGenre: Genre = pop;

/** The genres in the order they are listed. */
export const genres: Genre[] = GENRES.map(genreOf);
