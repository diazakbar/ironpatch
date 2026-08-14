import { useCallback, useEffect, useRef, useState } from "react";

export const BLE_SERVICE_UUID = "4fafc201-1fb5-459e-8fcc-c5c9c331914b";
export const BLE_CHARACTERISTIC_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26a8";
export const MEASURE_SECONDS = 15;

export type Reading = {
  bpm: number;
  spo2: number;
  hb: number;
  ts: number;
};

export type ConnState = "idle" | "scanning" | "connected" | "disconnected" | "error";

const DEVICE_KEY = "patchDevice";

export function useBleMonitor(options: { onResult?: (reading: Reading) => void } = {}) {
  const [state, setState] = useState<ConnState>("idle");
  const [statusText, setStatusText] = useState("Standby — perangkat belum terhubung");
  const [measuring, setMeasuring] = useState(false);
  const [countdown, setCountdown] = useState(MEASURE_SECONDS);
  const [beatTick, setBeatTick] = useState(0);
  const [live, setLive] = useState<Reading | null>(null);
  const [supported, setSupported] = useState(true);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  const onResultRef = useRef(options.onResult);
  onResultRef.current = options.onResult;

  const charRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deviceRef = useRef<BluetoothDevice | null>(null);
  const retryRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualStopRef = useRef(false);
  const scheduleRetryRef = useRef<(() => void) | null>(null);
  const listenerRef = useRef<Set<BluetoothDevice>>(new Set());

  useEffect(() => {
    setSupported(typeof navigator !== "undefined" && "bluetooth" in navigator);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);


  const handleValue = useCallback(
    (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic;
      if (!target.value) return;
      const val = new TextDecoder().decode(target.value).trim();

      if (val === "BEAT") {
        setBeatTick((t) => t + 1);
        return;
      }

      if (val.startsWith("RES:")) {
        stopTimer();
        setMeasuring(false);
        const [bpmRaw, spo2Raw, hbRaw] = val.slice(4).split(",");
        const reading: Reading = {
          bpm: Number(bpmRaw) || 0,
          spo2: Number(spo2Raw) || 0,
          hb: Number(hbRaw) || 0,
          ts: Date.now(),
        };
        setLive(reading);
        if (reading.bpm > 0) {
          setStatusText("Pengukuran selesai — data tersimpan");
          onResultRef.current?.(reading);
        } else {

          setStatusText("Sensor tidak menempel dengan baik — ulangi pengukuran");
        }
      }
    },
    [stopTimer],
  );

  const attach = useCallback(
    async (device: BluetoothDevice) => {
      const server = await device.gatt!.connect();
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const characteristic = await service.getCharacteristic(BLE_CHARACTERISTIC_UUID);
      await characteristic.startNotifications();
      characteristic.addEventListener("characteristicvaluechanged", handleValue);
      charRef.current = characteristic;
      deviceRef.current = device;

      const name = device.name ?? "IRONPATCH-MN";
      setDeviceName(name);
      setState("connected");
      setStatusText("Terhubung — siap melakukan pengukuran");
      retryRef.current = 0;
      try {
        window.localStorage.setItem(DEVICE_KEY, JSON.stringify({ id: device.id, name }));
      } catch {
        /* ignore */
      }

      if (!listenerRef.current.has(device)) {
        listenerRef.current.add(device);
        device.addEventListener("gattserverdisconnected", () => {
          stopTimer();
          charRef.current = null;
          setMeasuring(false);
          setState("disconnected");
          setStatusText("Koneksi terputus — mencoba menyambung ulang...");
          scheduleRetryRef.current?.();
        });
      }
    },
    [handleValue, stopTimer],
  );

  const reconnect = useCallback(
    async (silent = true) => {
      if (typeof navigator === "undefined" || !("bluetooth" in navigator)) return false;
      if (manualStopRef.current) return false;
      const bt = navigator.bluetooth as Bluetooth & {
        getDevices?: () => Promise<BluetoothDevice[]>;
      };
      let saved: { id?: string } | null = null;
      try {
        saved = JSON.parse(window.localStorage.getItem(DEVICE_KEY) ?? "null");
      } catch {
        saved = null;
      }
      const target =
        deviceRef.current ??
        (saved?.id && bt.getDevices
          ? (await bt.getDevices().catch(() => [])).find((d) => d.id === saved!.id) ?? null
          : null);
      if (!target) return false;
      try {
        setReconnecting(true);
        if (!silent) setStatusText(`Menyambungkan ulang ke ${target.name ?? "perangkat"}...`);
        await attach(target);
        return true;
      } catch {
        return false;
      } finally {
        setReconnecting(false);
      }
    },
    [attach],
  );

  const scheduleRetry = useCallback(() => {
    if (manualStopRef.current) return;
    if (retryTimerRef.current) return;
    const attempt = retryRef.current;
    if (attempt >= 5) {
      setStatusText("Koneksi terputus — hubungkan ulang perangkat");
      return;
    }
    retryRef.current = attempt + 1;
    const delay = Math.min(1000 * 2 ** attempt, 8000);
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      void reconnect(false).then((ok) => {
        if (!ok) scheduleRetryRef.current?.();
      });
    }, delay);
  }, [reconnect]);

  useEffect(() => {
    scheduleRetryRef.current = scheduleRetry;
  }, [scheduleRetry]);

  const connect = useCallback(async () => {
    if (typeof navigator === "undefined" || !("bluetooth" in navigator)) {
      setSupported(false);
      setStatusText("Browser ini tidak mendukung Web Bluetooth");
      return;
    }
    manualStopRef.current = false;
    retryRef.current = 0;
    try {
      if (await reconnect(false)) return;
      setState("scanning");
      setStatusText("Mencari perangkat IRONPATCH...");
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [BLE_SERVICE_UUID] }],
      });
      await attach(device);
    } catch (error) {
      console.error(error);
      setState((prev) => (prev === "connected" ? prev : "error"));
      setStatusText("Gagal / dibatalkan saat menghubungkan");
    }
  }, [attach, reconnect]);

  const forgetDevice = useCallback(() => {
    manualStopRef.current = true;
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    try {
      deviceRef.current?.gatt?.disconnect();
    } catch {
      /* ignore */
    }
    deviceRef.current = null;
    charRef.current = null;
    try {
      window.localStorage.removeItem(DEVICE_KEY);
    } catch {
      /* ignore */
    }
    setDeviceName(null);
    setState("idle");
    setStatusText("Perangkat dilupakan — hubungkan perangkat baru");
  }, []);

  // Auto-reconnect saat aplikasi dibuka & saat kembali ke depan
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    void (async () => {
      const ok = await reconnect(false);
      if (!ok && !cancelled) {
        try {
          const saved = JSON.parse(window.localStorage.getItem(DEVICE_KEY) ?? "null") as {
            name?: string;
          } | null;
          if (saved?.name) setDeviceName(saved.name);
        } catch {
          /* ignore */
        }
      }
    })();

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (deviceRef.current?.gatt?.connected) return;
      retryRef.current = 0;
      void reconnect(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [reconnect]);


  const startMeasure = useCallback(async () => {
    const characteristic = charRef.current;
    if (!characteristic) return;
    try {
      await characteristic.writeValue(new TextEncoder().encode("START"));
      setMeasuring(true);
      setLive(null);
      setCountdown(MEASURE_SECONDS);
      setStatusText("Membaca sinyal darah...");
      stopTimer();
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            stopTimer();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      console.error(error);
      setMeasuring(false);
      setStatusText("Gagal memulai pengukuran");
    }
  }, [stopTimer]);

  return {
    state,
    statusText,
    measuring,
    countdown,
    beatTick,
    live,
    supported,
    deviceName,
    reconnecting,
    forgetDevice,
    connect,
    startMeasure,

  };
}
