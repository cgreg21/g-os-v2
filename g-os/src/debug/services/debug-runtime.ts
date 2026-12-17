import type Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {snapshotStage} from 'gnome-extension-framework/ui';
import {highlightActor} from '../components/debug-highlight.ts';

const PROTOCOL_VERSION = 1;
const RUNTIME_VERSION = '0.1.0';
const MAX_MESSAGE_BYTES = 16 * 1024;

type Message = {type?: string; id?: number; actorId?: number; maxDepth?: number; maxNodes?: number;
    protocolVersion?: number; message?: string};
type Options = {socketPath: string; token: string; stageProvider?: () => Clutter.Actor | null};

const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const isId = (value: unknown): value is number => Number.isSafeInteger(value);

/** One authenticated connection to a debug inspector: answers its requests line by line, in JSON. */
export class DebugRuntime {
    readonly socketPath: string;
    readonly token: string;
    connected = false;
    private readonly stageProvider: () => Clutter.Actor | null;
    private readonly cancellable = new Gio.Cancellable();
    private connection: Gio.SocketConnection | null = null;
    private input: Gio.DataInputStream | null = null;
    private output: Gio.OutputStream | null = null;
    private closed = false;
    private readonly actorIds = new WeakMap<Clutter.Actor, number>();
    private nextActorId = 1;
    private readonly actorsById = new Map<number, Clutter.Actor>();
    private clearHighlight: (() => void) | null = null;

    constructor({socketPath, token, stageProvider = () => global.stage as unknown as Clutter.Actor}: Options) {
        this.socketPath = socketPath;
        this.token = token;
        this.stageProvider = stageProvider;
    }

    async connect(): Promise<Message> {
        const client = new Gio.SocketClient();
        const address = Gio.UnixSocketAddress.new(this.socketPath);
        this.connection = await new Promise<Gio.SocketConnection>((resolve, reject) => {
            client.connect_async(address, this.cancellable, (source, result) => {
                try { resolve(source!.connect_finish(result)); } catch (error) { reject(error); }
            });
        });
        this.input = new Gio.DataInputStream({base_stream: this.connection.get_input_stream()});
        this.output = this.connection.get_output_stream();
        await this.write({type: 'hello', protocolVersion: PROTOCOL_VERSION, adapterVersion: RUNTIME_VERSION, token: this.token});
        const response = await this.read();
        if (!response || response.type !== 'hello' || response.protocolVersion !== PROTOCOL_VERSION)
            throw new Error(response?.message ?? 'G-Os debug handshake failed');
        this.connected = true;
        void this.readLoop();
        return response;
    }

    close(): void {
        if (this.closed) return;
        this.closed = true;
        this.connected = false;
        this.unhighlight();
        this.actorsById.clear();
        this.cancellable.cancel();
        try { this.connection?.close(null); } catch {}
        this.connection = null;
        this.input = null;
        this.output = null;
    }

    private write(message: Record<string, unknown>): Promise<void> {
        const bytes = new TextEncoder().encode(JSON.stringify(message) + '\n');
        return new Promise((resolve, reject) => {
            this.output!.write_all_async(bytes, GLib.PRIORITY_DEFAULT, this.cancellable, (stream, result) => {
                try { stream!.write_all_finish(result); resolve(); } catch (error) { reject(error); }
            });
        });
    }

    private async read(): Promise<Message | null> {
        const [line] = await new Promise<[string | null, number]>((resolve, reject) => {
            this.input!.read_line_async(GLib.PRIORITY_DEFAULT, this.cancellable, (stream, result) => {
                try { resolve((stream as Gio.DataInputStream).read_line_finish_utf8(result)); } catch (error) { reject(error); }
            });
        });
        if (line === null) return null;
        if (new TextEncoder().encode(line).length > MAX_MESSAGE_BYTES)
            throw new Error('G-Os debug message exceeds 16 KiB');
        try { return JSON.parse(line); } catch { throw new Error('Invalid G-Os debug message'); }
    }

    private async readLoop(): Promise<void> {
        try {
            for (let message = await this.read(); message && !this.closed; message = await this.read()) {
                if (message.type === 'shutdown') return;
                if (isId(message.id)) await this.answer(message as Message & {id: number});
            }
        } catch (error) {
            if (!this.closed) logError(error as Error, '[G-Os Debug] Runtime transport failed');
        } finally {
            this.close();
        }
    }

    private async answer(message: Message & {id: number}): Promise<void> {
        const {id} = message;
        if (message.type === 'ping') {
            await this.write({type: 'pong', id});
        } else if (message.type === 'inspectStage') {
            await this.attempt(id, 'INSPECTION_FAILED', () => ({type: 'stageSnapshot', id, ...this.snapshot(message)}));
        } else if (message.type === 'highlightActor' && isId(message.actorId)) {
            await this.attempt(id, 'HIGHLIGHT_FAILED', () => {
                this.highlight(message.actorId!);
                return {type: 'highlightResult', id, actorId: message.actorId, success: true};
            });
        } else if (message.type === 'clearHighlight') {
            this.unhighlight();
            await this.write({type: 'highlightResult', id, actorId: null, success: true});
        }
    }

    private async attempt(id: number, code: string, reply: () => Record<string, unknown>): Promise<void> {
        let message: Record<string, unknown>;
        try { message = reply(); } catch (error) { message = {type: 'error', id, code, message: errorText(error)}; }
        await this.write(message);
    }

    private snapshot(message: Message) {
        this.actorsById.clear();
        return snapshotStage(this.stageProvider(), {
            maxDepth: message.maxDepth, maxNodes: message.maxNodes, actorMap: this.actorsById,
            getActorId: actor => {
                let id = this.actorIds.get(actor);
                if (!id) { id = this.nextActorId++; this.actorIds.set(actor, id); }
                return id;
            },
        });
    }

    private highlight(actorId: number): void {
        this.unhighlight();
        const actor = this.actorsById.get(actorId);
        if (!actor) throw new Error('Actor is no longer present in the latest stage snapshot');
        const stage = this.stageProvider();
        if (!stage) throw new Error('The stage itself cannot be highlighted');
        this.clearHighlight = highlightActor(stage, actor);
    }

    private unhighlight(): void {
        const clear = this.clearHighlight;
        this.clearHighlight = null;
        try { clear?.(); } catch {}
    }
}

export async function connectDebugRuntime(options: Options): Promise<DebugRuntime> {
    const runtime = new DebugRuntime(options);
    try {
        await runtime.connect();
        return runtime;
    } catch (error) {
        runtime.close();
        throw error;
    }
}
