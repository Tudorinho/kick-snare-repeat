//! Decides when everything sounds, by counting samples.

use crate::beat::{BASS, Beat, HAT, KEYS, Note, Part, STEPS};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Mode {
    /// Repeat one part.
    Loop(usize),
    /// Play the parts in order, then start again.
    Order,
    /// Play the parts in order and stop.
    Once,
}

/// Something that starts to sound.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Event {
    /// Samples from the start of the block.
    pub at: u32,
    pub instrument: usize,
    pub pitch: u8,
    /// How long a note is held, in samples.
    pub length: u32,
    /// A little louder than the rest.
    pub accent: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Position {
    pub step: u8,
    pub slot: u8,
    pub part: u8,
}

/// Events that are planned but have not sounded yet, earliest first.
struct Queue {
    list: [(u64, Event); Self::SIZE],
    count: usize,
}

impl Queue {
    /// Enough for two steps with every hit and every note a beat can hold.
    const SIZE: usize = 192;

    fn push(&mut self, time: u64, event: Event) {
        if self.count == Self::SIZE {
            return;
        }
        let mut index = self.count;
        while index > 0 && self.list[index - 1].0 > time {
            self.list[index] = self.list[index - 1];
            index -= 1;
        }
        self.list[index] = (time, event);
        self.count += 1;
    }

    /// Hands over everything planned before `end`.
    fn take_until(&mut self, end: u64, mut each: impl FnMut(u64, Event)) {
        let due = self.list[..self.count]
            .iter()
            .take_while(|(time, _)| *time < end)
            .count();
        for (time, event) in &self.list[..due] {
            each(*time, *event);
        }
        self.list.copy_within(due..self.count, 0);
        self.count -= due;
    }
}

pub struct Clock {
    sample_rate: f64,
    now: u64,
    playing: bool,
    mode: Mode,
    /// A mode that waits for the next bar.
    waiting: Option<Mode>,
    /// When the next step begins. Kept as a fraction, so rounding never adds up.
    next_time: f64,
    next_step: usize,
    slot: usize,
    position: Option<Position>,
    queue: Queue,
}

impl Clock {
    pub fn new(sample_rate: f32) -> Self {
        Self {
            sample_rate: sample_rate as f64,
            now: 0,
            playing: false,
            mode: Mode::Order,
            waiting: None,
            next_time: 0.0,
            next_step: 0,
            slot: 0,
            position: None,
            queue: Queue {
                list: [(0, Event::default()); Queue::SIZE],
                count: 0,
            },
        }
    }

    pub fn start(&mut self, mode: Mode) {
        self.stop();
        self.playing = true;
        self.mode = mode;
        self.next_time = self.now as f64;
        self.next_step = 0;
        self.slot = 0;
    }

    /// Switches to another mode when the next bar begins.
    pub fn change(&mut self, mode: Mode) {
        self.waiting = Some(mode);
    }

    pub fn stop(&mut self) {
        self.playing = false;
        self.waiting = None;
        self.position = None;
        self.queue.count = 0;
    }

    pub fn is_playing(&self) -> bool {
        self.playing
    }

    /// The step that is sounding now.
    pub fn position(&self) -> Option<Position> {
        self.position
    }

    /// Moves time forward and reports what starts to sound meanwhile.
    pub fn advance(&mut self, beat: &Beat, frames: u32, sink: &mut impl FnMut(Event)) {
        let start = self.now;
        let end = start + frames as u64;
        while self.playing && (self.next_time.round() as u64) < end {
            self.begin_step(beat);
        }
        self.queue.take_until(end, |time, event| {
            sink(Event {
                at: (time - start) as u32,
                ..event
            })
        });
        self.now = end;
    }

    fn begin_step(&mut self, beat: &Beat) {
        let step = self.next_step;
        if step == 0 && !self.begin_bar(beat) {
            // The queue may still hold the last hits, so it is left alone.
            self.playing = false;
            self.position = None;
            return;
        }
        let part = match self.mode {
            Mode::Loop(part) => part,
            // The order may have become shorter since this bar began.
            Mode::Order | Mode::Once => beat.order()[self.slot.min(beat.order().len() - 1)] as usize,
        };
        self.position = Some(Position {
            step: step as u8,
            slot: self.slot as u8,
            part: part as u8,
        });

        let length = self.sample_rate * 15.0 / beat.bpm as f64;
        self.plan(&beat.parts[part], step, length, beat.swing);
        self.next_time += length;
        self.next_step = (step + 1) % STEPS;
        if self.next_step == 0 && !matches!(self.mode, Mode::Loop(_)) {
            self.slot += 1;
        }
    }

    /// Returns false when there is nothing left to play.
    fn begin_bar(&mut self, beat: &Beat) -> bool {
        if let Some(mode) = self.waiting.take() {
            self.mode = mode;
            self.slot = 0;
        }
        if self.slot >= beat.order().len() {
            self.slot = 0;
            return self.mode != Mode::Once;
        }
        true
    }

    fn plan(&mut self, part: &Part, step: usize, length: f64, swing: u8) {
        let late = if step % 2 == 1 {
            length * swing as f64 / 100.0
        } else {
            0.0
        };
        let start = self.next_time + late;
        let left = length - late;

        for (instrument, hits) in part.hits.iter().enumerate() {
            let count = hits[step];
            for hit in 0..count {
                let time = start + left * hit as f64 / count as f64;
                let accent = instrument == HAT && step.is_multiple_of(4) && hit == 0;
                self.queue.push(
                    time.round() as u64,
                    Event {
                        instrument,
                        accent,
                        ..Event::default()
                    },
                );
            }
        }
        let mut plan_notes = |instrument: usize, notes: &[Note]| {
            for note in notes.iter().filter(|note| note.step as usize == step) {
                let held = (length * note.length as f64 - late).round() as u32;
                let event = Event {
                    instrument,
                    pitch: note.pitch,
                    length: held,
                    ..Event::default()
                };
                self.queue.push(start.round() as u64, event);
            }
        };
        plan_notes(BASS, part.bass.as_slice());
        plan_notes(KEYS, part.keys.as_slice());
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::beat::examples::fixture;
    use crate::beat::{HAT, KICK, SNARE, read};

    const RATE: f32 = 48_000.0;
    /// Samples per step at 120 BPM.
    const STEP: u64 = 6_000;

    fn empty() -> Beat {
        let mut beat = read(&fixture("empty")).unwrap();
        beat.bpm = 120;
        beat
    }

    /// Plays `samples` in blocks and returns (sample, instrument) for everything that sounds.
    fn play(clock: &mut Clock, beat: &Beat, samples: u64, block: u32) -> Vec<(u64, usize)> {
        let mut heard = Vec::new();
        let mut now = 0;
        while now < samples {
            let frames = block.min((samples - now) as u32);
            clock.advance(beat, frames, &mut |event| {
                assert!(event.at < frames);
                heard.push((now + event.at as u64, event.instrument));
            });
            now += frames as u64;
        }
        heard
    }

    fn started(mode: Mode) -> Clock {
        let mut clock = Clock::new(RATE);
        clock.start(mode);
        clock
    }

    #[test]
    fn is_quiet_until_started_and_after_stop() {
        let mut beat = empty();
        beat.parts[0].hits[KICK] = [1; STEPS];
        let mut clock = Clock::new(RATE);
        assert!(play(&mut clock, &beat, STEP * 4, 128).is_empty());
        clock.start(Mode::Loop(0));
        assert_eq!(play(&mut clock, &beat, STEP, 128).len(), 1);
        clock.stop();
        assert!(play(&mut clock, &beat, STEP * 4, 128).is_empty());
        assert!(clock.position().is_none());
    }

    #[test]
    fn hits_land_on_their_samples_and_the_bar_repeats() {
        let mut beat = empty();
        beat.parts[0].hits[KICK][0] = 1;
        beat.parts[0].hits[KICK][4] = 1;
        let heard = play(&mut started(Mode::Loop(0)), &beat, STEP * 17, 128);
        assert_eq!(heard, [(0, KICK), (24_000, KICK), (96_000, KICK)]);
    }

    #[test]
    fn swing_delays_every_second_step() {
        let mut beat = empty();
        beat.swing = 50;
        beat.parts[0].hits[HAT] = [1; STEPS];
        let heard = play(&mut started(Mode::Loop(0)), &beat, STEP * 4, 128);
        let times: Vec<u64> = heard.iter().map(|(time, _)| *time).collect();
        assert_eq!(times, [0, 9_000, 12_000, 21_000]);
    }

    #[test]
    fn several_hits_share_the_step() {
        let mut beat = empty();
        beat.parts[0].hits[HAT][0] = 3;
        assert_eq!(
            play(&mut started(Mode::Loop(0)), &beat, STEP, 128),
            [(0, HAT), (2_000, HAT), (4_000, HAT)]
        );
    }

    #[test]
    fn several_hits_fit_in_what_swing_leaves_of_the_step() {
        let mut beat = empty();
        beat.swing = 50;
        beat.parts[0].hits[HAT][1] = 2;
        assert_eq!(
            play(&mut started(Mode::Loop(0)), &beat, STEP * 2, 128),
            [(9_000, HAT), (10_500, HAT)]
        );
    }

    #[test]
    fn stays_exact_for_a_thousand_bars() {
        let mut beat = empty();
        beat.bpm = 174;
        beat.parts[0].hits[KICK][0] = 1;
        let bar = 48_000.0 * 15.0 / 174.0 * 16.0;
        let heard = play(&mut started(Mode::Loop(0)), &beat, (bar * 1_000.5) as u64, 128);
        assert_eq!(heard.len(), 1_001);
        assert!((heard[1_000].0 as f64 - bar * 1_000.0).abs() <= 1.0);
    }

    #[test]
    fn the_size_of_the_blocks_changes_nothing() {
        let beat = read(&fixture("full")).unwrap();
        let run = |block| play(&mut started(Mode::Order), &beat, 48_000 * 5, block);
        assert_eq!(run(128), run(37));
        assert!(run(128).len() > 500);
    }

    #[test]
    fn a_new_tempo_applies_from_the_next_step() {
        let mut beat = empty();
        beat.parts[0].hits[KICK] = [1; STEPS];
        let mut clock = started(Mode::Loop(0));
        assert_eq!(play(&mut clock, &beat, 1_000, 100), [(0, KICK)]);
        beat.bpm = 60;
        // The step that has begun keeps its length; the one after it is twice as long.
        assert_eq!(play(&mut clock, &beat, 18_000, 100), [(5_000, KICK), (17_000, KICK)]);
    }

    #[test]
    fn another_part_waits_for_the_next_bar() {
        let mut beat = empty();
        beat.parts[0].hits[KICK] = [1; STEPS];
        beat.parts[1].hits[SNARE] = [1; STEPS];
        let mut clock = started(Mode::Loop(0));
        play(&mut clock, &beat, STEP * 3, 100);
        clock.change(Mode::Loop(1));
        let heard = play(&mut clock, &beat, STEP * 15, 100);
        assert_eq!(heard.iter().filter(|(_, instrument)| *instrument == KICK).count(), 13);
        assert_eq!(heard[13], (STEP * 13, SNARE));
    }

    #[test]
    fn the_order_plays_part_by_part_and_starts_again() {
        let beat = read(&fixture("notes")).unwrap(); // A A B A C A B D
        let mut clock = started(Mode::Order);
        let bar = (48_000.0 * 15.0 / 124.0 * 16.0) as u64;
        let mut parts = Vec::new();
        for _ in 0..9 {
            play(&mut clock, &beat, bar / 2, 128);
            let position = clock.position().unwrap();
            parts.push((position.slot, position.part));
            play(&mut clock, &beat, bar / 2, 128);
        }
        assert_eq!(
            parts,
            [(0, 0), (1, 0), (2, 1), (3, 0), (4, 2), (5, 0), (6, 1), (7, 3), (0, 0)]
        );
    }

    #[test]
    fn a_shorter_order_does_not_stop_the_slot_that_plays() {
        let beat = read(&fixture("notes")).unwrap(); // A A B A C A B D
        let mut clock = started(Mode::Order);
        play(&mut clock, &beat, 48_000 * 10, 128);
        assert!(clock.position().unwrap().slot > 3);
        let shorter = read(&fixture("empty")).unwrap(); // A
        play(&mut clock, &shorter, 48_000 * 5, 128);
        assert_eq!(clock.position().unwrap().slot, 0);
    }

    #[test]
    fn once_stops_after_the_last_part() {
        let mut beat = empty();
        beat.parts[0].hits[KICK] = [1; STEPS];
        let mut clock = started(Mode::Once);
        let heard = play(&mut clock, &beat, STEP * 16 - 1, 128);
        assert_eq!(heard.len(), 16);
        assert_eq!(clock.position().unwrap().step, 15);
        assert!(play(&mut clock, &beat, STEP * 2, 128).is_empty());
        assert!(clock.position().is_none());
    }

    #[test]
    fn once_keeps_the_last_hits_when_the_end_is_in_the_same_block() {
        let mut beat = empty();
        beat.parts[0].hits[KICK][15] = 4;
        assert_eq!(
            play(&mut started(Mode::Once), &beat, STEP * 17, STEP as u32 * 17).len(),
            4
        );
    }

    #[test]
    fn notes_carry_their_pitch_and_length() {
        let beat = read(&fixture("notes")).unwrap();
        let mut clock = started(Mode::Loop(1));
        let mut events = Vec::new();
        for _ in 0..700 {
            clock.advance(&beat, 128, &mut |event| events.push(event));
        }
        let step = 48_000.0 * 15.0 / 124.0;
        assert_eq!((events[0].pitch, events[1].pitch), (0, 24));
        assert!((events[1].length as f32 - step * 5.0).abs() < 2.0);
    }

    #[test]
    fn hats_on_the_beat_are_marked() {
        let mut beat = empty();
        beat.parts[0].hits[HAT] = [2; STEPS];
        let mut accents = Vec::new();
        let mut clock = started(Mode::Loop(0));
        clock.advance(&beat, STEP as u32 * 5, &mut |event| accents.push(event.accent));
        assert_eq!(
            accents,
            [true, false, false, false, false, false, false, false, true, false]
        );
    }
}
