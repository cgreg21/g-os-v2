<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [justify]="isMonth() ? 'start' : 'center'">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-calendar-topbar" [text]="topText()" />
  } @else if (isMonth()) {
    <Flex [ref]="refs.handle">
      <GefLabel styleClass="g-os-calendar-drag-handle" [text]="title()" />
    </Flex>
    <Flex [direction]="'column'" [ref]="refs.calendar" />
  } @else {
    <GefLabel styleClass="g-os-desktop-widget-month" [text]="monthText()" />
    <GefLabel styleClass="g-os-desktop-widget-day" [text]="dayText()" />
    @if (showWeekday()) {
      <GefLabel styleClass="g-os-desktop-widget-weekday" [text]="weekdayText()" />
    }
  }
</Flex>
