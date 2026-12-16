use super::{Display, Gains, Result};
type Matrix = [[f32; 5]; 5];

#[link(name = "Magnification")]
extern "system" {
    fn MagInitialize() -> i32;
    fn MagUninitialize() -> i32;
    fn MagGetFullscreenColorEffect(matrix: *mut Matrix) -> i32;
    fn MagSetFullscreenColorEffect(matrix: *const Matrix) -> i32;
}

struct Screen(Matrix);

pub fn open() -> Result<Box<dyn Display>> {
    let mut original = [[0.; 5]; 5];
    // SAFETY: All Magnification calls run on the same worker thread. The matrices
    // are contiguous arrays of 25 floats as required by MAGCOLOREFFECT.
    unsafe {
        if MagInitialize() == 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        if MagGetFullscreenColorEffect(&mut original) == 0 {
            let err = std::io::Error::last_os_error();
            MagUninitialize();
            return Err(err.into());
        }
    }
    Ok(Box::new(Screen(original)))
}

impl Display for Screen {
    fn apply(&mut self, gains: Gains) -> Result<()> {
        // Scale the saved output columns, preserving the user's existing
        // color transform. Reusing the last frame would compound the dimming.
        let mut matrix = self.0;
        for row in &mut matrix {
            for (value, gain) in row.iter_mut().zip(gains) {
                *value *= gain as f32;
            }
        }
        // SAFETY: The initialized matrix stays live throughout the synchronous call.
        if unsafe { MagSetFullscreenColorEffect(&matrix) } == 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        Ok(())
    }
}
impl Drop for Screen {
    fn drop(&mut self) {
        // SAFETY: Restore while the saved matrix and API session are still live.
        unsafe {
            MagSetFullscreenColorEffect(&self.0);
            MagUninitialize();
        }
    }
}
