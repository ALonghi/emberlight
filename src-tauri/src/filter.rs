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

    // Evaluate against local wall time on every tick, including after sleep and DST changes.
    pub fn gains(&self, minute: f64, now: i64) -> Gains {
        if !self.enabled || self.pause_until > now {
            return CLEAR;
        }
        let mut blend = 1.0;
        if self.scheduled {
            let duration = (self.end as f64 - self.start as f64).rem_euclid(1440.0);
            let elapsed = (minute - self.start as f64).rem_euclid(1440.0);
            if elapsed >= duration {
                return CLEAR;
            }
            let ramp = (self.fade as f64).min(duration / 2.0);
            if ramp > 0.0 {
                blend = (elapsed.min(duration - elapsed) / ramp).min(1.0);
            }
        }
        white_point(self.kelvin).map(|c| 1.0 + blend * (c * self.brightness as f64 / 100.0 - 1.0))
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
    for pair in STOPS.windows(2) {
        let [(a, g, b), (z, h, c)] = [pair[0], pair[1]];
        if k <= z {
            let t = f64::from(k - a) / f64::from(z - a);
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
