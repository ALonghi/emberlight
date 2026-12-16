use chrono::{Local, Timelike};
use emberlight::{
    display::{self, Display},
    filter::{Gains, Settings, CLEAR},
    transition::{latest, step, Step},
};
use std::{
    sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender},
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};

pub struct Engine {
    tx: Sender<Option<Settings>>,
    thread: JoinHandle<()>,
}

impl Engine {
    // Keep native objects on their creation thread. Joining it at exit lets
    // Drop finish restoring the original color tables before Tauri terminates.
    pub fn start(settings: Settings, report: impl Fn(Option<String>) + Send + 'static) -> Self {
        let (tx, rx) = channel();
        let thread = thread::spawn(move || run(rx, settings, report));
        Self { tx, thread }
    }

    pub fn send(&self, settings: Settings) -> Result<(), String> {
        self.tx
            .send(Some(settings))
            .map_err(|_| "Display worker stopped. Restart Emberlight.".into())
    }

    pub fn stop(self) {
        let _ = self.tx.send(None);
        let _ = self.thread.join();
    }
}

fn run(rx: Receiver<Option<Settings>>, mut settings: Settings, report: impl Fn(Option<String>)) {
    let mut screen = None;
    let mut current = CLEAR;
    let mut failed = false;
    let mut last_apply = Instant::now();
    loop {
        let now = Local::now();
        let minute = f64::from(now.num_seconds_from_midnight()) / 60.;
        let target = settings.gains(minute, now.timestamp());
        // Some drivers lose color settings on wake. Reapply occasionally,
        // but never keep taking control after an explicit platform rejection.
        let refresh = last_apply.elapsed() >= Duration::from_secs(30);
        if !failed {
            match step(current, target, refresh) {
                Step::Hold => {}
                Step::Restore => {
                    screen = None;
                    current = CLEAR;
                }
                Step::Apply(next) => match apply(&mut screen, next) {
                    Ok(()) => {
                        current = next;
                        last_apply = Instant::now();
                    }
                    Err(error) => {
                        screen = None;
                        current = CLEAR;
                        failed = true;
                        report(Some(error.to_string()));
                    }
                },
            }
        }
        let delay = if current == target || failed {
            1000
        } else {
            18
        };
        match rx.recv_timeout(Duration::from_millis(delay)) {
            Ok(Some(s)) => {
                match latest(s, rx.try_iter()) {
                    Some(latest) => settings = latest,
                    None => break,
                }
                if failed {
                    report(None);
                    failed = false;
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            _ => break,
        }
    }
}

fn apply(
    screen: &mut Option<Box<dyn Display>>,
    gains: Gains,
) -> Result<(), Box<dyn std::error::Error>> {
    let display = match screen {
        Some(existing) => existing,
        None => screen.insert(display::open()?),
    };
    display.apply(gains)
}
