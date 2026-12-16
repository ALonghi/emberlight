use crate::State;
use chrono::{Local, Timelike};
use emberlight::{
    display,
    filter::{Gains, Settings, CLEAR},
};
use std::{
    sync::mpsc::{channel, RecvTimeoutError, Sender},
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, Manager};

pub struct Engine {
    tx: Sender<Option<Settings>>,
    thread: Option<JoinHandle<()>>,
}

impl Engine {
    pub fn start(app: AppHandle, mut settings: Settings) -> Self {
        let (tx, rx) = channel();
        let thread = thread::spawn(move || {
            let mut screen: Option<Box<dyn display::Display>> = None;
            let mut current = CLEAR;
            let mut failed = false;
            let mut last_apply = Instant::now();
            loop {
                let now = Local::now();
                let minute = now.num_seconds_from_midnight() as f64 / 60.;
                let target = settings.gains(minute, now.timestamp());
                let next = approach(current, target);
                let refresh = next != CLEAR && last_apply.elapsed() > Duration::from_secs(30);
                if !failed && (current != next || refresh) {
                    let result = if next == CLEAR {
                        screen = None;
                        Ok(())
                    } else {
                        if screen.is_none() {
                            match display::open() {
                                Ok(s) => screen = Some(s),
                                Err(e) => {
                                    failed = true;
                                    report(&app, Some(e.to_string()));
                                    continue;
                                }
                            }
                        }
                        screen.as_mut().unwrap().apply(next)
                    };
                    match result {
                        Ok(()) => {
                            current = next;
                            last_apply = Instant::now();
                        }
                        Err(e) => {
                            screen = None;
                            current = CLEAR;
                            failed = true;
                            report(&app, Some(e.to_string()));
                        }
                    }
                }
                let delay = if current == target || failed {
                    1000
                } else {
                    18
                };
                match rx.recv_timeout(Duration::from_millis(delay)) {
                    Ok(Some(s)) => {
                        settings = s;
                        if failed {
                            report(&app, None);
                            failed = false;
                        }
                    }
                    Err(RecvTimeoutError::Timeout) => {}
                    _ => break,
                }
            }
            // Dropping the display on its owning thread restores its original state.
        });
        Self {
            tx,
            thread: Some(thread),
        }
    }
    pub fn send(&self, settings: Settings) -> Result<(), String> {
        self.tx
            .send(Some(settings))
            .map_err(|_| "Display worker stopped. Restart Emberlight.".into())
    }
    pub fn stop(mut self) {
        let _ = self.tx.send(None);
        if let Some(handle) = self.thread.take() {
            let _ = handle.join();
        }
    }
}

fn report(app: &AppHandle, error: Option<String>) {
    *app.state::<State>().error.lock().unwrap() = error.clone();
    let _ = app.emit("display-error", error);
}

fn approach(mut current: Gains, target: Gains) -> Gains {
    for (value, goal) in current.iter_mut().zip(target) {
        let delta = goal - *value;
        *value = if delta.abs() < 0.004 {
            goal
        } else {
            *value + delta * 0.26
        };
    }
    current
}
