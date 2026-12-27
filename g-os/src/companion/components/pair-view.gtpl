<StBoxLayout class="g-os-gallery" [orientation]="1" [reactive]="true">
  <StLabel class="g-os-gallery-title" [xAlign]="2" text="Associer un téléphone ou une tablette" />
  <StBin class="g-os-wifi-code" [xAlign]="2">
    <GosActor [actor]="code()" />
  </StBin>
  <StLabel class="g-os-gallery-empty-hint" [xAlign]="2" text="Ouvrez G-OS Compagnon sur l’appareil et scannez ce code. Il ne sert qu’une fois." />
</StBoxLayout>
