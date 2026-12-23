<StBoxLayout class="g-os-media-progress" [orientation]="1" [xExpand]="true" [visible]="progress().shown.get()">
  <GosActor [actor]="progress().slider" />
  <StBoxLayout [xExpand]="true">
    <StLabel class="g-os-media-progress-time" [text]="progress().elapsed.get()" [xExpand]="true" />
    <StLabel class="g-os-media-progress-time" [text]="progress().total.get()" />
  </StBoxLayout>
</StBoxLayout>
