// Tray coordinates and the work area share physical pixels. Only the panel
// dimensions and margin need scaling for the monitor that received the click.
pub const WIDTH: u32 = 350;
pub const HEIGHT: u32 = 350;

pub fn placement(
    click: (i32, i32),
    origin: (i32, i32),
    size: (u32, u32),
    scale: f64,
) -> (i32, i32) {
    let px = |value: u32| (value as f64 * scale).round() as i32;
    let margin = px(8);
    let fit = |value: i32, start: i32, extent: u32, panel: u32| {
        let room = (extent as i32 - px(panel)).max(0);
        let inset = margin.min(room / 2);
        value.clamp(start + inset, start + room - inset)
    };
    let (x, y) = click;
    let above = y - px(HEIGHT) - margin;
    (
        fit(x - px(WIDTH) / 2, origin.0, size.0, WIDTH),
        fit(
            if above >= origin.1 { above } else { y + margin },
            origin.1,
            size.1,
            HEIGHT,
        ),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn below_menu_bar_on_retina() {
        assert_eq!(placement((1200, 20), (0, 48), (2400, 1600), 2.), (850, 64));
    }

    #[test]
    fn above_taskbar_on_left_monitor() {
        assert_eq!(
            placement((-20, 1060), (-1920, 0), (1920, 1040), 1.),
            (-358, 682)
        );
    }

    #[test]
    fn tiny_work_area_keeps_header_reachable() {
        assert_eq!(placement((10, 1), (0, 0), (320, 240), 1.), (0, 0));
    }
}
