<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <Flex [direction]="'row'" gap="6">
      <GefIcon [iconName]="icon()" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-topbar-text" [text]="topbarText()" />
    </Flex>
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      <Flex class="weather-widget-now" [direction]="'row'" [xExpand]="true">
        <GefIcon [iconName]="icon()" [size]="isSquareDock() ? iconSize() : isDock() ? 24 : 44" cssStyle="-st-icon-style: regular;" />
        @if (!isSquareDock()) {
          <GefLabel [styleClass]="hasWeather() ? 'g-os-utility-value' : 'weather-widget-message'" [yAlign]="2" [text]="valueText()" />
        }
        @if (isDesktop() && hasWeather()) {
          <Flex [direction]="'column'" [yAlign]="2">
            <GefLabel styleClass="weather-widget-condition" [text]="statusText()" />
            <GefLabel styleClass="weather-widget-quiet" [text]="feelsLikeText()" />
          </Flex>
        }
      </Flex>
      @if (isDesktop() && !hasWeather()) {
        <GefLabel styleClass="weather-widget-quiet" [text]="statusText()" />
      }
      @if (isDesktop() && hasWeather()) {
        <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
          <StLabel class="weather-widget-quiet" [text]="airText()" [visible]="airText() !== ''" />
          <StBoxLayout class="weather-widget-hours" [xExpand]="true">
            @for (hour of hours(); track hour.key) {
              <Flex class="weather-widget-hour" [direction]="'column'" [width]="hourWidth()">
                <GefLabel styleClass="weather-widget-quiet" [xAlign]="2" [text]="hour.hour" />
                <GefIcon [iconName]="hour.icon" [size]="20" cssStyle="-st-icon-style: regular;" />
                <GefLabel [xAlign]="2" [text]="hour.temperature" />
              </Flex>
            }
          </StBoxLayout>
          <Flex [direction]="'column'" [xExpand]="true">
            @for (day of days(); track day.key) {
              <Flex class="weather-widget-day" [xExpand]="true">
                <GefIcon [iconName]="day.icon" [size]="18" cssStyle="-st-icon-style: regular;" />
                <GefLabel [text]="day.name" [expand]="true" [yAlign]="2" />
                <GefLabel styleClass="weather-widget-quiet" [text]="day.rain" [yAlign]="2" />
                <GefLabel styleClass="weather-widget-range" [text]="day.temperatures" [yAlign]="2" />
              </Flex>
            }
          </Flex>
        </Flex>
      }
    </Flex>
  }
</Flex>
