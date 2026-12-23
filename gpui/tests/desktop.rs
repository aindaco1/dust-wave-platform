use dustwave_gpui::{Desktop, Quit, button, root};
use gpui::{
    Context, FocusHandle, KeyUpEvent, Keystroke, TestApp, Window, WindowBounds, prelude::*, px,
    size,
};

#[test]
fn settings_reach_the_native_window_and_fit_the_display() {
    let mut app = TestApp::new();
    let mut desktop = Desktop::new("Field Book", "example.field-book");
    desktop.size = size(px(100_000.), px(100_000.));
    let options = app.update(|cx| desktop.configure(cx));
    assert_eq!(options.app_id.as_deref(), Some("example.field-book"));
    let titlebar = options.titlebar.unwrap();
    assert_eq!(titlebar.title.as_deref(), Some("Field Book"));
    assert!(!titlebar.appears_transparent);
    assert!(options.is_resizable);
    let screen = app.read(|cx| cx.primary_display().unwrap().visible_bounds());
    assert_eq!(options.window_bounds, Some(WindowBounds::Windowed(screen)));
    assert!(app.update(|cx| cx.is_action_available(&Quit)));
    assert_eq!(
        app.read(|cx| cx.get_menus().unwrap()[0].name.clone()),
        "Field Book"
    );
}

struct Form {
    focus: FocusHandle,
    chosen: Vec<&'static str>,
}

impl Render for Form {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        root(&self.focus).children(["One", "Two"].map(|label| {
            button(label, label).on_click(cx.listener(move |view, _, _, _| view.chosen.push(label)))
        }))
    }
}

#[test]
fn tab_order_and_keyboard_activation_work_in_both_directions() {
    let mut app = TestApp::new();
    let options = app.update(|cx| Desktop::new("Form", "example.form").configure(cx));
    let mut window = app.open_window_with_options(options, |window, cx| {
        let focus = cx.focus_handle();
        window.focus(&focus, cx);
        Form {
            focus,
            chosen: vec![],
        }
    });
    for key in ["tab", "enter", "tab", "space", "shift-tab", "enter"] {
        window.simulate_keystroke(key);
        window.simulate_event(KeyUpEvent {
            keystroke: Keystroke::parse(key).unwrap(),
        });
        window.draw();
    }
    assert_eq!(
        window.read(|form, _| form.chosen.clone()),
        ["One", "Two", "One"]
    );
}
