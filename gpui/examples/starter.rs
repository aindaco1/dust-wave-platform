#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
#![forbid(unsafe_code)]

use dustwave_gpui::{Desktop, button, root};
use gpui::{
    Context, FocusHandle, FontWeight, Role, Toggled, Window, WindowAppearance, div, prelude::*, px,
    rgb, text,
};

fn desktop() -> Desktop {
    Desktop::new("Studio", env!("CARGO_PKG_NAME"))
}

fn main() -> std::process::ExitCode {
    desktop().run(Settings::new)
}

struct Settings {
    focus: FocusHandle,
    appearance: Option<WindowAppearance>,
}

impl Settings {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        #[cfg(debug_assertions)]
        if std::env::args_os().any(|arg| arg == "--smoke-test") {
            window.on_next_frame(|window, _| {
                println!("Rendered first frame");
                window.remove_window();
            });
        }
        let focus = cx.focus_handle();
        window.focus(&focus, cx);
        Self {
            focus,
            appearance: None,
        }
    }
}

impl Render for Settings {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let dark = matches!(
            self.appearance.unwrap_or_else(|| window.appearance()),
            WindowAppearance::Dark | WindowAppearance::VibrantDark
        );
        let (paper, ink, edge, accent) = if dark {
            (0x1c2024, 0xf6f5f1, 0x464d55, 0x86e2c2)
        } else {
            (0xf8f8f5, 0x192329, 0xd5d9d7, 0x00694e)
        };

        let choices = [
            ("System", None),
            ("Light", Some(WindowAppearance::Light)),
            ("Dark", Some(WindowAppearance::Dark)),
        ];
        root(&self.focus)
            .bg(rgb(paper))
            .text_color(rgb(ink))
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .gap_5()
            .child(
                div()
                    .id("heading")
                    .role(Role::Heading)
                    .aria_level(1)
                    .text_2xl()
                    .font_weight(FontWeight::SEMIBOLD)
                    .child(text!("Appearance")),
            )
            .child(
                div()
                    .id("appearance")
                    .role(Role::Group)
                    .aria_label("Appearance")
                    .flex()
                    .gap_2()
                    .children(choices.map(|(label, choice)| {
                        let selected = self.appearance == choice;
                        button(label, label)
                            .aria_toggled(if selected {
                                Toggled::True
                            } else {
                                Toggled::False
                            })
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(104.))
                            .h(px(44.))
                            .text_sm()
                            .rounded_lg()
                            .border_2()
                            .border_color(rgb(edge))
                            .when(selected, |el| {
                                el.bg(rgb(ink))
                                    .text_color(rgb(paper))
                                    .border_color(rgb(ink))
                            })
                            .hover(|style| style.border_color(rgb(accent)))
                            .focus_visible(|style| style.border_color(rgb(accent)))
                            .on_click(cx.listener(move |view, _, _, cx| {
                                view.appearance = choice;
                                cx.set_window_appearance(choice);
                                cx.notify();
                            }))
                    })),
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use gpui::{KeyUpEvent, Keystroke, TestApp};

    #[test]
    fn choose_dark_then_restore_system_appearance() {
        let mut app = TestApp::new();
        let options = app.update(|cx| desktop().configure(cx));
        let mut window = app.open_window_with_options(options, Settings::new);
        for (keys, expected) in [
            ("tab tab tab", Some(WindowAppearance::Dark)),
            ("shift-tab shift-tab", None),
        ] {
            window.simulate_keystrokes(keys);
            window.simulate_keystroke("enter");
            window.simulate_event(KeyUpEvent {
                keystroke: Keystroke::parse("enter").unwrap(),
            });
            window.draw();
            assert_eq!(window.read(|view, _| view.appearance), expected);
        }
    }
}
