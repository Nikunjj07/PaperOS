import { it, vi, expect } from "vitest";
import { SC03h, frame, job } from "../../src/lib/printer";
import { graySample } from "../../src/lib/gray";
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
    connect: async () => ({
      connected: true,
      getPrimaryService: async () => svc,
    }),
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
    const print = driver.print(bitmap, () => {});
    await expect(driver.print(bitmap, () => {})).rejects.toThrow("busy");
    await vi.runAllTimersAsync();
    await print;
    expect(writes.shift()).toEqual(frame(163, [0]));
    expect(writes.pop()).toEqual(frame(163, [0]));
    expect(writes.every((w) => w.length <= 180)).toBe(true);
    expect(Uint8Array.from(writes.flatMap((w) => Array.from(w)))).toEqual(
      job(bitmap),
    );
    writes.length = 0;
    const sample = graySample(4);
    expect(() => driver.confirmGray(4)).toThrow();
    await expect(driver.print(sample, () => {})).rejects.toThrow(/Confirm/);
    expect(writes.length).toBe(0);
    const calibration = driver.testGray(4, () => {});
    await vi.runAllTimersAsync();
    await calibration;
    expect(writes.every((w) => w.length <= 180)).toBe(true);
    expect(writes[0]).toEqual(frame(0xa3, [0]));
    expect(writes[1]).toEqual(frame(0xaf, [4, 16]));
    expect(writes[2]).toEqual(frame(0xbe, [0, 1]));
    expect(writes.at(-1)).toEqual(frame(0xa3, [0]));
    await expect(driver.print(sample, () => {})).rejects.toThrow(/Confirm/);
    expect(() => driver.confirmGray(5)).toThrow();
    driver.confirmGray(4);
    expect(driver.grayReady(4)).toBe(true);
    await expect(driver.print(graySample(7), () => {})).rejects.toThrow(
      /Confirm/,
    );
    const approved = driver.print(sample, () => {});
    await vi.runAllTimersAsync();
    await approved;
    writes.length = 0;
    await expect(driver.testNote(sample, "text", () => {})).rejects.toThrow(
      /monochrome/,
    );
    const note = { width: 384, height: 120, bytes: new Uint8Array(120 * 48) };
    const trial = driver.testNote(note, "text", () => {});
    await vi.runAllTimersAsync();
    await trial;
    expect(driver.grayReady(4)).toBe(false);
    expect(writes[0]).toEqual(frame(0xa3, [0]));
    expect(writes.at(-1)).toEqual(frame(0xa3, [0]));
    expect(
      Uint8Array.from(writes.slice(1, -1).flatMap((w) => Array.from(w))),
    ).toEqual(job(note, "text"));
    d.dispatchEvent(new Event("gattserverdisconnected"));
    expect(driver.grayReady(4)).toBe(false);
    expect(driver.isConnected()).toBe(false);
    await expect(driver.print(bitmap, () => {})).rejects.toThrow(
      "disconnected",
    );
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("stops on a heat alert even when followed immediately by ready and locks reconnect", async () => {
  const driver = new SC03h(() => {});
  const notify = new EventTarget();
  const packet = (status: number) => {
    const data = frame(0xa3, [status, 0, 0]);
    data[3] = 1;
    return data;
  };
  const writes: Uint8Array[] = [];
  const channel = Object.assign(notify, {
    properties: { writeWithoutResponse: true, notify: true },
    uuid: String(0xae02),
    startNotifications: async () => {},
    value: new DataView(new ArrayBuffer(0)),
    async writeValueWithoutResponse(bytes: Uint8Array) {
      writes.push(bytes);
      this.value = new DataView(
        (writes.length === 1
          ? packet(0)
          : Uint8Array.from([...packet(4), ...packet(0)])
        ).buffer,
      );
      notify.dispatchEvent(new Event("characteristicvaluechanged"));
    },
  });
  const gatt = {
    connected: true,
    disconnect() {
      this.connected = false;
    },
    async connect() {
      return this;
    },
    getPrimaryService: async () => ({
      getCharacteristic: async () => channel,
      getCharacteristics: async () => [channel],
    }),
  };
  const device = Object.assign(new EventTarget(), { name: "SC03h-F43F", gatt });
  const storage = new Map<string, string>();
  vi.stubGlobal("window", {
    isSecureContext: true,
    localStorage: {
      setItem: storage.set.bind(storage),
      getItem: storage.get.bind(storage),
    },
  });
  vi.stubGlobal("BluetoothUUID", { getCharacteristic: String });
  vi.stubGlobal("navigator", {
    bluetooth: { requestDevice: async () => device },
  });
  try {
    await driver.connect();
    await expect(
      driver.print(
        { width: 384, height: 200, bytes: new Uint8Array(9600) },
        () => {},
      ),
    ).rejects.toThrow(/too hot/);
    expect(writes.length).toBe(2);
    expect(driver.isConnected()).toBe(false);
    await expect(driver.connect(false, true)).rejects.toThrow(/Overheat/);
    await expect(new SC03h(() => {}).connect()).rejects.toThrow(/Overheat/);
  } finally {
    vi.unstubAllGlobals();
  }
});
