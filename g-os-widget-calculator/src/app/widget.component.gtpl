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
      }
      @if (isDock() && !isSquareDock()) {
        <GefLabel styleClass="g-os-utility-value" [text]="shown()" />
      }
      @if (!isDock()) {
        <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
          <Flex gap="6" [xExpand]="true">
            <GefLabel [styleClass]="pending.get() === null ? 'g-os-utility-value' : 'calculator-widget-message'" [text]="shown()"
              [expand]="true" [yAlign]="2" />
            <GefButton styleClass="icon-button flat g-os-widget-button" [accessibleName]="copied.get() ? 'Résultat copié' : 'Copier le résultat'"
              [iconName]="copied.get() ? 'object-select-symbolic' : 'edit-copy'" [yAlign]="2" (clicked)="copy()" />
          </Flex>
          <Flex gap="6" [xExpand]="true">
            <StEntry class="entry g-os-widget-entry" hintText="Exemple : 2 + 3 * 4" [xExpand]="true" [canFocus]="true" [reactive]="true"
              [text]="expression.get()" (textChange)="expression.set($event)" [ref]="refs.entry" />
            <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Calculer" label="="
              [yAlign]="2" (clicked)="calculate()" />
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Effacer" iconName="edit-clear"
              [yAlign]="2" (clicked)="clear()" />
          </Flex>
          <Flex [direction]="'column'" [xExpand]="true">
            @for (past of history(); track past.expression) {
              <StButton class="calculator-widget-past" [reactive]="true" [canFocus]="true" [trackHover]="true" [xExpand]="true"
                [accessibleName]="'Reprendre ' + past.expression" (clicked)="reuse(past)">
                <StBoxLayout [xExpand]="true" [xAlign]="1">
                  <StLabel [text]="past.expression + ' ='" ellipsize="end" />
                  <StLabel class="calculator-widget-past-result" [text]="past.result" />
                </StBoxLayout>
              </StButton>
            }
          </Flex>
        </Flex>
      }
    </Flex>
  }
</Flex>
