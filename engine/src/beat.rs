//! What a beat is, and how to read it from the bytes the page sends.
//! The same layout is written by src/beat/bytes.ts.

pub const STEPS: usize = 16;
pub const PARTS: usize = 4;
pub const DRUMS: usize = 4;
pub const INSTRUMENTS: usize = 6;

// Instruments are plain numbers, in the order the bytes list them.
pub const KICK: usize = 0;
pub const SNARE: usize = 1;
pub const HAT: usize = 2;
pub const PERC: usize = 3;
pub const BASS: usize = 4;
pub const KEYS: usize = 5;

/// How many sounds each instrument can make.
pub const MODELS: [u8; INSTRUMENTS] = [3, 3, 3, 3, 3, 4];

const VERSION: u8 = 1;
const GENRES: u8 = 11;
const MAX_ORDER: usize = 16;
const MAX_PITCH: u8 = 24;
/// Added to the root for a major key, and to a model when it is muted.
const FLAG: u8 = 16;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Note {
    pub step: u8,
    /// Semitones above the root.
    pub pitch: u8,
    /// In steps.
    pub length: u8,
}

/// Up to `MAX` notes. The space is always reserved, so changing a beat never asks for memory.
#[derive(Clone, Copy, Debug)]
pub struct Notes<const MAX: usize> {
    list: [Note; MAX],
    count: usize,
}

impl<const MAX: usize> Notes<MAX> {
    const EMPTY: Self = Self {
        list: [Note {
            step: 0,
            pitch: 0,
            length: 0,
        }; MAX],
        count: 0,
    };

    pub fn as_slice(&self) -> &[Note] {
        &self.list[..self.count]
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Part {
    pub hits: [[u8; STEPS]; DRUMS],
    pub bass: Notes<16>,
    pub keys: Notes<64>,
}

impl Part {
    const EMPTY: Self = Self {
        hits: [[0; STEPS]; DRUMS],
        bass: Notes::EMPTY,
        keys: Notes::EMPTY,
    };
}

/// Volume and knobs go from 0 to 15.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Sound {
    pub model: u8,
    pub volume: u8,
    pub muted: bool,
    pub tone: u8,
    pub length: u8,
    pub colour: u8,
}

#[derive(Clone, Copy, Debug)]
pub struct Beat {
    pub bpm: u8,
    pub swing: u8,
    pub root: u8,
    pub parts: [Part; PARTS],
    pub sounds: [Sound; INSTRUMENTS],
    order: [u8; MAX_ORDER],
    slots: usize,
}

impl Beat {
    pub const EMPTY: Self = Self {
        bpm: 100,
        swing: 0,
        root: 0,
        parts: [Part::EMPTY; PARTS],
        sounds: [Sound {
            model: 0,
            volume: 0,
            muted: false,
            tone: 0,
            length: 0,
            colour: 0,
        }; INSTRUMENTS],
        order: [0; MAX_ORDER],
        slots: 1,
    };

    /// The parts in the order they play.
    pub fn order(&self) -> &[u8] {
        &self.order[..self.slots]
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum ReadError {
    Damaged,
    Newer,
}

/// Takes bytes from the front and refuses values that a beat cannot have.
struct Reader<'a> {
    rest: &'a [u8],
}

impl Reader<'_> {
    fn next(&mut self, min: u8, max: u8) -> Result<u8, ReadError> {
        let (&value, rest) = self.rest.split_first().ok_or(ReadError::Damaged)?;
        self.rest = rest;
        if (min..=max).contains(&value) {
            Ok(value)
        } else {
            Err(ReadError::Damaged)
        }
    }

    fn any(&mut self) -> Result<u8, ReadError> {
        self.next(0, u8::MAX)
    }

    fn sound(&mut self, models: u8) -> Result<Sound, ReadError> {
        let model = self.next(0, FLAG * 2 - 1)?;
        let volume = self.any()?;
        let length = self.any()?;
        if model % FLAG >= models {
            return Err(ReadError::Damaged);
        }
        Ok(Sound {
            model: model % FLAG,
            volume: volume >> 4,
            muted: model >= FLAG,
            tone: volume & 15,
            length: length >> 4,
            colour: length & 15,
        })
    }

    fn hits(&mut self) -> Result<[u8; STEPS], ReadError> {
        let mut hits = [0; STEPS];
        for pair in hits.chunks_mut(2) {
            let value = self.any()?;
            pair[0] = value & 15;
            pair[1] = value >> 4;
        }
        if hits.iter().any(|count| *count > 4) {
            Err(ReadError::Damaged)
        } else {
            Ok(hits)
        }
    }

    fn notes<const MAX: usize>(&mut self) -> Result<Notes<MAX>, ReadError> {
        let mut notes = Notes::EMPTY;
        notes.count = self.next(0, MAX as u8)? as usize;
        for note in &mut notes.list[..notes.count] {
            let when = self.any()?;
            *note = Note {
                step: when & 15,
                pitch: self.next(0, MAX_PITCH)?,
                length: (when >> 4) + 1,
            };
            if (note.step + note.length) as usize > STEPS {
                return Err(ReadError::Damaged);
            }
        }
        Ok(notes)
    }
}

pub fn read(bytes: &[u8]) -> Result<Beat, ReadError> {
    let (sum, content) = bytes.split_last().ok_or(ReadError::Damaged)?;
    if content.iter().fold(0, |sum: u8, byte| sum.wrapping_add(*byte)) != *sum {
        return Err(ReadError::Damaged);
    }
    if content.first().is_some_and(|version| *version > VERSION) {
        return Err(ReadError::Newer);
    }

    let mut reader = Reader { rest: content };
    let mut beat = Beat::EMPTY;
    reader.next(VERSION, VERSION)?;
    reader.next(0, GENRES - 1)?; // Only the page needs to know the genre.
    beat.bpm = reader.next(60, 180)?;
    beat.swing = reader.next(0, 50)?;
    // Major or minor only matters while editing; pitches are already in semitones.
    beat.root = reader.next(0, FLAG + 11)? % FLAG;
    if beat.root > 11 {
        return Err(ReadError::Damaged);
    }
    beat.slots = reader.next(1, MAX_ORDER as u8)? as usize;
    for four in beat.order.chunks_mut(4) {
        let packed = reader.any()?;
        for (slot, part) in four.iter_mut().enumerate() {
            *part = packed >> (slot * 2) & 3;
        }
    }
    for (sound, models) in beat.sounds.iter_mut().zip(MODELS) {
        *sound = reader.sound(models)?;
    }
    for part in &mut beat.parts {
        for hits in &mut part.hits {
            *hits = reader.hits()?;
        }
        part.bass = reader.notes()?;
        part.keys = reader.notes()?;
    }
    if reader.rest.is_empty() {
        Ok(beat)
    } else {
        Err(ReadError::Damaged)
    }
}

#[cfg(test)]
pub mod examples {
    const FIXTURES: &str = include_str!("../../fixtures/beats.json");

    /// The bytes of a beat in fixtures/beats.json, the file the page's tests also use.
    pub fn fixture(name: &str) -> Vec<u8> {
        let entry = FIXTURES
            .split(&format!("\"{name}\": {{"))
            .nth(1)
            .expect("unknown fixture");
        let hex = entry.split("\"bytes\": \"").nth(1).unwrap().split('"').next().unwrap();
        (0..hex.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&hex[i..i + 2], 16).unwrap())
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::examples::fixture;
    use super::*;

    fn with_byte(mut bytes: Vec<u8>, index: usize, value: u8) -> Vec<u8> {
        bytes[index] = value;
        let last = bytes.len() - 1;
        bytes[last] = bytes[..last].iter().fold(0, |sum: u8, byte| sum.wrapping_add(*byte));
        bytes
    }

    #[test]
    fn reads_tempo_and_hits() {
        let beat = read(&fixture("hits")).unwrap();
        assert_eq!(beat.bpm, 140);
        assert_eq!(beat.order(), [0]);
        assert_eq!(beat.parts[0].hits[KICK][0], 1);
        assert_eq!(beat.parts[0].hits[HAT][6], 3);
        assert_eq!(beat.parts[1].hits[HAT][6], 0);
    }

    #[test]
    fn reads_key_order_notes_and_sounds() {
        let beat = read(&fixture("notes")).unwrap();
        assert_eq!((beat.root, beat.swing), (7, 8));
        assert_eq!(beat.order(), [0, 0, 1, 0, 2, 0, 1, 3]);
        assert_eq!(
            beat.parts[1].bass.as_slice()[1],
            Note {
                step: 10,
                pitch: 24,
                length: 5
            }
        );
        assert_eq!(beat.parts[3].keys.as_slice().len(), 3);
        assert_eq!(
            beat.sounds[SNARE],
            Sound {
                model: 1,
                volume: 15,
                muted: true,
                tone: 0,
                length: 15,
                colour: 3
            }
        );
    }

    #[test]
    fn reads_the_largest_beat() {
        let beat = read(&fixture("full")).unwrap();
        assert_eq!(beat.parts[3].keys.as_slice().len(), 64);
        assert_eq!(beat.order().len(), 16);
    }

    #[test]
    fn refuses_a_missing_end_and_any_changed_byte() {
        let bytes = fixture("hits");
        assert_eq!(read(&bytes[..bytes.len() - 1]).err(), Some(ReadError::Damaged));
        assert_eq!(read(&[]).err(), Some(ReadError::Damaged));
        for index in 0..bytes.len() {
            let mut changed = bytes.clone();
            changed[index] ^= 1;
            assert!(read(&changed).is_err(), "byte {index}");
        }
    }

    #[test]
    fn recognises_a_newer_version() {
        assert_eq!(read(&with_byte(fixture("hits"), 0, 2)).err(), Some(ReadError::Newer));
    }

    #[test]
    fn refuses_values_a_beat_cannot_have() {
        for (index, value) in [
            (1, 11),
            (2, 59),
            (2, 181),
            (3, 51),
            (4, 12),
            (5, 0),
            (5, 17),
            (10, 3),
            (28, 5),
            (60, 17),
        ] {
            assert_eq!(
                read(&with_byte(fixture("hits"), index, value)).err(),
                Some(ReadError::Damaged),
                "byte {index}"
            );
        }
    }
}
