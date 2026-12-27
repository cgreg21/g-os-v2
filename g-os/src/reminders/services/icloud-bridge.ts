import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type { Change, Result, Snapshot } from '../models/icloud-merge.ts';

/** An exchange that lasts longer is stuck. Apple can take a minute to open the reminders. */
const LONGEST = 100;

/** A word of `models/icloud-state.ts`. */
export class BridgeRefusal extends Error {}

/** One exchange with iCloud, through the program icloud/icloud.py: a message a line, each way. */
export class IcloudBridge {
  private readonly process: Gio.Subprocess;
  private readonly output: Gio.DataInputStream;
  private readonly cancellable = new Gio.Cancellable();
  private limit: number;

  constructor(python: string, program: string, folder: string) {
    // INHERIT_FDS: without it GLib copies the whole Shell to start a program, which freezes it for 20 to 90 ms. The Shell
    // closes its own files in a new program, so there is nothing to inherit.
    this.process = Gio.Subprocess.new([python, '-I', '-B', program, 'sync', folder], Gio.SubprocessFlags.STDIN_PIPE
      | Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE | Gio.SubprocessFlags.INHERIT_FDS);
    this.output = new Gio.DataInputStream({ base_stream: this.process.get_stdout_pipe()! });
    this.limit = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, LONGEST, () => {
      this.limit = 0;
      this.end();
      return GLib.SOURCE_REMOVE;
    });
  }

  /** The reminders of the list, and which of the known ones are over. */
  async read(known: readonly string[]): Promise<Snapshot> {
    return await this.ask(known) as Snapshot;
  }

  async write(changes: readonly Change[]): Promise<readonly Result[]> {
    if (!changes.length) return [];
    return (await this.ask(changes)).results;
  }

  /** Without anything more to read, the program ends by itself; stopped halfway, it is ended. */
  close(): void {
    if (this.limit) GLib.source_remove(this.limit);
    this.limit = 0;
    this.process.get_stdin_pipe()!.close_async(GLib.PRIORITY_LOW, null, null);
  }

  end(): void {
    this.cancellable.cancel();
    this.process.force_exit();
  }

  private async ask(message: unknown): Promise<any> {
    const bytes = new TextEncoder().encode(`${JSON.stringify(message)}\n`);
    await new Promise<void>((done, fail) => {
      const input = this.process.get_stdin_pipe()!;
      input.write_all_async(bytes, GLib.PRIORITY_DEFAULT, this.cancellable, (_input, result) => {
        try {
          input.write_all_finish(result);
          done();
        } catch (error) {
          fail(error);
        }
      });
    });
    const line = await new Promise<string | null>((done, fail) => {
      this.output.read_line_async(GLib.PRIORITY_DEFAULT, this.cancellable, (_output, result) => {
        try {
          done(this.output.read_line_finish_utf8(result)[0]);
        } catch (error) {
          fail(error);
        }
      });
    });
    const answer = line ? JSON.parse(line) : { error: 'failed' };
    if (answer.error) throw new BridgeRefusal(answer.error);
    return answer;
  }
}
