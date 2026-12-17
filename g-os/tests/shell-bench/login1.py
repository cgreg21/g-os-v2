# Minimal org.freedesktop.login1 for running a headless GNOME Shell in a container (test only).
from gi.repository import Gio, GLib
XML = '''<node>
<interface name="org.freedesktop.login1.Manager">
 <method name="GetSession"><arg type="s" direction="in"/><arg type="o" direction="out"/></method>
 <method name="GetSessionByPID"><arg type="u" direction="in"/><arg type="o" direction="out"/></method>
 <method name="ListSessions"><arg type="a(susso)" direction="out"/></method>
 <method name="Inhibit"><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="h" direction="out"/></method>
 <method name="CanSuspend"><arg type="s" direction="out"/></method>
 <method name="CanHibernate"><arg type="s" direction="out"/></method>
 <method name="CanPowerOff"><arg type="s" direction="out"/></method>
 <method name="CanReboot"><arg type="s" direction="out"/></method>
 <method name="CanRebootToBootLoaderMenu"><arg type="s" direction="out"/></method>
 <signal name="PrepareForSleep"><arg type="b"/></signal>
 <property name="PreparingForSleep" type="b" access="read"/>
</interface>
<interface name="org.freedesktop.login1.Session">
 <property name="Id" type="s" access="read"/>
 <property name="Class" type="s" access="read"/>
 <property name="Type" type="s" access="read"/>
 <property name="Active" type="b" access="read"/>
 <property name="LockedHint" type="b" access="read"/>
 <property name="Remote" type="b" access="read"/>
 <property name="State" type="s" access="read"/>
 <method name="SetLockedHint"><arg type="b" direction="in"/></method>
 <method name="SetIdleHint"><arg type="b" direction="in"/></method>
 <signal name="Lock"/><signal name="Unlock"/>
</interface>
<interface name="org.freedesktop.login1.User">
 <property name="Display" type="(so)" access="read"/>
 <property name="Sessions" type="a(so)" access="read"/>
</interface>
</node>'''
node = Gio.DBusNodeInfo.new_for_xml(XML)
S = '/org/freedesktop/login1/session/_31'
def call(conn, sender, path, iface, method, params, inv):
    m = method
    if m in ('GetSession', 'GetSessionByPID'): inv.return_value(GLib.Variant('(o)', (S,)))
    elif m == 'ListSessions': inv.return_value(GLib.Variant('(a(susso))', ([('1', 0, 'root', 'seat0', S)],)))
    elif m.startswith('Can'): inv.return_value(GLib.Variant('(s)', ('no',)))
    elif m == 'Inhibit': inv.return_dbus_error('org.freedesktop.DBus.Error.NotSupported', 'no')
    else: inv.return_value(None)
PROPS = {'PreparingForSleep': GLib.Variant('b', False), 'Id': GLib.Variant('s', '1'), 'Class': GLib.Variant('s', 'user'),
    'Type': GLib.Variant('s', 'wayland'), 'Active': GLib.Variant('b', True), 'LockedHint': GLib.Variant('b', False),
    'Remote': GLib.Variant('b', False), 'State': GLib.Variant('s', 'active'),
    'Display': GLib.Variant('(so)', ('1', S)), 'Sessions': GLib.Variant('a(so)', [('1', S)])}
def prop(conn, sender, path, iface, name): return PROPS.get(name)
def acquired(conn, name):
    conn.register_object('/org/freedesktop/login1', node.interfaces[0], call, prop, None)
    conn.register_object(S, node.interfaces[1], call, prop, None)
    conn.register_object('/org/freedesktop/login1/session/auto', node.interfaces[1], call, prop, None)
    conn.register_object('/org/freedesktop/login1/user/_0', node.interfaces[2], call, prop, None)
    conn.register_object('/org/freedesktop/login1/user/self', node.interfaces[2], call, prop, None)
Gio.bus_own_name(Gio.BusType.SYSTEM, 'org.freedesktop.login1', 0, acquired, None, None)
GLib.MainLoop().run()
