<GosSwitchRow key="reminders-icloud" title="Synchroniser avec iCloud"
  subtitle="Avec une seule liste, « g-os ». Un rappel fait ou retiré ici est coché dans iCloud, jamais supprimé." />
<AdwActionRow title="Compte Apple" [subtitle]="state()" [sensitive]="m().s['reminders-icloud']">
  <GosButton [label]="label()" tooltip-text="Ouvre un terminal, qui installe le nécessaire et demande vos identifiants" (clicked)="connect()" />
</AdwActionRow>
