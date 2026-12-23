<Flex direction="column" gap="4" justify="center" class="g-os-clock">
  <GefLabel styleClass="g-os-clock-time" [text]="time.get()" />
  @if (showDate()) {
    <GefLabel styleClass="g-os-clock-date" [text]="date.get()" />
  }
</Flex>
