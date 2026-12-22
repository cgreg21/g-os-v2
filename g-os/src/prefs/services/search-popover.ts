import Gtk from 'gi://Gtk';

/** A popover with a search field above a view of names (Gtk.StringObject). The view's model must use `filter`. */
export function searchPopover(view: Gtk.Widget, width: number): {popover: Gtk.Popover; filter: Gtk.StringFilter} {
    const filter = new Gtk.StringFilter({
        expression: Gtk.PropertyExpression.new(Gtk.StringObject.$gtype, null, 'string'),
        match_mode: Gtk.StringFilterMatchMode.SUBSTRING,
    });
    const search = new Gtk.SearchEntry({hexpand: true});
    search.connect('search-changed', () => filter.set_search(search.get_text()));
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin_top: 8, margin_bottom: 8,
        margin_start: 8, margin_end: 8});
    box.append(search);
    box.append(new Gtk.ScrolledWindow({width_request: width, min_content_height: 420,
        hscrollbar_policy: Gtk.PolicyType.NEVER, child: view}));
    const popover = new Gtk.Popover({child: box});
    popover.connect('show', () => search.set_text(''));
    return {popover, filter};
}
