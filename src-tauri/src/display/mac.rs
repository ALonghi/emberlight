use super::{Display, Gains, Result};

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGGetActiveDisplayList(max: u32, ids: *mut u32, count: *mut u32) -> i32;
    fn CGDisplayGammaTableCapacity(id: u32) -> u32;
    fn CGGetDisplayTransferByTable(
        id: u32,
        capacity: u32,
        r: *mut f32,
        g: *mut f32,
        b: *mut f32,
        count: *mut u32,
    ) -> i32;
    fn CGSetDisplayTransferByTable(
        id: u32,
        count: u32,
        r: *const f32,
        g: *const f32,
        b: *const f32,
    ) -> i32;
}
struct Screen(u32, [Vec<f32>; 3]);
struct Screens(Vec<Screen>);

pub fn open() -> Result<Box<dyn Display>> {
    let mut ids = [0; 64];
    let mut count = 0;
    // SAFETY: ids holds exactly the advertised capacity and count is writable.
    if unsafe { CGGetActiveDisplayList(ids.len() as u32, ids.as_mut_ptr(), &mut count) } != 0
        || count == 0
    {
        return Err("Cannot enumerate connected displays.".into());
    }
    let mut screens = Vec::new();
    for &id in &ids[..count as usize] {
        // SAFETY: The ID came from the active display list above.
        let n = unsafe { CGDisplayGammaTableCapacity(id) };
        if n < 2 {
            return Err("This screen has no writable color table.".into());
        }
        let mut table = std::array::from_fn(|_| vec![0.; n as usize]);
        let [r, g, b] = &mut table;
        let mut len = 0;
        // SAFETY: CoreGraphics writes at most n samples into each allocated channel.
        if unsafe {
            CGGetDisplayTransferByTable(
                id,
                n,
                r.as_mut_ptr(),
                g.as_mut_ptr(),
                b.as_mut_ptr(),
                &mut len,
            )
        } != 0
            || len < 2
        {
            return Err("Cannot read the current display calibration.".into());
        }
        for channel in &mut table {
            channel.truncate(len as usize);
        }
        screens.push(Screen(id, table));
    }
    Ok(Box::new(Screens(screens)))
}

impl Screen {
    fn write(&self, [r, g, b]: &[Vec<f32>; 3]) -> Result<()> {
        // SAFETY: All three channels have the same length and live through the call.
        if unsafe {
            CGSetDisplayTransferByTable(self.0, r.len() as u32, r.as_ptr(), g.as_ptr(), b.as_ptr())
        } != 0
        {
            return Err("macOS rejected the display adjustment.".into());
        }
        Ok(())
    }
}
impl Display for Screens {
    fn apply(&mut self, gains: Gains) -> Result<()> {
        for screen in &self.0 {
            let table =
                std::array::from_fn(|i| screen.1[i].iter().map(|v| v * gains[i] as f32).collect());
            screen.write(&table)?;
        }
        Ok(())
    }
}
impl Drop for Screens {
    fn drop(&mut self) {
        for screen in &self.0 {
            let _ = screen.write(&screen.1);
        }
    }
}
