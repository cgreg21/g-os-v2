<StBoxLayout class="message-view" [orientation]="1" [xExpand]="true">
  @for (entry of owner().entries.get(); track entry.key) {
    <GosActor [actor]="entry.actor" />
  }
</StBoxLayout>
