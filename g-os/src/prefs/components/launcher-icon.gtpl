<g-os-icon-row [title]="title()" [subtitle]="file() ? 'Image : ' + file() : ''" [names]="names.get()" [value]="name()" [icon]="preview()"
  [custom]="custom()" [sensitive]="writable()" (pick)="pick($event)" (browse)="browse()" (reset)="reset()" />
