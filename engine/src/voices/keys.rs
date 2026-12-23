//! The keys play up to four notes at a time.

use super::tools::{Decay, Fade, Filter, LET_GO_SECONDS, Phase, knob};
use crate::beat::Sound;

const PIANO: u8 = 0;
const PLUCK: u8 = 1;
const BELL: u8 = 2;

#[derive(Clone, Copy, Default)]
struct Voice {
    pitch: u8,
    /// Which strike this was, to find the oldest one.
    number: u32,
    model: u8,
    frequency: f32,
    held: u32,
    tone: f32,
    colour: f32,
    waves: [Phase; 2],
    /// Goes from 0 to 1 at the start of a note.
    rise: f32,
    rise_step: f32,
    body: Decay,
    release: Decay,
    filter: Filter,
    fade: Fade,
    last: f32,
}

impl Voice {
    fn is_active(&self) -> bool {
        self.body.is_active() && self.release.is_active()
    }

    fn strike(&mut self, sound: &Sound, frequency: f32, held: u32, rate: f32) {
        self.model = sound.model;
        self.frequency = frequency;
        self.held = held;
        self.tone = knob(sound.tone, 0.0, 1.0);
        self.colour = knob(sound.colour, 0.0, 1.0);
        self.waves = [Phase::default(); 2];
        self.rise = 0.0;
        self.fade.start(self.last, rate);
        // How long it takes to start, to die away while held, and to end once let go.
        let (rise, body, release) = match self.model {
            PIANO => (0.003, knob(sound.length, 1.0, 6.0), 0.35),
            PLUCK => (0.002, knob(sound.length, 0.2, 1.4), 0.2),
            BELL => (0.002, knob(sound.length, 0.8, 5.0), 1.2),
            _ => (0.12, 30.0, knob(sound.length, 0.4, 2.5)),
        };
        self.rise_step = 1.0 / (rise * rate);
        self.body.start(body, rate);
        self.release.start(release, rate);
    }

    fn next(&mut self, rate: f32) -> f32 {
        let body = self.body.next();
        let [first, second] = &mut self.waves;
        let wave = match self.model {
            PIANO => {
                let hammer = second.sine(self.frequency, rate) * (0.3 + 2.2 * self.tone) * body;
                let bright = hammer + hammer * hammer * self.colour * 0.5;
                first.bent_sine(self.frequency, bright, rate)
            }
            BELL => {
                let strike = second.sine(self.frequency * (3.0 + self.colour), rate) * (0.8 + 2.6 * self.tone) * body;
                first.bent_sine(self.frequency, strike, rate)
            }
            _ => {
                let apart = 1.0 + 0.002 + 0.01 * self.colour;
                let saws = first.saw(self.frequency, rate) + second.saw(self.frequency * apart, rate);
                let cutoff = if self.model == PLUCK {
                    self.frequency * (1.0 + (4.0 + 12.0 * self.tone) * body * body)
                } else {
                    500.0 + 3_500.0 * self.tone
                };
                self.filter.set(cutoff, 0.8, rate);
                self.filter.next(saws * 0.6).low
            }
        };
        self.rise = (self.rise + self.rise_step).min(1.0);
        let level = if self.held > 0 {
            self.held -= 1;
            body
        } else {
            body * self.release.next()
        };
        self.last = wave * level * self.rise + self.fade.next();
        self.last
    }
}

pub struct Keys {
    rate: f32,
    voices: [Voice; 4],
    strikes: u32,
}

impl Keys {
    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            voices: [Voice::default(); 4],
            strikes: 0,
        }
    }

    /// Uses the voice that already has this note, or a free one, or one that is fading out, or the oldest.
    pub fn strike(&mut self, sound: &Sound, pitch: u8, frequency: f32, held: u32) {
        self.strikes = self.strikes.wrapping_add(1);
        let voice = self
            .voices
            .iter_mut()
            .min_by_key(|voice| match (voice.is_active(), voice.pitch == pitch) {
                (true, true) => (0, 0),
                (false, _) => (1, 0),
                (true, false) if voice.held == 0 => (2, voice.number),
                (true, false) => (3, voice.number),
            })
            .expect("there are always four voices");
        voice.pitch = pitch;
        voice.number = self.strikes;
        voice.strike(sound, frequency, held, self.rate);
    }

    /// Ends the notes that are still held.
    pub fn let_go(&mut self) {
        for voice in self.voices.iter_mut().filter(|voice| voice.held > 0) {
            voice.held = 0;
            voice.release.start(LET_GO_SECONDS, self.rate);
        }
    }

    pub fn is_active(&self) -> bool {
        self.voices.iter().any(Voice::is_active)
    }

    pub fn next(&mut self) -> f32 {
        let rate = self.rate;
        self.voices
            .iter_mut()
            .filter(|voice| voice.is_active())
            .map(|voice| voice.next(rate))
            .sum()
    }

    /// The notes that sound, lowest first.
    #[cfg(test)]
    pub fn held(&self) -> Vec<u8> {
        let mut pitches: Vec<u8> = self
            .voices
            .iter()
            .filter(|voice| voice.is_active())
            .map(|voice| voice.pitch)
            .collect();
        pitches.sort();
        pitches
    }
}
