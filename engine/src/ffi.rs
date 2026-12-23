//! The functions JavaScript calls. This is the only unsafe code in the engine.
//!
//! JavaScript cannot hold a Rust value, so it gets the address of an engine and passes it back
//! on every call. The compiler cannot check that the address is right, which is why each function
//! is `unsafe` and says what it relies on. The page makes one engine and never frees it.
#![allow(unsafe_code)]

use crate::beat::{INSTRUMENTS, PARTS, ReadError, read};
use crate::clock::Mode;
use crate::engine::{BLOCK, Engine};

/// Larger than the largest beat, which is 805 bytes.
const INPUT: usize = 1024;

/// An engine, and the place where the page writes a beat for it.
pub struct Instance {
    engine: Box<Engine>,
    input: [u8; INPUT],
}

#[unsafe(no_mangle)]
pub extern "C" fn engine_new(sample_rate: f32) -> *mut Instance {
    Box::into_raw(Box::new(Instance {
        engine: Engine::new(sample_rate),
        input: [0; INPUT],
    }))
}

/// Where to write the bytes of a beat before calling `engine_load`.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_input(instance: *mut Instance) -> *mut u8 {
    unsafe { &mut *instance }.input.as_mut_ptr()
}

/// Reads `length` bytes of input. Returns 0 if the beat is fine, 1 if it is damaged, 2 if it is newer.
/// The engine keeps its old beat unless the answer is 0.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_load(instance: *mut Instance, length: u32) -> u32 {
    let instance = unsafe { &mut *instance };
    match read(&instance.input[..(length as usize).min(INPUT)]) {
        Ok(beat) => {
            instance.engine.set_beat(beat);
            0
        }
        Err(ReadError::Damaged) => 1,
        Err(ReadError::Newer) => 2,
    }
}

/// `mode` is 0 to repeat `part`, 1 to repeat the whole order, 2 to play the order once.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_play(instance: *mut Instance, mode: u32, part: u32) {
    let mode = match mode {
        0 => Mode::Loop(part as usize % PARTS),
        1 => Mode::Order,
        _ => Mode::Once,
    };
    unsafe { &mut *instance }.engine.play(mode);
}

/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_stop(instance: *mut Instance) {
    unsafe { &mut *instance }.engine.stop();
}

/// One bit for each instrument to hear, starting with the kick; 0 means all of them.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_solo(instance: *mut Instance, instruments: u32) {
    unsafe { &mut *instance }.engine.solo(instruments);
}

/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_preview(instance: *mut Instance, instrument: u32, pitch: u32) {
    unsafe { &mut *instance }
        .engine
        .preview(instrument as usize % INSTRUMENTS, pitch.min(24) as u8);
}

/// Makes the next `frames` samples, at most 128. Read them at `engine_left` and `engine_right`.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_render(instance: *mut Instance, frames: u32) {
    unsafe { &mut *instance }.engine.render((frames as usize).min(BLOCK));
}

/// # Safety
/// `instance` must come from `engine_new`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_left(instance: *const Instance) -> *const f32 {
    unsafe { &*instance }.engine.left.as_ptr()
}

/// # Safety
/// `instance` must come from `engine_new`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_right(instance: *const Instance) -> *const f32 {
    unsafe { &*instance }.engine.right.as_ptr()
}

/// `step + slot * 256 + part * 65536`, or the largest number when nothing plays.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_position(instance: *const Instance) -> u32 {
    match unsafe { &*instance }.engine.position() {
        Some(position) => position.step as u32 | (position.slot as u32) << 8 | (position.part as u32) << 16,
        None => u32::MAX,
    }
}

/// 1 when nothing plays and the last sound has ended.
///
/// # Safety
/// `instance` must come from `engine_new`, and no other call may be running.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn engine_silent(instance: *const Instance) -> u32 {
    unsafe { &*instance }.engine.is_silent() as u32
}
