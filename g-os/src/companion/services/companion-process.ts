import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { readLine, type ServerEvent } from '../models/protocol.ts';

/** The server program (companion-server.ts): what the Shell tells it, and what it answers. */
export class CompanionProcess {
  private readonly process: Gio.Subprocess;
  private readonly input: Gio.OutputStream;
  private readonly cancellable = new Gio.Cancellable();
  private readonly waiting: Uint8Array[] = [];
  private writing = false;

  /** `ended` is called when the program stops by itself. */
  constructor(program: string, args: readonly string[], private readonly heard: (event: ServerEvent) => void, ended: () => void) {
    this.process = Gio.Subprocess.new(['gjs', '-m', program, ...args], Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE);
    this.input = this.process.get_stdin_pipe()!;
    this.listen(new Gio.DataInputStream({ base_stream: this.process.get_stdout_pipe()! }));
    this.process.wait_async(this.cancellable, () => {
      if (!this.cancellable.is_cancelled()) ended();
    });
  }

  /** The orders leave one after the other, without ever stopping the Shell. */
  tell(order: object): void {
    this.waiting.push(new TextEncoder().encode(`${JSON.stringify(order)}\n`));
    if (!this.writing) this.write();
  }

  end(): void {
    this.cancellable.cancel();
    this.process.force_exit();
  }

  private write(): void {
    const next = this.waiting.shift();
    this.writing = next !== undefined;
    if (!next) return;
    this.input.write_all_async(next, GLib.PRIORITY_DEFAULT, this.cancellable, (_input, result) => {
      try {
        this.input.write_all_finish(result);
      } catch {
        return; // The program has ended.
      }
      this.write();
    });
  }

  private listen(output: Gio.DataInputStream): void {
    output.read_line_async(GLib.PRIORITY_DEFAULT, this.cancellable, (_output, result) => {
      let line: string | null;
      try {
        [line] = output.read_line_finish_utf8(result);
      } catch {
        return; // Ended by g-os.
      }
      if (line === null) return;
      const event = readLine(line);
      try {
        if (event) this.heard(event);
      } catch (error) {
        console.error('g-os: companion:', error);
      }
      this.listen(output);
    });
  }
}
