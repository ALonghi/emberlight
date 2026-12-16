use super::{Display, Gains, Result};
use x11rb::{
    connection::Connection,
    protocol::randr::{ConnectionExt, Crtc, GetCrtcGammaReply},
    rust_connection::RustConnection,
};

struct Screens {
    connection: RustConnection,
    originals: Vec<(Crtc, GetCrtcGammaReply)>,
}
pub fn open() -> Result<Box<dyn Display>> {
    let (connection, _) = x11rb::connect(None)?;
    let mut originals = Vec::new();
    for screen in &connection.setup().roots {
        let resources = connection
            .randr_get_screen_resources_current(screen.root)?
            .reply()?;
        // Mirrored outputs share a controller. Capture and restore each ramp once.
        for crtc in resources.crtcs {
            let info = connection
                .randr_get_crtc_info(crtc, resources.config_timestamp)?
                .reply()?;
            if info.outputs.is_empty() {
                continue;
            }
            let table = connection.randr_get_crtc_gamma(crtc)?.reply()?;
            if table.red.len() < 2 {
                return Err("This display does not support RandR gamma control.".into());
            }
            originals.push((crtc, table));
        }
    }
    if originals.is_empty() {
        return Err("No active X11 displays found.".into());
    }
    Ok(Box::new(Screens {
        connection,
        originals,
    }))
}
impl Display for Screens {
    fn apply(&mut self, gains: Gains) -> Result<()> {
        for (id, original) in &self.originals {
            let scale = |values: &[u16], gain: f64| {
                values
                    .iter()
                    .map(|v| (f64::from(*v) * gain).round() as u16)
                    .collect::<Vec<_>>()
            };
            self.connection
                .randr_set_crtc_gamma(
                    *id,
                    &scale(&original.red, gains[0]),
                    &scale(&original.green, gains[1]),
                    &scale(&original.blue, gains[2]),
                )?
                .check()?;
        }
        Ok(())
    }
}
impl Drop for Screens {
    fn drop(&mut self) {
        for (id, original) in &self.originals {
            if let Ok(request) = self.connection.randr_set_crtc_gamma(
                *id,
                &original.red,
                &original.green,
                &original.blue,
            ) {
                let _ = request.check();
            }
        }
    }
}
