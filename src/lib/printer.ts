import type { Bitmap, GrayBitmap } from "./render";
import { feedSteps } from "./render";
import { grayBlocks, grayEnergy, graySample } from "./gray";

export interface PrinterDriver {
  connect(diagnostic?: boolean): Promise<void>;
  disconnect(): void;
  isConnected(): boolean;
  print(bitmap: Bitmap, progress: (percent: number) => void): Promise<void>;
}
export const supported = (name?: string) =>
  !!name && /^SC03h-[0-9a-fA-F]{4}$/.test(name);
export function compatibility() {
  if (!window.isSecureContext) return "Bluetooth needs HTTPS or localhost.";
  if (!navigator.bluetooth)
    return "Web Bluetooth unavailable. Try Chrome on Windows or Android, or Edge on Windows.";
  return "";
}
export function crc(bytes: Uint8Array) {
  let c = 0;
  for (const b of bytes) {
    c ^= b;
    for (let n = 0; n < 8; n++) c = ((c << 1) ^ (c & 128 ? 7 : 0)) & 255;
  }
  return c;
}
export function frame(op: number, data: number[] | Uint8Array) {
  const p = Uint8Array.from(data);
  return new Uint8Array([
    81,
    120,
    op,
    0,
    p.length,
    p.length >> 8,
    ...p,
    crc(p),
    255,
  ]);
}
export type NoteMode = "text" | "image";
export function job(
  { width, height, bytes }: Bitmap,
  mode: NoteMode = "image",
) {
  if (mode !== "image" && (mode !== "text" || height !== 120))
    throw Error("Hardware text mode is limited to the short note test.");
  if (
    width !== 384 ||
    !Number.isInteger(height) ||
    height < 1 ||
    height > 3200 ||
    bytes.length !== 48 * height
  )
    throw Error("Invalid bitmap.");
  // Change only BE for the controlled trial. Keep the usual energy and A2 rows.
  const heat = 5000;
  const packets = [
    frame(0xa4, [51]),
    frame(0xaf, [heat, heat >> 8]),
    frame(0xbe, [mode === "text" ? 1 : 0]),
    frame(0xbd, [10]),
  ];
  for (let i = 0; i < bytes.length; i += 48)
    packets.push(frame(0xa2, bytes.subarray(i, i + 48)));
  packets.push(frame(0xbd, [25]));
  for (let i = 0; i < feedSteps; i++) packets.push(frame(0xa1, [48, 0]));
  return Uint8Array.from(packets.flatMap((p) => Array.from(p)));
}
export function grayJob(bitmap: GrayBitmap) {
  const energy = grayEnergy(bitmap.depth);
  const blocks = grayBlocks(bitmap);
  return [
    { data: frame(0xaf, [energy, energy >> 8]), pause: 30 },
    { data: frame(0xbe, [0, 1]), pause: 30 },
    // The reference encoder inserts speed between CF blocks only.
    ...blocks.map(({ payload, pause }, index) => ({
      data: index
        ? Uint8Array.from([...frame(0xbd, [40]), ...frame(0xcf, payload)])
        : frame(0xcf, payload),
      pause,
    })),
    ...Array.from({ length: feedSteps }, () => ({
      data: frame(0xa1, [48, 0]),
      pause: 30,
    })),
  ];
}

function monoJob(bitmap: Bitmap, mode: NoteMode) {
  const bytes = job(bitmap, mode);
  const bursts = [];
  const size = 22 * 180;
  for (let i = 0; i < bytes.length; i += size) {
    const data = bytes.subarray(i, i + size);
    let dots = 0;
    for (let byte of data) {
      while (byte) {
        byte &= byte - 1;
        dots++;
      }
    }
    bursts.push({
      data,
      pause: data.length < size ? 30 : dots > data.length * 4 ? 1200 : 600,
    });
  }
  return bursts;
}
export class Replies {
  overheated = false;
  private pending: number[] = [];
  paused = false;
  status?: number;
  accept(data: Uint8Array) {
    const buf = this.pending;
    buf.push(...data);
    while (buf.length >= 8) {
      const len = buf[4] + 256 * buf[5];
      if (buf[0] !== 81 || buf[1] !== 120 || buf[3] !== 1 || len > 512) {
        buf.shift();
        continue;
      }
      if (buf.length < len + 8) return;
      const p = buf.splice(0, len + 8);
      if (
        !len ||
        p.at(-1) !== 255 ||
        crc(Uint8Array.from(p.slice(6, -2))) !== p.at(-2)
      )
        continue;
      if (p[2] === 0xae) this.paused = p[6] === 16;
      if (p[2] === 0xa3) {
        this.status = p[6];
        // A later "ready" in the same notification must not erase a heat fault.
        if (this.status & 4) this.overheated = true;
      }
    }
  }
  check() {
    if (this.overheated)
      throw Error(
        "Printer too hot. Let it cool completely before reconnecting.",
      );
    const s = this.status ?? 0;
    const issue = [
      "Out of paper",
      "Lid open",
      "Printer too hot",
      "Low battery",
    ].find((_, i) => s & (1 << i));
    if (issue) throw Error(issue + ". Check the printer.");
  }
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export async function bounded<T>(task: Promise<T>, ms = 6000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(Error("Printer timed out. Check power and reconnect.")),
          ms,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export class SC03h implements PrinterDriver {
  private tested?: number;
  private approved?: number;
  grayReady(depth: number) {
    return this.isConnected() && this.approved === depth;
  }
  async testGray(depth: number, progress: (percent: number) => void) {
    if (this.busy || !this.isConnected())
      throw Error("Connect an idle printer first.");
    this.approved = this.tested = undefined;
    await this.transfer(graySample(depth), progress);
    if (this.isConnected()) this.tested = depth;
  }
  confirmGray(depth: number) {
    if (!this.isConnected() || this.tested !== depth)
      throw Error("Run the grayscale test at this depth first.");
    this.approved = depth;
    this.tested = undefined;
  }
  private coolUntil = 0;
  private checkCooldown() {
    try {
      const until = Number(window.localStorage.getItem("paperos:coolUntil"));
      if (Number.isFinite(until))
        this.coolUntil = Math.max(this.coolUntil, until);
    } catch {
      // Storage may be disabled. The driver's in-memory lock still applies.
    }
    const seconds = Math.ceil((this.coolUntil - Date.now()) / 1000);
    if (seconds > 0)
      throw Error(
        `Overheat warning. Wait at least ${seconds}s and reconnect only when fully cool.`,
      );
  }
  device?: BluetoothDevice;
  private out?: BluetoothRemoteGATTCharacteristic;
  private subscriptions: BluetoothRemoteGATTCharacteristic[] = [];
  private replies = new Replies();
  private busy = false;
  constructor(
    private changed: (connected: boolean) => void,
    private warn?: (message: string) => void,
  ) {}
  isConnected() {
    return !!(this.out && this.device?.gatt?.connected);
  }
  private notify = (event: Event) => {
    const v = (event.target as BluetoothRemoteGATTCharacteristic).value;
    if (v)
      this.replies.accept(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    if (this.replies.overheated) {
      this.coolUntil = Date.now() + 60000;
      try {
        window.localStorage.setItem(
          "paperos:coolUntil",
          String(this.coolUntil),
        );
      } catch {
        // In-memory lock remains active.
      }
      this.disconnect();
      this.warn?.(
        "Overheat warning. Leave the printer off for at least a minute and reconnect only when fully cool.",
      );
    }
  };
  private lost = () => {
    this.approved = this.tested = undefined;
    this.out = undefined;
    this.subscriptions.forEach((c) =>
      c.removeEventListener("characteristicvaluechanged", this.notify),
    );
    this.subscriptions = [];
    this.device?.removeEventListener("gattserverdisconnected", this.lost);
    this.changed(false);
  };
  disconnect() {
    this.device?.gatt?.disconnect();
    this.lost();
  }
  async connect(diagnostic = false, reconnect = false) {
    if (this.busy) throw Error("Printer busy.");
    this.checkCooldown();
    const issue = compatibility();
    if (issue) throw Error(issue);
    this.disconnect();
    try {
      const device =
        reconnect && this.device
          ? this.device
          : await navigator.bluetooth.requestDevice({
              ...(diagnostic
                ? { acceptAllDevices: true as const }
                : { filters: [{ namePrefix: "SC03h-" }] }),
              optionalServices: [0xae30],
            });
      if (!supported(device.name) || !device.gatt)
        throw Error("Unsupported device. Select a lowercase SC03h- printer.");
      this.device = device;
      this.replies = new Replies();
      device.addEventListener("gattserverdisconnected", this.lost);
      const server = await bounded(device.gatt.connect(), 15000);
      const service = await bounded(server.getPrimaryService(0xae30));
      const out = await bounded(service.getCharacteristic(0xae01));
      if (!out.properties.writeWithoutResponse)
        throw Error("Unsupported printer write mode.");
      const cs = await bounded(service.getCharacteristics());
      for (const c of cs) {
        if (
          ![
            BluetoothUUID.getCharacteristic(0xae02),
            BluetoothUUID.getCharacteristic(0xae04),
          ].includes(c.uuid) ||
          !c.properties.notify
        )
          continue;
        this.subscriptions.push(c);
        c.addEventListener("characteristicvaluechanged", this.notify);
        await bounded(c.startNotifications());
      }
      if (
        !this.subscriptions.some(
          (c) => c.uuid === BluetoothUUID.getCharacteristic(0xae02),
        )
      )
        throw Error("Missing SC03h status channel.");
      this.replies.check();
      if (!server.connected) throw Error("Printer disconnected during setup.");
      this.out = out;
      this.changed(true);
    } catch (e) {
      this.disconnect();
      if (e instanceof DOMException)
        throw Error(
          e.name === "NotFoundError"
            ? "Selection cancelled or printer service missing."
            : "Bluetooth unavailable. Allow access, close other printer apps and reconnect.",
        );
      throw e;
    }
  }
  private jobEnd = 0;
  private async write(data: Uint8Array<ArrayBuffer>) {
    const deadline = Date.now() + 12000;
    while (this.replies.paused && this.isConnected()) {
      if (Date.now() > deadline) throw Error("Printer buffer stalled.");
      await sleep(50);
    }
    this.replies.check();
    if (Date.now() > this.jobEnd)
      throw Error("Transfer expired. Check the paper before retrying.");
    if (!this.isConnected() || !this.out) throw Error("Printer disconnected.");
    await bounded(this.out.writeValueWithoutResponse(data));
    this.replies.check();
  }
  private async query() {
    this.replies.check();
    this.replies.status = undefined;
    await this.write(frame(0xa3, [0]));
    const end = Date.now() + 5000;
    while (this.replies.status === undefined) {
      this.replies.check();
      if (!this.isConnected() || Date.now() > end)
        throw Error("No status reply. Check the printer and reconnect.");
      await sleep(40);
    }
    this.replies.check();
    if (this.replies.status & 128)
      throw Error("Printer still busy. Check the paper before retrying.");
  }
  async print(bitmap: Bitmap, progress: (percent: number) => void) {
    if (bitmap.format === "gray16" && !this.grayReady(bitmap.depth))
      throw Error(
        "Confirm a grayscale test for this connection and depth first.",
      );
    return this.transfer(bitmap, progress);
  }
  async testNote(
    bitmap: Bitmap,
    mode: NoteMode,
    progress: (percent: number) => void,
  ) {
    if (bitmap.format === "gray16" || bitmap.height !== 120)
      throw Error("Expected a short monochrome sample.");
    if (this.busy || !this.isConnected())
      throw Error("Connect an idle printer first.");
    this.tested = this.approved = undefined;
    return this.transfer(bitmap, progress, mode);
  }
  private async transfer(
    bitmap: Bitmap,
    progress: (percent: number) => void,
    mode: NoteMode = "image",
  ) {
    if (this.busy) throw Error("Printer busy.");
    this.checkCooldown();
    const bursts =
      bitmap.format === "gray16" ? grayJob(bitmap) : monoJob(bitmap, mode);
    this.busy = true;
    // Stop stale browser tabs well before the five-minute recovery window.
    this.jobEnd = Date.now() + (bitmap.format === "gray16" ? 255000 : 180000);
    try {
      await this.query();
      for (const [index, { data, pause }] of bursts.entries()) {
        for (let i = 0; i < data.length; i += 180) {
          await this.write(data.slice(i, i + 180));
          progress(
            Math.floor((100 * (index + i / data.length)) / bursts.length),
          );
          await sleep(i + 180 < data.length ? 30 : pause);
        }
      }
      await sleep(2500);
      await this.query();
      progress(100);
    } catch (e) {
      this.disconnect();
      if (this.replies.overheated) this.replies.check();
      throw e instanceof DOMException
        ? Error("Transfer interrupted. Check the paper and reconnect.")
        : e;
    } finally {
      this.busy = false;
    }
  }
}
