<Flex direction="column" gap="4" class="g-os-clock">
  <GefLabel [styleClass]="context().target === 'topbar' ? 'g-os-clock-time-topbar' : context().target === 'dock' ? (context().square ? 'g-os-clock-time-square' : 'g-os-clock-time-dock') : 'g-os-clock-time'" [text]="time.get()" />
  @if (showDate()) {
    <GefLabel styleClass="g-os-clock-date" [text]="date.get()" />
  }
</Flex>
