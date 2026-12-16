use super::{Display, Gains, Result};
use std::{
    io::{Seek, Write},
    os::fd::AsFd,
};
use wayland_client::{
    delegate_noop,
    protocol::{
        wl_output::WlOutput,
        wl_registry::{self, WlRegistry},
    },
    Connection, Dispatch, EventQueue, QueueHandle,
};
use wayland_protocols_hyprland::ctm_control::v1::client::hyprland_ctm_control_manager_v1::{
    self as ctm, HyprlandCtmControlManagerV1 as Ctm,
};
use wayland_protocols_wlr::gamma_control::v1::client::{
    zwlr_gamma_control_manager_v1::ZwlrGammaControlManagerV1 as Manager,
    zwlr_gamma_control_v1::{self as gamma, ZwlrGammaControlV1 as Gamma},
};

#[derive(Default)]
struct State {
    ctm: Option<Ctm>,
    manager: Option<Manager>,
    outputs: Vec<(u32, WlOutput)>,
    tables: Vec<(Gamma, u32)>,
    error: Option<&'static str>,
    ready: bool,
}
delegate_noop!(State: ignore WlOutput);
delegate_noop!(State: ignore Manager);

impl Dispatch<WlRegistry, ()> for State {
    fn event(
        s: &mut Self,
        registry: &WlRegistry,
        event: wl_registry::Event,
        _: &(),
        _: &Connection,
        q: &QueueHandle<Self>,
    ) {
        match event {
            wl_registry::Event::Global {
                name,
                interface,
                version,
            } => match interface.as_str() {
                "wl_output" if s.ready => {
                    s.error = Some("Display configuration changed. Toggle the filter to reconnect.")
                }
                "wl_output" => s.outputs.push((name, registry.bind(name, 1, q, ()))),
                "hyprland_ctm_control_manager_v1" => {
                    s.ctm = Some(registry.bind(name, version.min(2), q, ()))
                }
                "zwlr_gamma_control_manager_v1" => s.manager = Some(registry.bind(name, 1, q, ())),
                _ => {}
            },
            wl_registry::Event::GlobalRemove { name }
                if s.outputs.iter().any(|(id, _)| *id == name) =>
            {
                s.error = Some("Display disconnected. Toggle the filter to reconnect.");
            }
            _ => {}
        }
    }
}
impl Dispatch<Ctm, ()> for State {
    fn event(s: &mut Self, _: &Ctm, _: ctm::Event, _: &(), _: &Connection, _: &QueueHandle<Self>) {
        s.error = Some("Another filter controls Hyprland. Stop it and try again.");
    }
}
impl Dispatch<Gamma, ()> for State {
    fn event(
        s: &mut Self,
        control: &Gamma,
        event: gamma::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        match event {
            gamma::Event::GammaSize { size } if (2..=1_048_576).contains(&size) => {
                s.tables.push((control.clone(), size))
            }
            _ => s.error = Some("Gamma control unavailable. Check for another running filter."),
        }
    }
}

struct Session(EventQueue<State>, State);
impl Session {
    fn sync(&mut self) -> Result<()> {
        self.0.roundtrip(&mut self.1)?;
        if let Some(err) = self.1.error {
            return Err(err.into());
        }
        Ok(())
    }
}

pub fn open() -> Result<Box<dyn Display>> {
    let conn = Connection::connect_to_env()?;
    let mut session = Session(conn.new_event_queue(), State::default());
    let q = session.0.handle();
    conn.display().get_registry(&q, ());
    session.sync()?;
    let s = &mut session.1;
    if s.outputs.is_empty() {
        return Err("No Wayland outputs found.".into());
    }
    s.ready = true;
    // Prefer the compositor matrix so HDR-capable outputs do not need a gamma LUT.
    if s.ctm.is_none() {
        let manager = s.manager.as_ref().ok_or("This Wayland session lacks gamma control. Use Hyprland, a compatible wlroots compositor or X11.")?;
        for (_, output) in &s.outputs {
            manager.get_gamma_control(output, &q, ());
        }
    }
    session.sync()?;
    if session.1.ctm.is_none() && session.1.tables.len() != session.1.outputs.len() {
        return Err("Could not acquire gamma tables for all displays.".into());
    }
    Ok(Box::new(session))
}

impl Display for Session {
    fn apply(&mut self, gains: Gains) -> Result<()> {
        self.sync()?;
        if let Some(ctm) = &self.1.ctm {
            for (_, output) in &self.1.outputs {
                ctm.set_ctm_for_output(
                    output, gains[0], 0., 0., 0., gains[1], 0., 0., 0., gains[2],
                );
            }
            ctm.commit();
        } else {
            for (control, size) in &self.1.tables {
                // The protocol consumes a seekable descriptor with three contiguous
                // native-endian u16 channels. An anonymous file needs no cleanup path.
                let mut file = tempfile::tempfile()?;
                let mut bytes = Vec::with_capacity(*size as usize * 6);
                for gain in gains {
                    for i in 0..*size {
                        let value =
                            (65535. * gain * f64::from(i) / f64::from(size - 1)).round() as u16;
                        bytes.extend(value.to_ne_bytes());
                    }
                }
                file.write_all(&bytes)?;
                file.rewind()?;
                control.set_gamma(file.as_fd());
            }
        }
        self.sync()
    }
}

// The compositor restores its defaults when the corresponding control is released.
impl Drop for Session {
    fn drop(&mut self) {
        for (table, _) in &self.1.tables {
            table.destroy();
        }
        if let Some(ctm) = &self.1.ctm {
            ctm.destroy();
        }
        let _ = self.0.roundtrip(&mut self.1);
    }
}
