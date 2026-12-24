<StBoxLayout class="g-os-details" [orientation]="1" [xExpand]="true">
  <GosGridRow class="g-os-details-gauges" [xExpand]="true" [visible]="of('gauge').length > 0">
    @for (row of of('gauge'); track row.key) {
      <StBoxLayout class="g-os-details-gauge" [orientation]="1" [xExpand]="true" [accessibleName]="row.label + ' : ' + row.value">
        <StBin [xAlign]="2"><g-os-menu-gauge [state]="gauge(row)" [size]="64" /></StBin>
        <StLabel class="g-os-details-value" [text]="row.value" [xAlign]="2" />
        <StLabel class="g-os-menu-tile-label" [text]="row.label" [xAlign]="2" />
        <StLabel class="device-subtitle" [text]="row.detail" [visible]="row.detail !== ''" [xAlign]="2" />
      </StBoxLayout>
    }
  </GosGridRow>
  <GosGridRow class="g-os-details-cells" [xExpand]="true" [visible]="of('cell').length > 0">
    @for (row of of('cell'); track row.key) {
      <StBoxLayout class="g-os-menu-card g-os-details-cell" [orientation]="1" [xExpand]="true">
        <StBoxLayout class="g-os-details-cell-title">
          <StIcon [gicon]="icon()(row.icon)" [iconSize]="14" [yAlign]="2" />
          <StLabel class="g-os-menu-tile-label" [text]="row.label" [yAlign]="2" />
        </StBoxLayout>
        <StLabel class="g-os-details-value" [text]="row.value" />
        <StLabel class="device-subtitle" [text]="row.detail" [visible]="row.detail !== ''" />
      </StBoxLayout>
    }
  </GosGridRow>
  @for (group of groups(); track group.title) {
    <StLabel class="g-os-details-title" [text]="group.title" [visible]="group.title !== ''" />
    <StBoxLayout class="g-os-menu-card" [orientation]="1" [xExpand]="true">
      @for (row of group.rows; track row.key) {
        <StBoxLayout class="g-os-details-row" [xExpand]="true">
          @if (row.level !== null) {
            <g-os-menu-gauge [state]="gauge(row)" [size]="40" />
          } @else {
            <StIcon class="popup-menu-icon" [gicon]="icon()(row.icon)" [yAlign]="2" />
          }
          <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
            <StLabel [text]="row.label" ellipsize="end" />
            <StLabel class="device-subtitle" [text]="row.detail" [visible]="row.detail !== ''" />
          </StBoxLayout>
          <StLabel class="g-os-details-value" [text]="row.value" [visible]="row.value !== ''" [yAlign]="2" />
        </StBoxLayout>
      }
    </StBoxLayout>
  }
</StBoxLayout>
