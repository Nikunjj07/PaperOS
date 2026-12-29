import { it, vi, expect } from "vitest";
import { SC03h, frame, job } from "../../src/lib/printer";
it("serializes bounded chunks between status replies and rejects concurrent jobs", async () => {
  vi.useFakeTimers();
  const writes: Uint8Array[] = [];
  const driver = new SC03h(() => {});
  class Channel extends EventTarget {
    properties = { writeWithoutResponse: true, notify: true };
    uuid = "44546";
    value?: DataView;
    async startNotifications() {
      return this;
    }
    async writeValueWithoutResponse(d: Uint8Array) {
      writes.push(d);
      if (d.length === 9 && d[2] === 163) {
        this.value = new DataView(
          Uint8Array.of(81, 120, 163, 1, 3, 0, 0, 18, 39, 136, 255).buffer,
        );
        this.dispatchEvent(new Event("characteristicvaluechanged"));
      }
    }
  }
  const c = new Channel();
  const svc = {
    getCharacteristic: async () => c,
    getCharacteristics: async () => [c],
  };
  const gatt = {
    connected: true,
    connect: async () => ({ getPrimaryService: async () => svc }),
    disconnect() {
      this.connected = false;
    },
  };
  const d = Object.assign(new EventTarget(), { name: "SC03h-0000", gatt });
  vi.stubGlobal("window", { isSecureContext: true });
  vi.stubGlobal("BluetoothUUID", { getCharacteristic: String });
  vi.stubGlobal("navigator", { bluetooth: { requestDevice: async () => d } });
  const bitmap = { width: 384, height: 100, bytes: new Uint8Array(4800) };
  try {
    await driver.connect();
    const print = driver.print(bitmap, "normal", () => {});
    await expect(driver.print(bitmap, "normal", () => {})).rejects.toThrow(
      "busy",
    );
    await vi.runAllTimersAsync();
    await print;
    expect(writes.shift()).toEqual(frame(163, [0]));
    expect(writes.pop()).toEqual(frame(163, [0]));
    expect(writes.every((w) => w.length <= 180)).toBe(true);
    expect(Uint8Array.from(writes.flatMap((w) => Array.from(w)))).toEqual(
      job(bitmap, "normal"),
    );
    d.dispatchEvent(new Event("gattserverdisconnected"));
    expect(driver.isConnected()).toBe(false);
    await expect(driver.print(bitmap, "normal", () => {})).rejects.toThrow(
      "disconnected",
    );
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
