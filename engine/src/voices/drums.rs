//! The four drums. Striking one that still sounds starts it again.

use super::tools::{Decay, Fade, Filter, Noise, Phase, knob};
use crate::beat::Sound;

/// What makes one kick different from another. Pairs are the two ends of a knob.
struct KickShape {
    /// The note it settles on, in Hz.
    pitch: (f32, f32),
    /// How far above that note it starts, in Hz.
    sweep: f32,
    /// How long the fall takes, in seconds.
    sweep_time: f32,
    /// How long it rings, in seconds.
    ring: (f32, f32),
    /// How hard the wave is pushed. More sounds rougher.
    drive: (f32, f32),
    /// How much of a tick is heard at the start.
    tick: f32,
}

const DEEP: KickShape = KickShape {
    pitch: (38.0, 58.0),
    sweep: 130.0,
    sweep_time: 0.16,
    ring: (0.4, 1.8),
    drive: (1.0, 4.0),
    tick: 0.05,
};
const PUNCHY: KickShape = KickShape {
    pitch: (46.0, 72.0),
    sweep: 290.0,
    sweep_time: 0.08,
    ring: (0.18, 0.7),
    drive: (1.4, 6.0),
    tick: 0.2,
};
const SOFT: KickShape = KickShape {
    pitch: (44.0, 66.0),
    sweep: 70.0,
    sweep_time: 0.1,
    ring: (0.18, 0.6),
    drive: (0.6, 1.8),
    tick: 0.0,
};

pub struct Kick {
    rate: f32,
    noise: Noise,
    wave: Phase,
    pitch: f32,
    sweep: f32,
    drive: f32,
    tick: f32,
    tick_wave: f32,
    fall: Decay,
    ring: Decay,
    tick_ring: Decay,
    fade: Fade,
    last: f32,
}

impl Kick {
    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            noise: Noise::new(1),
            wave: Phase::default(),
            pitch: 0.0,
            sweep: 0.0,
            drive: 1.0,
            tick: 0.0,
            tick_wave: 0.0,
            fall: Decay::default(),
            ring: Decay::default(),
            tick_ring: Decay::default(),
            fade: Fade::default(),
            last: 0.0,
        }
    }

    pub fn strike(&mut self, sound: &Sound) {
        let shape = [&DEEP, &PUNCHY, &SOFT][sound.model as usize % 3];
        self.pitch = knob(sound.tone, shape.pitch.0, shape.pitch.1);
        self.sweep = shape.sweep;
        self.drive = knob(sound.colour, shape.drive.0, shape.drive.1);
        self.tick = shape.tick;
        self.fall.start(shape.sweep_time, self.rate);
        self.ring
            .start(knob(sound.length, shape.ring.0, shape.ring.1), self.rate);
        self.tick_ring.start(0.012, self.rate);
        self.fade.start(self.last, self.rate);
        self.wave.reset();
    }

    pub fn is_active(&self) -> bool {
        self.ring.is_active()
    }

    pub fn next(&mut self) -> f32 {
        // A kick is a sine that starts high and falls quickly to its note.
        let frequency = self.pitch + self.sweep * self.fall.next();
        let wave = self.wave.sine(frequency, self.rate);
        let body = (wave * self.drive).tanh() / self.drive.tanh() * self.ring.next();
        // Moving only part of the way to each random number takes the hiss out of the tick.
        self.tick_wave += (self.noise.next() - self.tick_wave) * 0.4;
        let tick = self.tick_wave * self.tick * self.tick_ring.next();
        self.last = body + tick + self.fade.next();
        self.last
    }
}

/// Several strikes close together, like many hands clapping, and then a tail.
#[derive(Default)]
struct Bursts {
    left: u32,
    gap: u32,
    age: u32,
    burst: Decay,
    tail: Decay,
}

impl Bursts {
    fn start(&mut self, count: u32, tail: f32, rate: f32) {
        self.left = count;
        self.gap = (rate * 0.011) as u32;
        self.age = 0;
        self.tail.start(tail, rate);
    }

    fn next(&mut self, rate: f32) -> f32 {
        if self.left == 0 {
            return self.tail.next();
        }
        if self.age == 0 {
            self.burst.start(0.02, rate);
        }
        self.age += 1;
        if self.age == self.gap {
            self.age = 0;
            self.left -= 1;
        }
        self.burst.next()
    }

    fn is_active(&self) -> bool {
        self.tail.is_active()
    }
}

pub struct Snare {
    rate: f32,
    model: u8,
    noise: Noise,
    waves: [Phase; 2],
    pitch: f32,
    colour: f32,
    filter: Filter,
    body: Decay,
    rattle: Decay,
    hands: Bursts,
}

impl Snare {
    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            model: 0,
            noise: Noise::new(2),
            waves: [Phase::default(); 2],
            pitch: 0.0,
            colour: 0.0,
            filter: Filter::default(),
            body: Decay::default(),
            rattle: Decay::default(),
            hands: Bursts::default(),
        }
    }

    pub fn strike(&mut self, sound: &Sound) {
        self.model = sound.model;
        self.colour = knob(sound.colour, 0.0, 1.0);
        self.waves = [Phase::default(); 2];
        match self.model {
            1 => {
                self.filter.set(knob(sound.tone, 800.0, 2_200.0), 1.4, self.rate);
                self.hands.start(3, knob(sound.length, 0.12, 0.7), self.rate);
            }
            2 => {
                self.pitch = knob(sound.tone, 380.0, 620.0);
                self.body.start(knob(sound.length, 0.03, 0.14), self.rate);
            }
            _ => {
                self.pitch = knob(sound.tone, 150.0, 260.0);
                self.filter.set(knob(sound.tone, 900.0, 2_400.0), 0.7, self.rate);
                self.body.start(0.16, self.rate);
                self.rattle.start(knob(sound.length, 0.1, 0.6), self.rate);
            }
        }
    }

    pub fn is_active(&self) -> bool {
        match self.model {
            1 => self.hands.is_active(),
            2 => self.body.is_active(),
            _ => self.rattle.is_active() || self.body.is_active(),
        }
    }

    pub fn next(&mut self) -> f32 {
        let hiss = self.noise.next();
        match self.model {
            1 => {
                let bands = self.filter.next(hiss * self.hands.next(self.rate));
                bands.band * 2.3 + bands.high * self.colour * 0.6
            }
            2 => {
                let low = self.waves[0].sine(self.pitch, self.rate);
                let high = self.waves[1].sine(self.pitch * 3.7, self.rate);
                ((low + high * (0.4 + self.colour)) * 1.5).tanh() * self.body.next()
            }
            _ => {
                let fall = self.body.next();
                let pitch = self.pitch * (1.0 + 0.5 * fall);
                let skin = self.waves[0].sine(pitch, self.rate) + 0.5 * self.waves[1].sine(pitch * 1.6, self.rate);
                let rattle = self.filter.next(hiss).high * self.rattle.next();
                skin * fall * 0.6 + rattle * (0.35 + 0.65 * self.colour)
            }
        }
    }
}

pub struct Hat {
    rate: f32,
    model: u8,
    noise: Noise,
    metal: [Phase; 6],
    pitch: f32,
    colour: f32,
    level: f32,
    /// Grows to 1 at the start of a shaker, which has no sharp beginning.
    rise: f32,
    filter: Filter,
    ring: Decay,
}

impl Hat {
    /// Six tones that do not fit together, which is what makes metal sound like metal.
    const METAL: [f32; 6] = [205.3, 304.4, 369.6, 522.7, 635.1, 812.9];

    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            model: 0,
            noise: Noise::new(3),
            metal: [Phase::default(); 6],
            pitch: 1.0,
            colour: 0.0,
            level: 0.0,
            rise: 0.0,
            filter: Filter::default(),
            ring: Decay::default(),
        }
    }

    pub fn strike(&mut self, sound: &Sound, accent: bool) {
        self.model = sound.model;
        self.colour = knob(sound.colour, 0.0, 1.0);
        self.level = if accent { 1.15 } else { 1.0 };
        self.pitch = knob(sound.tone, 1.0, 1.7);
        let ring = match self.model {
            1 => knob(sound.length, 0.25, 1.4),
            2 => knob(sound.length, 0.06, 0.25),
            _ => knob(sound.length, 0.03, 0.18),
        };
        self.ring.start(ring, self.rate);
        let cutoff = if self.model == 2 {
            (3_500.0, 8_000.0)
        } else {
            (5_500.0, 9_500.0)
        };
        self.filter.set(knob(sound.tone, cutoff.0, cutoff.1), 0.9, self.rate);
        self.rise = if self.model == 2 { 0.0 } else { 1.0 };
    }

    pub fn is_active(&self) -> bool {
        self.ring.is_active()
    }

    pub fn next(&mut self) -> f32 {
        let hiss = self.noise.next();
        if self.model == 2 {
            self.rise = (self.rise + 1.0 / (0.012 * self.rate)).min(1.0);
            let bands = self.filter.next(hiss);
            let shake = bands.band + bands.high * self.colour * 0.6;
            return shake * 1.6 * self.rise * self.ring.next() * self.level;
        }
        let mut metal = 0.0;
        for (wave, tone) in self.metal.iter_mut().zip(Self::METAL) {
            metal += wave.square(tone * self.pitch, self.rate);
        }
        let mix = hiss * (1.0 - self.colour * 0.7) + metal * 0.35 * self.colour;
        self.filter.next(mix).high * self.ring.next() * self.level
    }
}

pub struct Perc {
    rate: f32,
    model: u8,
    noise: Noise,
    waves: [Phase; 2],
    pitch: f32,
    colour: f32,
    filter: Filter,
    ring: Decay,
    fall: Decay,
    fingers: Bursts,
}

impl Perc {
    pub fn new(rate: f32) -> Self {
        Self {
            rate,
            model: 0,
            noise: Noise::new(4),
            waves: [Phase::default(); 2],
            pitch: 0.0,
            colour: 0.0,
            filter: Filter::default(),
            ring: Decay::default(),
            fall: Decay::default(),
            fingers: Bursts::default(),
        }
    }

    pub fn strike(&mut self, sound: &Sound) {
        self.model = sound.model;
        self.colour = knob(sound.colour, 0.0, 1.0);
        self.waves = [Phase::default(); 2];
        match self.model {
            1 => {
                self.pitch = knob(sound.tone, 480.0, 1_150.0);
                self.ring.start(knob(sound.length, 0.05, 0.3), self.rate);
            }
            2 => {
                self.filter.set(knob(sound.tone, 1_500.0, 3_400.0), 2.0, self.rate);
                self.fingers.start(2, knob(sound.length, 0.05, 0.3), self.rate);
            }
            _ => {
                self.pitch = knob(sound.tone, 900.0, 2_200.0);
                self.ring.start(knob(sound.length, 0.03, 0.2), self.rate);
                self.fall.start(0.03, self.rate);
            }
        }
    }

    pub fn is_active(&self) -> bool {
        if self.model == 2 {
            self.fingers.is_active()
        } else {
            self.ring.is_active()
        }
    }

    pub fn next(&mut self) -> f32 {
        match self.model {
            1 => {
                let low = self.waves[0].sine(self.pitch, self.rate);
                let high = self.waves[1].sine(self.pitch * 1.51, self.rate);
                (low + high * (0.2 + 0.6 * self.colour)) * self.ring.next() * 0.8
            }
            2 => {
                let bands = self.filter.next(self.noise.next() * self.fingers.next(self.rate));
                bands.band * 2.0 + bands.high * self.colour * 0.5
            }
            _ => {
                let pitch = self.pitch * (1.0 + (0.4 + self.colour) * self.fall.next());
                self.waves[0].sine(pitch, self.rate) * self.ring.next()
            }
        }
    }
}
