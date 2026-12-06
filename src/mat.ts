import { useEffect, useRef, useState } from 'react';

const serviceId = '0000fee0-0000-1000-8000-00805f9b34fb';
const sensorId = '0000fee2-0000-1000-8000-00805f9b34fb';

type WtsSensor = EventTarget & {
  value?: DataView;
  startNotifications(): Promise<WtsSensor>;
};

type WtsGatt = {
  connected: boolean;
  connect(): Promise<WtsGatt>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<{
    getCharacteristic(uuid: string): Promise<WtsSensor>;
  }>;
};

type WtsDevice = EventTarget & { gatt?: WtsGatt };
type BluetoothNavigator = Navigator & {
  bluetooth?: {
    requestDevice(options: {
      filters: { name: string }[];
      optionalServices: string[];
    }): Promise<WtsDevice>;
  };
};

export type MatSettings = {
  reverseRows: boolean;
  threshold: number;
  holdMs: number;
};

export type Reading = {
  row: number;
  col: number;
  sensors: [number, number, number, number];
  pressure: number;
};

export type MatStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';
export type MatSample = Reading & { state: 'below' | 'holding' | 'held' };

export function decodeMatPacket(value: DataView): Reading[] {
  const readings: Reading[] = [];
  for (let i = 0; i + 1 < value.byteLength; i += 2) {
    const location = value.getUint8(i);
    const pressureByte = value.getUint8(i + 1);
    const row = location >> 4;
    const col = location & 15;
    if (row > 2 || col > 2) continue;
    const sensors: Reading['sensors'] = [
      pressureByte & 3, (pressureByte >> 2) & 3, (pressureByte >> 4) & 3, (pressureByte >> 6) & 3,
    ];
    readings.push({ row, col, sensors, pressure: sensors.reduce((total, level) => total + level, 0) });
  }
  return readings;
}

export function mapCell(reading: Pick<Reading, 'row' | 'col'>, reverseRows: boolean) {
  return (reverseRows ? 2 - reading.row : reading.row) * 3 + reading.col;
}

type MatLink = {
  device: WtsDevice;
  gatt?: WtsGatt;
  sensor?: WtsSensor;
  onValue: () => void;
  onDisconnect: () => void;
};

type HeldPress = { timer?: number; downAt: number; reading: Reading };

export function useMat(
  settings: MatSettings,
  onStep: (cell: number, downAt: number) => void,
  onLost: () => void,
) {
  const [status, setStatus] = useState<MatStatus>('idle');
  const [message, setMessage] = useState('');
  const [sample, setSample] = useState<MatSample | null>(null);
  const link = useRef<MatLink | null>(null);
  const connecting = useRef(false);
  const generation = useRef(0);
  const held = useRef(new Map<number, HeldPress>());
  const config = useRef(settings);
  const callbacks = useRef({ onStep, onLost });
  config.current = settings;
  callbacks.current = { onStep, onLost };

  function clearPresses() {
    for (const press of held.current.values()) window.clearTimeout(press.timer);
    held.current.clear();
  }

  function dispose() {
    const session = link.current;
    link.current = null;
    clearPresses();
    if (!session) return;
    session.sensor?.removeEventListener('characteristicvaluechanged', session.onValue);
    session.device.removeEventListener('gattserverdisconnected', session.onDisconnect);
    if (session.gatt?.connected) session.gatt.disconnect();
  }

  useEffect(() => () => {
    generation.current += 1;
    connecting.current = false;
    dispose();
  }, []);

  function readPacket(value: DataView) {
    const { reverseRows, threshold, holdMs } = config.current;
    const readings = decodeMatPacket(value);
    for (const reading of readings) {
      const key = mapCell(reading, false);
      const current = held.current.get(key);
      if (reading.pressure < threshold) {
        if (current) {
          window.clearTimeout(current.timer);
          held.current.delete(key);
          setSample({ ...reading, state: 'below' });
        }
        continue;
      }
      if (current) {
        current.reading = reading;
        setSample({ ...reading, state: current.timer === undefined ? 'held' : 'holding' });
        continue;
      }
      const press: HeldPress = { downAt: performance.now(), reading };
      press.timer = window.setTimeout(() => {
        if (held.current.get(key) !== press) return;
        press.timer = undefined;
        setSample({ ...press.reading, state: 'held' });
        callbacks.current.onStep(mapCell(press.reading, reverseRows), press.downAt);
      }, holdMs);
      held.current.set(key, press);
      setSample({ ...reading, state: 'holding' });
    }
    if (held.current.size === 0 && readings.length) {
      const strongest = readings.reduce((best, next) => next.pressure > best.pressure ? next : best);
      if (strongest.pressure > 0) setSample({ ...strongest, state: 'below' });
    }
  }

  async function connect() {
    if (connecting.current || link.current) return;
    const bluetooth = (navigator as BluetoothNavigator).bluetooth;
    if (!bluetooth) {
      setStatus('error');
      setMessage('請用電腦版 Chrome 或 Edge，在 localhost 或 HTTPS 網頁連接。');
      return;
    }
    connecting.current = true;
    const attempt = ++generation.current;
    setStatus('connecting');
    setMessage('');
    setSample(null);
    try {
      const device = await bluetooth.requestDevice({
        filters: [{ name: 'WTS2' }],
        optionalServices: [serviceId],
      });
      if (attempt !== generation.current) return;
      const session: MatLink = {
        device,
        gatt: device.gatt,
        onValue: () => {
          if (link.current !== session) return;
          const value = session.sensor?.value;
          if (value) readPacket(value);
        },
        onDisconnect: () => {
          if (link.current !== session) return;
          dispose();
          setSample(null);
          if (connecting.current) return;
          setStatus('disconnected');
          callbacks.current.onLost();
        },
      };
      link.current = session;
      device.addEventListener('gattserverdisconnected', session.onDisconnect);
      const server = await session.gatt?.connect();
      if (!server) throw new Error('WTS2 GATT unavailable');
      if (link.current !== session) {
        if (server.connected) server.disconnect();
        throw new Error('WTS2 disconnected during connection');
      }
      const service = await server.getPrimaryService(serviceId);
      session.sensor = await service.getCharacteristic(sensorId);
      if (link.current !== session) throw new Error('WTS2 disconnected during connection');
      session.sensor.addEventListener('characteristicvaluechanged', session.onValue);
      await session.sensor.startNotifications();
      if (link.current !== session || !server.connected) throw new Error('WTS2 notifications unavailable');
      setStatus('connected');
    } catch (error) {
      if (attempt !== generation.current) return;
      dispose();
      const canceled = error instanceof Error && error.name === 'NotFoundError';
      setStatus(canceled ? 'disconnected' : 'error');
      setMessage(canceled ? '未選取 WTS2。' : '連線失敗，請確認 WTS2 已開機後再試一次。');
    } finally {
      if (attempt === generation.current) connecting.current = false;
    }
  }

  function disconnect() {
    dispose();
    setSample(null);
    setStatus('disconnected');
    setMessage('');
    callbacks.current.onLost();
  }

  return { status, message, sample, connect, disconnect, clearPresses };
}
