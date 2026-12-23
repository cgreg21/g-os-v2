<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon iconName="accessories-calculator-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="title()" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
    <Flex gap="6" [xExpand]="true">
      <GefLabel [styleClass]="pending.get() === null ? 'g-os-utility-value' : 'calculator-widget-message'" [text]="shown()"
        [expand]="true" [yAlign]="2" />
      <StButton class="icon-button flat g-os-widget-button" [accessibleName]="copied.get() ? 'Résultat copié' : 'Copier le résultat'" [yAlign]="2" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="copy()">
        <GefIcon [iconName]="copied.get() ? 'object-select-symbolic' : 'edit-copy-symbolic'" [size]="16" />
      </StButton>
    </Flex>
    <Flex gap="6" [xExpand]="true">
      <StEntry class="entry g-os-widget-entry" hintText="Exemple : 2 + 3 * 4" [xExpand]="true" [canFocus]="true" [reactive]="true"
        [text]="expression.get()" (textChange)="expression.set($event)" [ref]="refs.entry" />
      <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Calculer" label="="
        [yAlign]="2" (clicked)="calculate()" />
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Effacer"
        [yAlign]="2" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="clear()">
        <GefIcon iconName="edit-clear-symbolic" [size]="16" />
      </StButton>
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
</Flex>
