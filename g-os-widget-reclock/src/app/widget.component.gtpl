<Flex class="g-os-reclock" direction="column" [justify]="vertical()" [gap]="0" [style]="rootStyle()" [xExpand]="true" [yExpand]="true">
  <Flex direction="row" [justify]="horizontal()" [xExpand]="true">
    <Flex [direction]="row() ? 'row' : 'column'" [gap]="gap()" [justify]="justify()">
      @if (showDay()) {
        <GefLabel styleClass="g-os-reclock-day" [cssStyle]="dayStyle()" [text]="text('day')" [expand]="expand()" [xAlign]="textAlign()" />
      }
      @if (showDate()) {
        <GefLabel styleClass="g-os-reclock-date" [cssStyle]="dateStyle()" [text]="text('date')" [expand]="expand()" [xAlign]="textAlign()" />
      }
      @if (showTime()) {
        <GefLabel styleClass="g-os-reclock-time" [cssStyle]="timeStyle()" [text]="text('time')" [expand]="expand()" [xAlign]="textAlign()" />
      }
      @if (showSecondary()) {
        <GefLabel styleClass="g-os-reclock-secondary" [cssStyle]="secondaryStyle()" [text]="text('secondary')" [expand]="expand()" [xAlign]="textAlign()" />
      }
    </Flex>
  </Flex>
</Flex>
