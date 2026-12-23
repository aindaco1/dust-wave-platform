//! Opt-in desktop defaults for GPUI. The consumer owns the root view and its data.
#![forbid(unsafe_code)]

mod progress;
pub use progress::UpdateProgress;

use gpui::{
    App, Context, Div, ElementId, FocusHandle, KeyBinding, Menu, MenuItem, Pixels, QuitMode, Role,
    SharedString, Size, Stateful, TitlebarOptions, Window, WindowBounds, WindowOptions, actions,
    div, prelude::*, px, size,
};
use std::{cell::Cell, process::ExitCode, rc::Rc};

const ROOT_CONTEXT: &str = "DustWaveRoot";

actions!(
    dustwave,
    [
        /// Shared menu and shortcut action. Handle it in a view to intercept quit.
        Quit
    ]
);

mod navigation {
    gpui::actions!(dustwave, [Next, Previous]);
}

/// Settings for the first desktop window. Sizes are in logical pixels.
pub struct Desktop {
    pub title: SharedString,
    pub app_id: String,
    pub size: Size<Pixels>,
    pub minimum_size: Size<Pixels>,
}

impl Desktop {
    /// Use a consumer-owned display name and stable desktop application ID.
    pub fn new(title: impl Into<SharedString>, app_id: impl Into<String>) -> Self {
        Self {
            title: title.into(),
            app_id: app_id.into(),
            size: size(px(960.), px(640.)),
            minimum_size: size(px(480.), px(320.)),
        }
    }

    /// Call once during startup. Installs shortcuts and the app menu, then returns
    /// editable native window options for consumers with their own event loop.
    pub fn configure(&self, cx: &mut App) -> WindowOptions {
        cx.set_app_identity(&self.app_id, &self.title);
        let quit_key = if cx.platform_info().is_mac() {
            "cmd-q"
        } else {
            "ctrl-q"
        };
        cx.bind_keys([
            KeyBinding::new(quit_key, Quit, None),
            KeyBinding::new("tab", navigation::Next, Some(ROOT_CONTEXT)),
            KeyBinding::new("shift-tab", navigation::Previous, Some(ROOT_CONTEXT)),
        ]);
        cx.on_action(|_: &Quit, cx| cx.quit());
        cx.set_menus([Menu::new(self.title.clone())
            .items([MenuItem::action(format!("Quit {}", self.title), Quit)])]);

        let bounds = WindowBounds::centered(None, self.size.max(&self.minimum_size), cx);
        WindowOptions {
            app_id: Some(self.app_id.clone()),
            titlebar: Some(TitlebarOptions {
                title: Some(self.title.clone()),
                ..Default::default()
            }),
            window_bounds: Some(bounds),
            window_min_size: Some(self.minimum_size.min(&bounds.get_bounds().size)),
            ..Default::default()
        }
    }

    /// Start a standalone app on the main thread. If the first window cannot
    /// open, report the error to stderr and request shutdown. Return failure
    /// if the event loop returns without having opened the window.
    pub fn run<V: Render + 'static>(
        self,
        build: impl FnOnce(&mut Window, &mut Context<V>) -> V + 'static,
    ) -> ExitCode {
        let status = Rc::new(Cell::new(ExitCode::FAILURE));
        let opened = status.clone();
        gpui_platform::application()
            .with_quit_mode(QuitMode::LastWindowClosed)
            .run(move |cx| {
                let options = self.configure(cx);
                cx.spawn(async move |cx| {
                    // GPUI otherwise creates an invisible window with no way to close it.
                    #[cfg(target_os = "linux")]
                    if cx.update(|cx| cx.graphical_environment().is_none()) {
                        eprintln!("{} needs a Wayland or X11 session.", self.title);
                        return cx.update(|cx| cx.quit());
                    }
                    let opening = cx.open_window(options, move |window, cx| {
                        let view = cx.new(|cx| build(window, cx));
                        // A window may close on its first frame, before the task resumes.
                        opened.set(ExitCode::SUCCESS);
                        view
                    });
                    match opening.await {
                        Ok(_) => cx.update(|cx| cx.activate(true)),
                        Err(error) => {
                            eprintln!("Could not open {}: {error:#}", self.title);
                            cx.update(|cx| cx.quit());
                        }
                    }
                })
                .detach();
            });
        status.get()
    }
}

/// A full-window main landmark. Focus the supplied handle when constructing
/// the view so Tab and Shift-Tab work before the first pointer interaction.
pub fn root(focus: &FocusHandle) -> Stateful<Div> {
    div()
        .id("main")
        .role(Role::Main)
        .track_focus(focus)
        .key_context(ROOT_CONTEXT)
        .on_action(|_: &navigation::Next, window, cx| window.focus_next(cx))
        .on_action(|_: &navigation::Previous, window, cx| window.focus_prev(cx))
        .size_full()
}

/// A labeled tab stop. Supply a stable ID, a visible focus style, and one
/// click handler for pointer, keyboard and assistive activation.
pub fn button(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Stateful<Div> {
    let label = label.into();
    div()
        .id(id)
        .role(Role::Button)
        .aria_label(label.clone())
        .focusable()
        .tab_stop(true)
        .cursor_pointer()
        .child(gpui::Text::new_inaccessible(label))
}
