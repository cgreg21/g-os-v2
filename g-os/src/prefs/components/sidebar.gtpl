<AdwNavigationSplitView [minSidebarWidth]="200" [maxSidebarWidth]="240">
  <AdwNavigationPage slot="sidebar" title="Réglages">
    <AdwToolbarView>
      <AdwHeaderBar slot="top" />
      <Flex direction="column" gap="8" [marginStart]="8" [marginEnd]="8" [marginTop]="6">
        <GtkSearchEntry #search placeholder-text="Rechercher" (textChange)="searched.emit($event)" (stopSearch)="clearSearch()" />
        <GtkScrolledWindow [vexpand]="true" [hscrollbarPolicy]="2">
          <GtkListBox #list class="navigation-sidebar g-os-pref-sidebar" (rowSelected)="$event && selected.emit($event.get_index())">
            @for (page of pages(); track page.name) {
              <GtkListBoxRow>
                <Flex gap="10" [marginStart]="8" [marginEnd]="8" [marginTop]="5" [marginBottom]="5">
                  <GtkBox [halign]="3" [valign]="3" [class]="'g-os-pref-tile g-os-pref-tile-' + page.name">
                    <GtkImage [iconName]="page.icon" [pixelSize]="14" [marginStart]="5" [marginEnd]="5" [marginTop]="5" [marginBottom]="5" />
                  </GtkBox>
                  <GtkLabel [label]="page.title" [xalign]="0" [hexpand]="true" />
                </Flex>
              </GtkListBoxRow>
            }
          </GtkListBox>
        </GtkScrolledWindow>
      </Flex>
    </AdwToolbarView>
  </AdwNavigationPage>
  <AdwNavigationPage [title]="searching.get() ? 'Recherche' : page().title">
    <AdwToolbarView>
      <AdwHeaderBar slot="top" />
      <AdwInlineViewSwitcher slot="top" [halign]="3" [marginTop]="6" [marginBottom]="6"
        [visible]="hasSections()" [stack]="stacks()[index.get()]" />
      <AdwBanner slot="top" title="Le Dock est masqué : ces réglages sont inactifs." button-label="Afficher le Dock"
        [revealed]="dockMissing()" (buttonClicked)="showDock()" />
      <ng-content />
    </AdwToolbarView>
  </AdwNavigationPage>
</AdwNavigationSplitView>
