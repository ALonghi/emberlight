use crate::filter::Gains;
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

// A backend owns the pre-filter display state for one activation.
// Dropping it releases control, also on a failed or partial update.
pub trait Display {
    fn apply(&mut self, gains: Gains) -> Result<()>;
}

#[cfg(target_os = "macos")]
mod mac;
#[cfg(target_os = "linux")]
mod wayland;
#[cfg(windows)]
mod windows;
#[cfg(target_os = "linux")]
mod x11;

pub fn open() -> Result<Box<dyn Display>> {
    #[cfg(target_os = "linux")]
    if std::env::var_os("WAYLAND_DISPLAY").is_some() {
        wayland::open()
    } else {
        x11::open()
    }
    #[cfg(target_os = "macos")]
    {
        mac::open()
    }
    #[cfg(windows)]
    {
        windows::open()
    }
}
