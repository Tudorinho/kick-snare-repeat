//! The small parts every voice is built from.

use std::f32::consts::{PI, TAU};

/// How long a held note takes to end after Stop.
pub const LET_GO_SECONDS: f32 = 0.3;

/// Turns a knob, 0 to 15, into a value between two ends.
pub fn knob(value: u8, low: f32, high: f32) -> f32 {
    low + (high - low) * value as f32 / 15.0
}

/// A level that starts at 1 and falls away, quickly at first.
#[derive(Clone, Copy, Default)]
pub struct Decay {
    level: f32,
    factor: f32,
}

impl Decay {
    /// Below this nobody can hear it.
    const SILENCE: f32 = 0.0001;

    /// `seconds` is the time it takes to fall by 60 dB, to a thousandth.
    pub fn start(&mut self, seconds: f32, rate: f32) {
        self.level = 1.0;
        self.factor = 0.001_f32.powf(1.0 / (seconds * rate));
    }

    pub fn next(&mut self) -> f32 {
        self.level *= self.factor;
        if self.level < Self::SILENCE {
            self.level = 0.0;
        }
        self.level
    }

    pub fn is_active(&self) -> bool {
        self.level > 0.0
    }
}

/// Carries on from the last sample when a sound is cut short, because a sudden jump is heard as a click.
#[derive(Clone, Copy, Default)]
pub struct Fade {
    from: f32,
    decay: Decay,
}

impl Fade {
    const SECONDS: f32 = 0.012;

    pub fn start(&mut self, from: f32, rate: f32) {
        self.from = from;
        self.decay.start(Self::SECONDS, rate);
    }

    pub fn next(&mut self) -> f32 {
        self.from * self.decay.next()
    }
}

/// Random numbers between -1 and 1 that are the same on every run.
pub struct Noise(u32);

impl Noise {
    pub fn new(seed: u32) -> Self {
        Self(seed)
    }

    pub fn next(&mut self) -> f32 {
        // Marsaglia's xorshift: three shifts are enough to sound random.
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0 as i32 as f32 / i32::MAX as f32
    }
}

/// How far a wave is through its cycle, from 0 to 1.
#[derive(Clone, Copy, Default)]
pub struct Phase(f32);

impl Phase {
    pub fn reset(&mut self) {
        self.0 = 0.0;
    }

    /// Returns where the wave is, then moves it on.
    fn step(&mut self, frequency: f32, rate: f32) -> f32 {
        let now = self.0;
        self.0 = (now + frequency / rate).fract();
        now
    }

    pub fn sine(&mut self, frequency: f32, rate: f32) -> f32 {
        self.bent_sine(frequency, 0.0, rate)
    }

    /// A sine pushed forward by `bend`, in radians. Bending it with another sine gives bells and pianos.
    pub fn bent_sine(&mut self, frequency: f32, bend: f32, rate: f32) -> f32 {
        (self.step(frequency, rate) * TAU + bend).sin()
    }

    pub fn square(&mut self, frequency: f32, rate: f32) -> f32 {
        if self.step(frequency, rate) < 0.5 { 1.0 } else { -1.0 }
    }

    /// A saw wave with its sharp edge rounded, so that high notes do not whistle.
    pub fn saw(&mut self, frequency: f32, rate: f32) -> f32 {
        let step = frequency / rate;
        let now = self.step(frequency, rate);
        let edge = if now < step {
            let distance = now / step;
            2.0 * distance - distance * distance - 1.0
        } else if now > 1.0 - step {
            let distance = (now - 1.0) / step;
            distance * distance + 2.0 * distance + 1.0
        } else {
            0.0
        };
        2.0 * now - 1.0 - edge
    }
}

/// What a filter lets through on each side of its cutoff.
#[derive(Clone, Copy)]
pub struct Bands {
    pub low: f32,
    pub band: f32,
    pub high: f32,
}

/// Andrew Simper's state variable filter. It stays stable while the cutoff moves.
#[derive(Clone, Copy, Default)]
pub struct Filter {
    memory: [f32; 2],
    damping: f32,
    gains: [f32; 3],
}

impl Filter {
    pub fn set(&mut self, cutoff: f32, sharpness: f32, rate: f32) {
        let g = (PI * (cutoff / rate).min(0.45)).tan();
        self.damping = 1.0 / sharpness;
        let first = 1.0 / (1.0 + g * (g + self.damping));
        self.gains = [first, g * first, g * g * first];
    }

    pub fn next(&mut self, input: f32) -> Bands {
        let [a, b, c] = self.gains;
        let rest = input - self.memory[1];
        let band = a * self.memory[0] + b * rest;
        let low = self.memory[1] + b * self.memory[0] + c * rest;
        self.memory = [2.0 * band - self.memory[0], 2.0 * low - self.memory[1]];
        Bands {
            low,
            band: band * self.damping,
            high: input - band * self.damping - low,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f32 = 48_000.0;

    #[test]
    fn knobs_cover_their_range() {
        assert_eq!(knob(0, 100.0, 400.0), 100.0);
        assert_eq!(knob(15, 100.0, 400.0), 400.0);
        assert!(knob(8, 100.0, 400.0) > knob(7, 100.0, 400.0));
    }

    #[test]
    fn decay_falls_by_sixty_decibels_in_its_time() {
        let mut decay = Decay::default();
        decay.start(0.5, RATE);
        let level = (0..24_000).map(|_| decay.next()).last().unwrap();
        assert!((0.0009..0.0011).contains(&level), "{level}");
    }

    #[test]
    fn noise_is_even_and_repeatable() {
        let (mut one, mut two) = (Noise::new(1), Noise::new(1));
        let samples: Vec<f32> = (0..10_000).map(|_| one.next()).collect();
        assert!(
            samples
                .iter()
                .all(|sample| *sample == two.next() && sample.abs() <= 1.0)
        );
        assert!((samples.iter().sum::<f32>() / 10_000.0).abs() < 0.03);
    }

    /// The loudest sample of a sine after it has passed through one side of the filter.
    fn through(cutoff: f32, frequency: f32, side: fn(Bands) -> f32) -> f32 {
        let mut filter = Filter::default();
        filter.set(cutoff, 0.7, RATE);
        let mut wave = Phase::default();
        let samples: Vec<f32> = (0..9_600)
            .map(|_| side(filter.next(wave.sine(frequency, RATE))))
            .collect();
        samples[4_800..]
            .iter()
            .fold(0.0, |peak: f32, sample| peak.max(sample.abs()))
    }

    #[test]
    fn filters_keep_one_side_and_remove_the_other() {
        assert!(through(1_000.0, 100.0, |bands| bands.low) > 0.95);
        assert!(through(1_000.0, 10_000.0, |bands| bands.low) < 0.05);
        assert!(through(1_000.0, 100.0, |bands| bands.high) < 0.05);
        assert!(through(1_000.0, 10_000.0, |bands| bands.high) > 0.95);
    }

    #[test]
    fn a_filter_above_the_limit_of_hearing_stays_stable() {
        assert!(through(90_000.0, 440.0, |bands| bands.low).is_finite());
    }

    #[test]
    fn a_fade_carries_on_from_the_last_sample() {
        let mut fade = Fade::default();
        fade.start(0.8, RATE);
        let first = fade.next();
        assert!(first > 0.75 && first <= 0.8);
        assert!((0..1_000).map(|_| fade.next()).last().unwrap() < 0.001);
    }
}
