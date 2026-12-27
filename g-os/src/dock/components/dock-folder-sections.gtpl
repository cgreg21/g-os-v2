<StBoxLayout class="g-os-dock-folder-sections" [orientation]="1">
  @for (section of sections(); track section.title) {
    <StLabel class="g-os-dock-folder-section" [text]="section.title" [style]="'font-size: ' + textSize() + 'px;'" />
    <GosActor [actor]="section.content" />
  }
</StBoxLayout>
