use serde::{Deserialize, Serialize};

pub type Gains = [f64; 3];
pub const CLEAR: Gains = [1.0; 3];

#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub enabled: bool,
    pub kelvin: u16,
    pub brightness: u8,
    pub scheduled: bool,
    pub start: u16,
    pub end: u16,
    pub fade: u16,
    pub pause_until: i64,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            enabled: false,
            kelvin: 3200,
            brightness: 85,
            scheduled: false,
            start: 20 * 60,
            end: 7 * 60,
            fade: 30,
            pause_until: 0,
        }
    }
}

impl Settings {
    pub fn validate(&self) -> Result<(), String> {
        if !(500..=6500).contains(&self.kelvin)
            || !(20..=100).contains(&self.brightness)
            || self.start >= 1440
            || self.end >= 1440
            || self.fade > 120
        {
            return Err("Filter values are out of range.".into());
        }
        if self.start == self.end {
            return Err("Choose different start and end times.".into());
        }
        Ok(())
    }

    // Use wall time for the repeat interval and Unix time for snoozes. A DST
    // change can move a daily start, but a 15-minute pause must last 15 minutes.
    pub fn gains(&self, minute: f64, now: i64) -> Gains {
        if !self.enabled || self.pause_until > now {
            return CLEAR;
        }
        let blend = self.strength(minute);
        let brightness = f64::from(self.brightness) / 100.0;
        white_point(self.kelvin).map(|c| 1.0 + blend * (c * brightness - 1.0))
    }

    fn strength(&self, minute: f64) -> f64 {
        if !self.scheduled {
            return 1.0;
        }
        // Measuring from the start on a 24-hour circle handles midnight
        // without a second set of comparisons for overnight schedules.
        let elapsed = |time: f64| (time - f64::from(self.start)).rem_euclid(1440.0);
        let duration = elapsed(f64::from(self.end));
        let position = elapsed(minute);
        if position >= duration {
            return 0.0;
        }
        if self.fade == 0 {
            return 1.0;
        }
        // Short windows should still reach the selected color at their midpoint.
        let ramp = f64::from(self.fade).min(duration / 2.0);
        (position.min(duration - position) / ramp).min(1.0)
    }
}

// Approximate white points in display RGB. Interpolate to a neutral 6500 K
// so that turning warmth all the way down preserves the saved calibration.
fn white_point(k: u16) -> Gains {
    const STOPS: [(u16, f64, f64); 8] = [
        (500, 0., 0.),
        (1000, 0.27, 0.),
        (2000, 0.54, 0.05),
        (3000, 0.70, 0.43),
        (4000, 0.81, 0.65),
        (5000, 0.90, 0.81),
        (6000, 0.97, 0.94),
        (6500, 1., 1.),
    ];
    for &[(a, g, b), (z, h, c)] in STOPS.array_windows::<2>() {
        if k <= z {
            let t = f64::from(k.saturating_sub(a)) / f64::from(z - a);
            return [1., g + t * (h - g), b + t * (c - b)];
        }
    }
    CLEAR
}

#[cfg(test)]
mod tests {
    use super::*;
    fn night() -> Settings {
        Settings {
            enabled: true,
            scheduled: true,
            kelvin: 500,
            brightness: 80,
            ..Settings::default()
        }
    }
    #[test]
    fn overnight_fades_at_both_edges() {
        let s = night();
        assert_eq!(s.gains(1200., 1), CLEAR);
        assert_eq!(s.gains(1215., 1), [0.9, 0.5, 0.5]);
        assert_eq!(s.gains(0., 1), [0.8, 0., 0.]);
        assert_eq!(s.gains(405., 1), [0.9, 0.5, 0.5]);
        assert_eq!(s.gains(420., 1), CLEAR);
        assert_eq!(s.gains(900., 1), CLEAR);
    }
    #[test]
    fn short_windows_reach_full_strength() {
        let s = Settings {
            start: 100,
            end: 110,
            ..night()
        };
        assert_eq!(s.gains(105., 1), [0.8, 0., 0.]);
        assert_eq!(s.gains(99., 1), CLEAR);
    }
    #[test]
    fn pause_and_zero_fade() {
        let s = Settings {
            pause_until: 10,
            fade: 0,
            ..night()
        };
        assert_eq!(s.gains(1200., 9), CLEAR);
        assert_eq!(s.gains(1200., 10), [0.8, 0., 0.]);
        assert_eq!(Settings::default().gains(0., 1), CLEAR);
    }
    #[test]
    fn valid_output_and_limits() {
        assert!(Settings {
            brightness: 0,
            ..night()
        }
        .validate()
        .is_err());
        assert!(Settings {
            end: 1200,
            ..night()
        }
        .validate()
        .is_err());
        assert_eq!(white_point(6500), CLEAR);
        for k in 500..6500 {
            for (a, b) in white_point(k).iter().zip(white_point(k + 1)) {
                assert!(*a >= 0. && *a <= b && b <= 1.);
            }
        }
    }
}
