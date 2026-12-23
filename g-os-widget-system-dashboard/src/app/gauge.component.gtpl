<Flex class="system-dashboard-gauge" [direction]="'column'" [width]="width()">
  <Flex [direction]="'column'" [xAlign]="2" [ref]="refs.ring" />
  <GefLabel styleClass="system-dashboard-name" [xAlign]="2" [text]="gauge().name" />
  <GefLabel styleClass="system-dashboard-detail" [xAlign]="2" [text]="gauge().detail" />
</Flex>
