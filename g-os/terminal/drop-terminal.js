// The window of the drop-down terminal: `gjs -m drop-terminal.js <width> <height>`. g-os starts it, places it and
// slides it in and out (src/terminal/services/drop-terminal-service.ts); it ends with its shell. Each line of its input is
// its look in JSON: `inset`, the height in pixels to leave free at the top, where the bar covers the window, and `theme`
// (src/common/models/terminal-themes.ts).
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GioUnix from 'gi://GioUnix';
import Gtk from 'gi://Gtk?version=4.0';
import Pango from 'gi://Pango';
import Vte from 'gi://Vte?version=3.91';
import Adw from 'gi://Adw?version=1';

const [width, height] = ARGV.map(Number);
/** GNOME blurs what is behind the window (its strength is a setting of g-os); the background lets it show through,
 * less with the colours of a theme, chosen to be read on its own background. */
const css = ({background, foreground}) => `
window.drop-terminal {
    border-radius: 0 0 12px 12px;
    ${background ? `background-color: alpha(${background}, 0.85); color: ${foreground};` : 'background-color: alpha(@window_bg_color, 0.7);'}
    backdrop-filter: blur(12px);
    box-shadow: 0 6px 28px 4px rgba(0, 0, 0, 0.5);
}
window.drop-terminal vte-terminal { padding: 8px 12px; }`;

const parse = text => {
    const color = new Gdk.RGBA();
    color.parse(text);
    return color;
};

// Without an application id, the Shell names the window after the program: the top bar shows "Terminal".
GLib.set_prgname('Terminal');
const app = new Adw.Application({flags: Gio.ApplicationFlags.NON_UNIQUE});
app.connect('activate', () => {
    const provider = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

    // The background is the one of the window.
    const terminal = new Vte.Terminal({scrollback_lines: 10000, scroll_on_keystroke: true, audible_bell: false, hexpand: true, vexpand: true});
    terminal.set_clear_background(false);
    let theme;
    // The terminal does not paint its background, but needs its colour for the texts in reverse video.
    const recolor = () => terminal.set_colors(theme.foreground ? parse(theme.foreground) : terminal.get_color(),
        parse(theme.background || (Adw.StyleManager.get_default().dark ? '#222226' : '#fafafb')), theme.palette.map(parse));
    terminal.connect('realize', recolor);
    Adw.StyleManager.get_default().connect('notify::dark', recolor);

    const desktop = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    const setFont = () => terminal.set_font(Pango.FontDescription.from_string(desktop.get_string('monospace-font-name')));
    desktop.connect('changed::monospace-font-name', setFont);
    setFont();

    const window = new Gtk.ApplicationWindow({application: app, title: 'Terminal',
        default_width: width || 900, default_height: height || 450, overflow: Gtk.Overflow.HIDDEN});
    window.add_css_class('drop-terminal');
    // GTK only draws a shadow around a window that has its own title bar: this one is empty.
    window.set_titlebar(new Gtk.Box({visible: false}));
    const box = new Gtk.Box();
    box.append(terminal);
    box.append(new Gtk.Scrollbar({orientation: Gtk.Orientation.VERTICAL, adjustment: terminal.vadjustment}));
    window.set_child(box);
    const input = new Gio.DataInputStream({base_stream: new GioUnix.InputStream({fd: 0})});
    const setLook = line => {
        const look = JSON.parse(line);
        box.margin_top = look.inset;
        if (look.theme.id === theme?.id)
            return;
        theme = look.theme;
        provider.load_from_string(css(theme));
        recolor();
    };
    const readLook = () => input.read_line_async(GLib.PRIORITY_DEFAULT, null, (_input, result) => {
        const [line] = input.read_line_finish_utf8(result);
        if (line === null)
            return;
        setLook(line);
        readLook();
    });
    // The first one is already there: the window opens with it.
    setLook(input.read_line_utf8(null)[0]);
    readLook();

    const keys = new Gtk.ShortcutController({propagation_phase: Gtk.PropagationPhase.CAPTURE});
    const shortcut = (trigger, run) => keys.add_shortcut(new Gtk.Shortcut({trigger: Gtk.ShortcutTrigger.parse_string(trigger),
        action: Gtk.CallbackAction.new(() => {
            run();
            return true;
        })}));
    shortcut('<Control><Shift>c', () => terminal.copy_clipboard_format(Vte.Format.TEXT));
    shortcut('<Control><Shift>v', () => terminal.paste_clipboard());
    terminal.add_controller(keys);

    terminal.connect('child-exited', () => window.close());
    terminal.spawn_async(Vte.PtyFlags.DEFAULT, GLib.get_home_dir(), [Vte.get_user_shell() ?? '/bin/sh'], null,
        GLib.SpawnFlags.DEFAULT, null, -1, null, (_terminal, _pid, error) => {
            if (error)
                terminal.feed(`${error.message}\r\n`);
        });
    window.present();
    terminal.grab_focus();
});
app.run([]);
