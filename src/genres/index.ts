import { GENRES, type GenreId } from "../beat/types";
import { blank } from "./blank";
import type { Genre } from "./genre";
import { trap } from "./trap";

const all: Partial<Record<GenreId, Genre>> = { trap, blank };

/** The genres in the order they are listed. */
export const genres: Genre[] = GENRES.flatMap((id) => all[id] ?? []);

export const genreOf = (id: GenreId): Genre => all[id] ?? blank;
