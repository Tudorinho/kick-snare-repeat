//! Puts the clock, the voices and the mixer together.

use crate::beat::{BASS, Beat, HAT, INSTRUMENTS, KEYS, KICK, PERC, SNARE};
use crate::clock::{Clock, Event, Mode, Position};
use crate::voices::bass::Bass;
use crate::voices::drums::{Hat, Kick, Perc, Snare};
use crate::voices::keys::Keys;

/// The browser asks for sound in blocks of this many samples.
pub const BLOCK: usize = 128;

/// How loud each instrument is at full volume, so that they sit well together.
const LEVEL: [f32; INSTRUMENTS] = [1.1, 0.9, 0.55, 0.6, 0.85, 0.42];
/// Where each instrument sits, from -1 (left) to 1 (right).
const PLACE: [f32; INSTRUMENTS] = [0.0, 0.0, 0.0, 0.3, 0.0, -0.15];

pub struct Engine {
    pub left: [f32; BLOCK],
    pub right: [f32; BLOCK],
    rate: f32,
    beat: Beat,
    clock: Clock,
    /// What starts to sound in the block being made.
    events: [Event; Self::EVENTS],
    /// One bit for each instrument to hear; 0 means all of them.
    solo: u32,
    /// Volumes on their way to where the beat wants them, since a sudden change clicks.
    volume: [f32; INSTRUMENTS],
    kick: Kick,
    snare: Snare,
    hat: Hat,
    perc: Perc,
    bass: Bass,
    keys: Keys,
}

impl Engine {
    const EVENTS: usize = 192;

    pub fn new(rate: f32) -> Box<Self> {
        Box::new(Self {
            left: [0.0; BLOCK],
            right: [0.0; BLOCK],
            rate,
            beat: Beat::EMPTY,
            clock: Clock::new(rate),
            events: [Event::default(); Self::EVENTS],
            solo: 0,
            volume: [0.0; INSTRUMENTS],
            kick: Kick::new(rate),
            snare: Snare::new(rate),
            hat: Hat::new(rate),
            perc: Perc::new(rate),
            bass: Bass::new(rate),
            keys: Keys::new(rate),
        })
    }

    pub fn set_beat(&mut self, beat: Beat) {
        self.beat = beat;
        if self.is_silent() {
            self.volume = self.wanted_volume();
        }
    }

    /// Starts from the first step, or switches at the next bar if it is already playing.
    pub fn play(&mut self, mode: Mode) {
        if self.clock.is_playing() {
            self.clock.change(mode)
        } else {
            self.clock.start(mode)
        }
    }

    /// Nothing new starts, held notes are let go, and drums ring out.
    pub fn stop(&mut self) {
        self.clock.stop();
        self.bass.let_go();
        self.keys.let_go();
    }

    pub fn solo(&mut self, instruments: u32) {
        self.solo = instruments;
    }

    pub fn position(&self) -> Option<Position> {
        self.clock.position()
    }

    pub fn is_silent(&self) -> bool {
        !self.clock.is_playing()
            && !self.kick.is_active()
            && !self.snare.is_active()
            && !self.hat.is_active()
            && !self.perc.is_active()
            && !self.bass.is_active()
            && !self.keys.is_active()
    }

    /// Plays one sound right away.
    pub fn preview(&mut self, instrument: usize, pitch: u8) {
        let length = (self.rate * 0.3) as u32;
        self.strike(Event {
            instrument,
            pitch,
            length,
            ..Event::default()
        });
    }

    /// Fills `left` and `right` with the next `frames` samples.
    pub fn render(&mut self, frames: usize) {
        let frames = frames.min(BLOCK);
        let mut count = 0;
        let events = &mut self.events;
        self.clock.advance(&self.beat, frames as u32, &mut |event| {
            if count < events.len() {
                events[count] = event;
                count += 1;
            }
        });

        let wanted = self.wanted_volume();
        // Reaches the wanted volume in about 10 ms.
        let step = 1.0 - (-1.0 / (0.003 * self.rate)).exp();
        let mut next = 0;
        for i in 0..frames {
            while next < count && self.events[next].at as usize == i {
                let event = self.events[next];
                if self.solo == 0 || self.solo >> event.instrument & 1 == 1 {
                    self.strike(event);
                }
                next += 1;
            }
            let voices = self.voices();
            let (mut left, mut right) = (0.0, 0.0);
            for instrument in 0..INSTRUMENTS {
                self.volume[instrument] += (wanted[instrument] - self.volume[instrument]) * step;
                let sample = voices[instrument] * self.volume[instrument];
                left += sample * (1.0 - PLACE[instrument].max(0.0));
                right += sample * (1.0 + PLACE[instrument].min(0.0));
            }
            // `tanh` bends the loudest peaks, so the sum can never go past 1.
            self.left[i] = left.tanh();
            self.right[i] = right.tanh();
        }
    }

    fn strike(&mut self, event: Event) {
        let sound = &self.beat.sounds[event.instrument];
        match event.instrument {
            KICK => self.kick.strike(sound),
            SNARE => self.snare.strike(sound),
            HAT => self.hat.strike(sound, event.accent),
            PERC => self.perc.strike(sound),
            BASS => self.bass.strike(sound, self.frequency(0, event.pitch), event.length),
            KEYS => self
                .keys
                .strike(sound, event.pitch, self.frequency(24, event.pitch), event.length),
            _ => {}
        }
    }

    /// The next sample of every instrument. Those that are silent cost nothing.
    fn voices(&mut self) -> [f32; INSTRUMENTS] {
        [
            if self.kick.is_active() { self.kick.next() } else { 0.0 },
            if self.snare.is_active() { self.snare.next() } else { 0.0 },
            if self.hat.is_active() { self.hat.next() } else { 0.0 },
            if self.perc.is_active() { self.perc.next() } else { 0.0 },
            if self.bass.is_active() { self.bass.next() } else { 0.0 },
            if self.keys.is_active() { self.keys.next() } else { 0.0 },
        ]
    }

    fn wanted_volume(&self) -> [f32; INSTRUMENTS] {
        std::array::from_fn(|instrument| {
            let sound = &self.beat.sounds[instrument];
            // Squared, because loudness is not heard evenly.
            let volume = (sound.volume as f32 / 15.0).powi(2);
            if sound.muted { 0.0 } else { volume * LEVEL[instrument] }
        })
    }

    /// The lowest bass root is E, because small speakers lose anything deeper.
    fn frequency(&self, above_bass: u8, pitch: u8) -> f32 {
        let root = 28 + (self.beat.root + 8) % 12;
        440.0 * ((root + above_bass + pitch) as f32 / 12.0 - 69.0 / 12.0).exp2()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::beat::examples::fixture;
    use crate::beat::{BASS, HAT, KEYS, KICK, MODELS, PERC, SNARE, Sound, read};

    const RATE: f32 = 48_000.0;
    const SECOND: usize = 48_000;

    fn normal(model: u8) -> Sound {
        Sound {
            model,
            volume: 12,
            muted: false,
            tone: 8,
            length: 8,
            colour: 8,
        }
    }

    fn quiet_beat() -> Beat {
        let mut beat = read(&fixture("empty")).unwrap();
        beat.bpm = 120;
        beat
    }

    fn engine_with(beat: &Beat) -> Box<Engine> {
        let mut engine = Engine::new(RATE);
        engine.set_beat(*beat);
        engine
    }

    fn render(engine: &mut Engine, samples: usize) -> Vec<f32> {
        let mut heard = Vec::with_capacity(samples);
        while heard.len() < samples {
            let frames = (samples - heard.len()).min(BLOCK);
            engine.render(frames);
            for i in 0..frames {
                heard.push(if engine.left[i].abs() > engine.right[i].abs() {
                    engine.left[i]
                } else {
                    engine.right[i]
                });
            }
        }
        heard
    }

    fn peak(samples: &[f32]) -> f32 {
        samples.iter().fold(0.0, |peak: f32, sample| peak.max(sample.abs()))
    }

    #[test]
    fn is_silent_before_play() {
        let mut engine = engine_with(&read(&fixture("full")).unwrap());
        assert_eq!(peak(&render(&mut engine, SECOND)), 0.0);
        assert!(engine.is_silent());
    }

    #[test]
    fn every_sound_is_heard_never_too_loud_and_ends() {
        for instrument in 0..INSTRUMENTS {
            for model in 0..MODELS[instrument] {
                for corner in 0..8 {
                    let end = |bit: u8| if corner >> bit & 1 == 1 { 15 } else { 0 };
                    let sound = Sound {
                        tone: end(0),
                        length: end(1),
                        colour: end(2),
                        volume: 15,
                        model,
                        muted: false,
                    };
                    let mut beat = quiet_beat();
                    beat.sounds[instrument] = sound;
                    let mut engine = engine_with(&beat);
                    engine.preview(instrument, 12);
                    let samples = render(&mut engine, SECOND * 7);
                    let name = format!("instrument {instrument}, {sound:?}");
                    assert!(
                        samples.iter().all(|sample| sample.is_finite() && sample.abs() <= 1.0),
                        "{name}"
                    );
                    assert!(peak(&samples) > 0.1, "{name} is too quiet: {}", peak(&samples));
                    assert!(engine.is_silent(), "{name} never ends");
                }
            }
        }
    }

    #[test]
    fn the_loudest_beat_stays_within_full_volume() {
        let mut beat = read(&fixture("full")).unwrap();
        beat.sounds = [Sound {
            volume: 15,
            colour: 15,
            ..normal(0)
        }; INSTRUMENTS];
        let mut engine = engine_with(&beat);
        engine.play(Mode::Order);
        let samples = render(&mut engine, SECOND * 4);
        assert!(peak(&samples) <= 1.0 && peak(&samples) > 0.8);
    }

    #[test]
    fn striking_again_does_not_click() {
        for instrument in [KICK, BASS, KEYS] {
            for model in 0..MODELS[instrument] {
                let mut beat = quiet_beat();
                beat.sounds[instrument] = Sound {
                    volume: 15,
                    ..normal(model)
                };
                let mut engine = engine_with(&beat);
                engine.preview(instrument, 0);
                let mut samples = Vec::new();
                for pause in [1_111, 2_345, 777, 5_003] {
                    samples.extend(render(&mut engine, pause));
                    engine.preview(instrument, 0);
                }
                let jump = samples
                    .windows(2)
                    .map(|pair| (pair[1] - pair[0]).abs())
                    .fold(0.0, f32::max);
                assert!(jump < 0.3, "instrument {instrument}, model {model} jumps by {jump}");
            }
        }
    }

    /// How often the wave crosses zero upwards, which is its frequency when it is simple.
    fn frequency(samples: &[f32]) -> f32 {
        let crossings = samples
            .windows(2)
            .filter(|pair| pair[0] <= 0.0 && pair[1] > 0.0)
            .count();
        crossings as f32 * RATE / samples.len() as f32
    }

    #[test]
    fn bass_slides_between_overlapping_notes_only() {
        let second_note = |engine: &mut Engine, first_length: u32| {
            engine.strike(Event {
                instrument: BASS,
                pitch: 0,
                length: first_length,
                ..Event::default()
            });
            render(engine, 12_000);
            engine.strike(Event {
                instrument: BASS,
                pitch: 24,
                length: 24_000,
                ..Event::default()
            });
            render(engine, 960); // the first fiftieth of a second
            frequency(&render(engine, 960))
        };
        let mut beat = quiet_beat();
        beat.sounds[BASS] = Sound {
            tone: 0,
            colour: 0,
            length: 15,
            ..normal(1)
        };
        let slid = second_note(&mut engine_with(&beat), 24_000);
        let apart = second_note(&mut engine_with(&beat), 6_000);
        assert!(slid < apart * 0.8, "slid {slid}, apart {apart}");
    }

    #[test]
    fn four_keys_sound_together_and_a_fifth_replaces_the_oldest() {
        let mut engine = engine_with(&quiet_beat());
        for pitch in [0, 3, 7, 10, 12] {
            engine.strike(Event {
                instrument: KEYS,
                pitch,
                length: 48_000,
                ..Event::default()
            });
            render(&mut engine, 500);
        }
        assert_eq!(engine.keys.held(), [3, 7, 10, 12]);
    }

    #[test]
    fn a_held_key_is_not_cut_off_by_others_that_are_fading_out() {
        let mut beat = quiet_beat();
        beat.sounds[KEYS] = normal(3);
        let mut engine = engine_with(&beat);
        engine.strike(Event {
            instrument: KEYS,
            pitch: 0,
            length: 96_000,
            ..Event::default()
        });
        for pitch in [3, 7, 10, 12, 14, 15] {
            engine.strike(Event {
                instrument: KEYS,
                pitch,
                length: 1_000,
                ..Event::default()
            });
            render(&mut engine, 6_000);
        }
        assert!(engine.keys.held().contains(&0));
    }

    #[test]
    fn stop_lets_go_of_long_notes() {
        let mut engine = engine_with(&read(&fixture("notes")).unwrap());
        engine.play(Mode::Loop(1)); // a bass note of a whole bar
        render(&mut engine, SECOND / 2);
        engine.strike(Event {
            instrument: KEYS,
            pitch: 7,
            length: 96_000,
            ..Event::default()
        });
        render(&mut engine, 5_000);
        engine.stop();
        render(&mut engine, SECOND / 2);
        assert!(engine.is_silent());
    }

    #[test]
    fn the_same_beat_always_sounds_the_same() {
        let run = || {
            let mut engine = engine_with(&read(&fixture("full")).unwrap());
            engine.play(Mode::Order);
            render(&mut engine, SECOND * 2)
        };
        assert!(run() == run());
    }

    #[test]
    fn solo_and_mute_leave_an_instrument_out() {
        let mut beat = quiet_beat();
        beat.parts[0].hits[KICK] = [1; 16];
        let heard = |beat: &Beat, solo: u32| {
            let mut engine = engine_with(beat);
            engine.solo(solo);
            engine.play(Mode::Loop(0));
            peak(&render(&mut engine, SECOND))
        };
        assert!(heard(&beat, 0) > 0.3);
        assert!(heard(&beat, 1 << KICK) > 0.3);
        assert_eq!(heard(&beat, 1 << SNARE | 1 << PERC), 0.0);
        beat.sounds[KICK].muted = true;
        assert_eq!(heard(&beat, 0), 0.0);
    }

    #[test]
    fn stop_lets_the_last_sound_ring_out() {
        let mut beat = quiet_beat();
        beat.parts[0].hits[KICK] = [1; 16];
        let mut engine = engine_with(&beat);
        engine.play(Mode::Loop(0));
        render(&mut engine, 100);
        engine.stop();
        assert!(!engine.is_silent());
        render(&mut engine, SECOND * 3);
        assert!(engine.is_silent());
    }

    #[test]
    fn hats_on_the_beat_are_louder() {
        let mut beat = quiet_beat();
        beat.parts[0].hits[HAT] = [1; 16];
        let mut engine = engine_with(&beat);
        engine.play(Mode::Loop(0));
        let samples = render(&mut engine, 6_000 * 16);
        let energy = |step: usize| {
            samples[step * 6_000..(step + 1) * 6_000]
                .iter()
                .map(|s| s * s)
                .sum::<f32>()
        };
        let on: f32 = [0, 4, 8, 12].map(energy).iter().sum();
        let off: f32 = [2, 6, 10, 14].map(energy).iter().sum();
        assert!(on > off * 1.15, "on {on}, off {off}");
    }

    #[test]
    #[cfg_attr(debug_assertions, ignore = "speed only means something in a release build")]
    fn is_much_faster_than_the_music() {
        let mut engine = engine_with(&read(&fixture("full")).unwrap());
        engine.play(Mode::Order);
        let started = std::time::Instant::now();
        render(&mut engine, SECOND * 20);
        assert!(started.elapsed().as_secs_f32() < 1.0, "{:?}", started.elapsed());
    }
}
