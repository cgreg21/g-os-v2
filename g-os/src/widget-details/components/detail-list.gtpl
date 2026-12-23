<StBoxLayout class="g-os-details" [orientation]="1" [xExpand]="true">
  @for (row of rows().get(); track row.key) {
    <StBoxLayout class="g-os-details-row" [xExpand]="true">
      <StIcon class="popup-menu-icon" [gicon]="icon()(row.icon)" [yAlign]="1" />
      <StBoxLayout class="g-os-details-text" [orientation]="1" [width]="textWidth">
        <StBoxLayout [xExpand]="true">
          <StLabel [text]="row.label" [xExpand]="true" ellipsize="end" />
          <StLabel class="g-os-details-value" [text]="row.value" [visible]="row.value !== ''" />
        </StBoxLayout>
        <StLabel class="device-subtitle" [text]="row.detail" [visible]="row.detail !== ''" />
        <StBoxLayout class="g-os-details-track" [visible]="row.level !== null">
          <StWidget class="g-os-details-level" [width]="filled(row.level ?? 0)" />
        </StBoxLayout>
      </StBoxLayout>
    </StBoxLayout>
  }
</StBoxLayout>
