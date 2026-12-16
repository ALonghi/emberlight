//! Pure decisions for the display worker. No clock, thread or monitor is needed to test them.
use crate::filter::{Gains, Settings, CLEAR};

#[derive(Debug, PartialEq)]
pub enum Step {
    Hold,
    Restore,
    Apply(Gains),
}

pub fn step(current: Gains, target: Gains, refresh: bool) -> Step {
    if current == target && (!refresh || current == CLEAR) {
        return Step::Hold;
    }
    // Ease abrupt manual changes. Snap the last small step so neutral really
    // releases the display handle, even when floating point steps get tiny.
    let next = std::array::from_fn(|i| {
        let delta = target[i] - current[i];
        if delta.abs() < 0.004 {
            target[i]
        } else {
            current[i] + delta * 0.26
        }
    });
    if next == CLEAR {
        Step::Restore
    } else {
        Step::Apply(next)
    }
}

// Keep only the newest snapshot during a slider drag. Shutdown is terminal,
// so even a sender racing with quit cannot restart the display worker.
pub fn latest(
    first: Settings,
    mut pending: impl Iterator<Item = Option<Settings>>,
) -> Option<Settings> {
    pending.try_fold(first, |_, next| next)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn coalescing_preserves_shutdown() {
        let initial = Settings::default();
        let updates = (20..=100).map(|brightness| {
            Some(Settings {
                brightness,
                ..initial
            })
        });
        assert_eq!(latest(initial, updates.clone()).unwrap().brightness, 100);
        assert_eq!(latest(initial, updates.chain([None, Some(initial)])), None);
    }

    #[test]
    fn neutral_never_acquires_the_display() {
        assert_eq!(step(CLEAR, CLEAR, true), Step::Hold);
        let dim = [0.5; 3];
        assert_eq!(step(dim, dim, false), Step::Hold);
        assert_eq!(step(dim, dim, true), Step::Apply(dim));
    }
    #[test]
    fn return_to_normal_converges_without_overshooting() {
        let mut value = [0.2, 0.1, 0.0];
        for _ in 0..32 {
            match step(value, CLEAR, false) {
                Step::Apply(next) => {
                    assert!(value
                        .iter()
                        .zip(next)
                        .all(|(&old, new)| old <= new && new <= 1.0));
                    value = next;
                }
                Step::Restore => return,
                Step::Hold => panic!("stalled before restore"),
            }
        }
        panic!("never restored");
    }
}
