<Flex [class]="rootClass()" direction="column" [xExpand]="true">
  @if (items().length === 0) {
    <StLabel class="shortcuts-widget-empty" [text]="emptyText" [lineWrap]="true" [xExpand]="true" [yExpand]="true" [yAlign]="2" />
  }
  <Flex class="shortcuts-widget-grid" direction="column" [xExpand]="true" [yExpand]="true" [yAlign]="2">
    @for (row of rows(); track row.key) {
      <Flex>
        @for (item of row.items; track item.key) {
          <StButton class="shortcuts-widget-tile" [width]="grid().width" [height]="grid().height" [reactive]="true" [canFocus]="true" [trackHover]="true"
            [accessibleName]="item.name" (clicked)="item.run()">
            <Flex direction="column" [gap]="4" [xAlign]="2" [yAlign]="2">
              <StIcon [gicon]="item.gicon" [iconSize]="grid().icon" [xAlign]="2" />
              <StLabel class="shortcuts-widget-label" [text]="item.name" [visible]="hasLabels()" [xAlign]="2" ellipsize="end" />
            </Flex>
          </StButton>
        }
      </Flex>
    }
  </Flex>
</Flex>
