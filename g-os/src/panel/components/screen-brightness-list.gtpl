<StBoxLayout [orientation]="1" [xExpand]="true">
  @for (screen of owner().entries.get(); track screen.key) {
    <StBoxLayout class="g-os-app-volume" [orientation]="1" [xExpand]="true">
      <StBoxLayout [xExpand]="true">
        <StLabel [text]="screen.name" [xExpand]="true" ellipsize="end" />
        <StLabel class="device-subtitle" [text]="screen.percentage.get()" />
      </StBoxLayout>
      <GosActor [actor]="screen.slider" />
    </StBoxLayout>
  }
</StBoxLayout>
