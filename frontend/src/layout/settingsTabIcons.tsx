import type { ReactNode } from 'react'
import {
  CameraIcon,
  DeviceIcon,
  GaugeIcon,
  GearIcon,
  GridIcon,
  HeatIcon,
  MoonIcon,
  NetworkIcon,
  QrIcon,
  SafeIcon,
  SparkleIcon,
  TrayIcon,
  UpdateIcon,
} from '../components/icons'

export const SETTINGS_TAB_ICONS: Record<string, ReactNode> = {
  contenthub: <GridIcon />,
  system: <GearIcon size={31} />,
  camera: <CameraIcon />,
  network: <NetworkIcon />,
  tempcal: <HeatIcon size={36} />,
  safemode: <SafeIcon />,
  tray: <TrayIcon />,
  cleaning: <SparkleIcon />,
  idletemp: <HeatIcon size={36} />,
  vacuum: <GaugeIcon />,
  night: <MoonIcon />,
  device: <DeviceIcon />,
  register: <QrIcon />,
  update: <UpdateIcon />,
}
