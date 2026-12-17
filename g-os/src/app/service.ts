/**
 * A g-os feature: the panel, the Dock, the widgets… `start` builds it, `stop` removes everything it added.
 * Services are created by the gef Injector, so their dependencies are other services, never the extension.
 */
export interface Service {
  start(): void;
  stop(): void;
}

export interface ServiceError {
  readonly service: string;
  readonly phase: 'start' | 'stop';
  readonly error: unknown;
}

/**
 * Starts services in order and stops them in reverse order. A failing service is reported and skipped, so one
 * broken feature never prevents the others from starting or from being cleaned up.
 */
export class ServiceHost {
  private started: [string, Service][] = [];

  constructor(
    private readonly services: readonly (readonly [string, () => Service])[],
    private readonly report: (error: ServiceError) => void,
  ) {}

  start(): void {
    for (const [name, resolve] of this.services) {
      try {
        const service = resolve();
        service.start();
        this.started.push([name, service]);
      } catch (error) {
        this.report({ service: name, phase: 'start', error });
      }
    }
  }

  stop(): void {
    const started = this.started;
    this.started = [];
    for (const [name, service] of started.reverse()) {
      try {
        service.stop();
      } catch (error) {
        this.report({ service: name, phase: 'stop', error });
      }
    }
  }

  get running(): readonly string[] {
    return this.started.map(([name]) => name);
  }
}
