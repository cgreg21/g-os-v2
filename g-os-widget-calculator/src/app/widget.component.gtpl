<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="topResult()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'accessories-calculator'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'accessories-calculator'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="shown()" />
      }
      @if (!isDock()) {
        <GefInput styleClass="entry g-os-widget-entry" placeholder="Exemple : 2 + 3 * 4" [value]="expression.get()"
          (valueChange)="expression.set($event)" (activated)="calculate()" />
        <Flex gap="6">
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Calculer" iconName="accessories-calculator"
            (clicked)="calculate()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Effacer" iconName="edit-clear"
            (clicked)="clear()" />
        </Flex>
      }
    </Flex>
  }
</Flex>
