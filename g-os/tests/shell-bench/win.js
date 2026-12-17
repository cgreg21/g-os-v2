import Gtk from 'gi://Gtk?version=4.0';
const app = new Gtk.Application({application_id: 'org.example.BenchWindow'});
app.connect('activate', () => {
    const win = new Gtk.ApplicationWindow({application: app, title: 'Fenêtre de test', default_width: 640, default_height: 400});
    win.set_child(new Gtk.Label({label: 'Bonjour g-os'}));
    win.present();
});
app.run([]);
