import type { CustomerRow, NetworkStateRow, PackageRow } from '../db/schema.js';

export type AlertSeverity = 'critical' | 'warning';

export interface CustomerWithState {
  customer: CustomerRow;
  package: PackageRow;
  networkState: NetworkStateRow;
}

export interface DiagnosticAlert {
  customerId: string;
  fullName: string;
  pppoeUsername: string;
  ontSn: string;
  packageName: string;
  speedMbps: number;
  billingStatus: string;
  pppoeStatus: string;
  opticalStatus: string;
  rxPowerDbm: number | null;
  ontRamUsagePct: number;
  currentTrafficMbps: number;
  trafficUtilizationPct: number;
  uptimeSeconds: number;
  scenarioTag: string;
  severity: AlertSeverity;
  issueTitle: string;
  diagnosisHint: string;
  recommendedAction: string;
  updatedAt: Date;
}

export function evaluateCustomerAlert(row: CustomerWithState): DiagnosticAlert | null {
  const { customer, package: pkg, networkState } = row;
  const rxPower = networkState.rxPowerDbm !== null ? Number(networkState.rxPowerDbm) : null;
  const traffic = Number(networkState.currentTrafficMbps);
  const utilizationPct = pkg.speedMbps > 0 ? Math.round((traffic / pkg.speedMbps) * 100) : 0;

  let severity: AlertSeverity | null = null;
  let issueTitle = '';
  let diagnosisHint = '';
  let recommendedAction = '';

  if (networkState.opticalStatus === 'los') {
    severity = 'critical';
    issueTitle = 'LOS — Putus Kabel Optik';
    diagnosisHint =
      'Status optik LOS (-40 dBm). Terindikasi fiber cut atau konektor terputus; wajib buat tiket teknisi prioritas critical.';
    recommendedAction = 'create_ticket';
  } else if (rxPower !== null && rxPower <= -27) {
    severity = 'critical';
    issueTitle = `Redaman Optik Tinggi (${rxPower.toFixed(2)} dBm)`;
    diagnosisHint =
      'Redaman melebihi ambang batas -27 dBm (masalah fisik kabel/splicing). Dilarang reboot ONT; buat tiket teknisi lapangan.';
    recommendedAction = 'create_ticket';
  } else if (networkState.opticalStatus === 'dying_gasp') {
    severity = 'warning';
    issueTitle = 'Dying Gasp — Listrik Pelanggan Padam';
    diagnosisHint =
      'ONT mengirim sinyal dying gasp (listrik padam di lokasi pelanggan). Konfirmasi listrik ke pelanggan sebelum mengirim teknisi.';
    recommendedAction = 'confirm_electricity';
  } else if (networkState.pppoeStatus === 'stuck' && customer.billingStatus === 'paid') {
    severity = 'warning';
    issueTitle = 'Sesi PPPoE Stuck';
    diagnosisHint =
      'Pembayaran aktif (paid) dan optik normal, namun sesi PPPoE menggantung. Usulkan kick_pppoe untuk reset sesi.';
    recommendedAction = 'kick_pppoe';
  } else if (networkState.ontRamUsagePct >= 90) {
    severity = 'warning';
    issueTitle = `ONT Hang (RAM ${networkState.ontRamUsagePct}%)`;
    diagnosisHint =
      'Penggunaan RAM ONT >= 90% dengan sinyal optik normal. Usulkan reboot_ont untuk memulihkan perangkat.';
    recommendedAction = 'reboot_ont';
  } else if (customer.billingStatus === 'isolated' || customer.billingStatus === 'unpaid') {
    severity = 'warning';
    issueTitle =
      customer.billingStatus === 'isolated' ? 'Layanan Terisolir (Billing)' : 'Tagihan Belum Dibayar';
    diagnosisHint =
      'Gangguan disebabkan status billing (unpaid/isolated). Usulkan open_isolation hanya jika pembayaran sudah terkonfirmasi.';
    recommendedAction = 'open_isolation';
  } else if (utilizationPct >= 95) {
    severity = 'warning';
    issueTitle = `Bandwidth Penuh (${utilizationPct}%)`;
    diagnosisHint = `Trafik mencapai ${traffic.toFixed(2)} Mbps dari kapasitas ${pkg.speedMbps} Mbps. Usulkan boost_bandwidth sementara atau upgrade paket.`;
    recommendedAction = 'boost_bandwidth';
  } else if (networkState.scenarioTag === 'offline') {
    severity = 'warning';
    issueTitle = 'PPPoE Offline (ONT Terjangkau)';
    diagnosisHint =
      'Sesi PPPoE tidak aktif di MikroTik sementara ONT masih terdeteksi normal di GenieACS. Periksa koneksi PPPoE atau lakukan reset sesi jika diperlukan.';
    recommendedAction = 'kick_pppoe';
  } else if (networkState.pppoeStatus !== 'online' || networkState.scenarioTag !== 'normal') {
    severity = 'warning';
    issueTitle = `Anomali Koneksi (${networkState.scenarioTag})`;
    diagnosisHint = 'Terdeteksi anomali pada status jaringan pelanggan. Perlu pemeriksaan lanjutan.';
    recommendedAction = 'investigate';
  }

  if (!severity) {
    return null;
  }

  return {
    customerId: customer.id,
    fullName: customer.fullName,
    pppoeUsername: customer.pppoeUsername,
    ontSn: customer.ontSn,
    packageName: pkg.name,
    speedMbps: pkg.speedMbps,
    billingStatus: customer.billingStatus,
    pppoeStatus: networkState.pppoeStatus,
    opticalStatus: networkState.opticalStatus,
    rxPowerDbm: rxPower,
    ontRamUsagePct: networkState.ontRamUsagePct,
    currentTrafficMbps: traffic,
    trafficUtilizationPct: utilizationPct,
    uptimeSeconds: networkState.uptimeSeconds,
    scenarioTag: networkState.scenarioTag,
    severity,
    issueTitle,
    diagnosisHint,
    recommendedAction,
    updatedAt: networkState.updatedAt,
  };
}
