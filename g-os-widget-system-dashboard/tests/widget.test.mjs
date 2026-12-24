import { testGosWidget } from 'gnome-extension-framework/scripts/package-gos-widget.mjs';

await testGosWidget(new URL('..', import.meta.url));
