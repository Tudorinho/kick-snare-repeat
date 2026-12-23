//! The bass plays one note at a time.

use super::tools::{Decay, Fade, Filter, LET_GO_SECONDS, Phase, knob};
use crate::beat::Sound;

const DEEP_808: u8 = 0;
const ROUND: u8 = 1;

pub struct Bass {
    rate: f32,
    model: u8,
    sine: Phase,
    saw: Phase,
    frequency: f32,
    target: f32,
    /// Multiplies the frequency on every sample of a slide.
    bend: f32,
    sliding: u32,
    /// Samples until the note is let go.
    held: u32,
    tone: f32,
    drive: f32,
    knock: Decay,
    body: Decay,
    release: Decay,
    filter: Filter,
    fade: Fade,
    last: f32,
}

impl Bass {
    const SLIDE_SECONDS: f32 = 0.06;
    /// Notes that follow each other may touch by a sample or two. That is not an overlap.
    const TOUCHING: u32 = 64;

    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            model: 0,
            sine: Phase::default(),
            saw: Phase::default(),
            frequency: 55.0,
            target: 55.0,
            bend: 1.0,
            sliding: 0,
            held: 0,
            tone: 0.0,
            drive: 1.0,
            knock: Decay::default(),
            body: Decay::default(),
            release: Decay::default(),
            filter: Filter::default(),
            fade: Fade::default(),
            last: 0.0,
        }
    }

    pub fn strike(&mut self, sound: &Sound, frequency: f32, held: u32) {
        let slides = self.is_active() && self.held > Self::TOUCHING;
        self.held = held;
        self.target = frequency;
        self.model = sound.model;
        self.tone = knob(sound.tone, 0.0, 1.0);
        self.drive = knob(sound.colour, 1.0, 5.0);
        self.release.start(0.09, self.rate);
        if slides {
            let steps = Self::SLIDE_SECONDS * self.rate;
            self.sliding = steps as u32;
            self.bend = (frequency / self.frequency).powf(1.0 / steps);
            return;
        }
        self.sliding = 0;
        self.frequency = frequency;
        self.fade.start(self.last, self.rate);
        self.sine.reset();
        self.saw.reset();
        self.knock.start(0.08, self.rate);
        let ring = match self.model {
            DEEP_808 => (0.8, 5.0),
            ROUND => (1.5, 8.0),
            _ => (0.25, 1.4),
        };
        self.body.start(knob(sound.length, ring.0, ring.1), self.rate);
    }

    /// Ends the note that is still held.
    pub fn let_go(&mut self) {
        if self.held > 0 {
            self.held = 0;
            self.release.start(LET_GO_SECONDS, self.rate);
        }
    }

    pub fn is_active(&self) -> bool {
        self.body.is_active() && self.release.is_active()
    }

    pub fn next(&mut self) -> f32 {
        if self.sliding > 0 {
            self.sliding -= 1;
            self.frequency = if self.sliding == 0 {
                self.target
            } else {
                self.frequency * self.bend
            };
        }
        let knock = self.knock.next();
        let body = self.body.next();
        let wave = match self.model {
            DEEP_808 => {
                let sine = self.sine.sine(self.frequency * (1.0 + 1.5 * knock), self.rate);
                sine + self.tone * 0.3 * self.saw.sine(self.frequency * 2.0, self.rate)
            }
            ROUND => {
                self.filter
                    .set(self.frequency * (1.5 + 5.0 * self.tone), 0.7, self.rate);
                let saw = self.filter.next(self.saw.saw(self.frequency, self.rate)).low;
                self.sine.sine(self.frequency, self.rate) * 0.7 + saw * 0.5
            }
            _ => {
                self.filter
                    .set(self.frequency * (2.0 + (6.0 + 14.0 * self.tone) * body), 1.2, self.rate);
                let saw = self.filter.next(self.saw.saw(self.frequency, self.rate)).low;
                self.sine.sine(self.frequency, self.rate) * 0.4 + saw * 0.8
            }
        };
        let level = if self.held > 0 {
            self.held -= 1;
            body
        } else {
            body * self.release.next()
        };
        self.last = (wave * self.drive).tanh() / self.drive.tanh() * level + self.fade.next();
        self.last
    }
}
