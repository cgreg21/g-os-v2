<Flex class="g-os-desktop-widget g-os-desktop-widget-calendar" direction="column" justify="center">
  @if (isMonth()) {
    <Flex [direction]="'column'" [ref]="refs.calendar" />
  } @else {
    <GefLabel styleClass="g-os-desktop-widget-month" [text]="monthText()" />
    <GefLabel styleClass="g-os-desktop-widget-day" [text]="dayText()" />
    @if (showWeekday()) {
      <GefLabel styleClass="g-os-desktop-widget-weekday" [text]="weekdayText()" />
    }
  }
</Flex>
