#!/bin/bash
# menuprobe.sh "Accessible name" out-prefix zip
cat > /tmp/mp.js <<JS
const b = find(global.stage, a => a.has_style_class_name?.('g-os-panel-button') && a.accessible_name === '$1')[0];
if (!b) return 'no button';
b.emit('clicked', 1);
const texts = [];
const menus = find(global.stage, a => a.has_style_class_name?.('popup-menu-content') && a.mapped);
for (const m of menus) find(m, a => a instanceof St.Label && a.mapped && a.text).forEach(l => texts.push(l.text));
return texts;
JS
/root/bench.sh /tmp/mp.js "$2" "$3"
