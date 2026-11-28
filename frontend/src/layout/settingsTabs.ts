export type SettingsTab = { key: string; label: string; path: string }

const tab = (key: string, label: string): SettingsTab => ({ key, label, path: `/settings/${key}` })

/** Settings tab order. The first six are what the reference screens show unscrolled. */
export const SETTINGS_TABS: SettingsTab[] = [
  tab('contenthub', '콘텐츠허브'),
  tab('system', '시스템 설정'),
  tab('camera', '카메라'),
  tab('network', '네트워크'),
  tab('tempcal', '온도보정'),
  tab('safemode', '세이프모드'),
  tab('tray', '트레이'),
  tab('cleaning', '가마청소'),
  tab('idletemp', '유휴온도'),
  tab('vacuum', '진공 테스트'),
  tab('night', '나이트모드'),
  tab('device', '장치 정보'),
  tab('register', '제품 등록'),
  tab('update', '소프트웨어 업데이트'),
]

/** Where the top bar's 설정 tab lands. */
export const DEFAULT_SETTINGS_PATH = '/settings/system'
