<StBoxLayout class="g-os-compact-line" [style]="style()" [accessibleName]="name()">
  <g-os-compact-control [control]="control()" [size]="22" />
  @for (picture of pictures(); track $index) {
    <StBoxLayout class="g-os-compact-part">
      <g-os-compact-picture place="line" [picture]="picture" [size]="18" [radius]="4" />
      <StLabel class="g-os-topbar-text" [yAlign]="2" [text]="picture.text ?? ''" [visible]="(picture.text ?? '') !== ''" />
    </StBoxLayout>
  }
  <GosActor class="g-os-topbar-text g-os-compact-line-title" [actor]="title.actor" [style]="textStyle()" [yAlign]="2" [visible]="hasTexts()" />
  <GosActor class="g-os-compact-line-detail" [actor]="detail.actor" [style]="textStyle()" [yAlign]="2" [opacity]="190" [visible]="hasDetail()" />
</StBoxLayout>
