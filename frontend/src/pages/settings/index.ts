import type { ComponentType } from 'react'
import { CameraPage } from './camera/CameraPage'
import { ContentHubPage } from './contenthub/ContentHubPage'
import { SafeModePage } from './safemode/SafeModePage'
import { CleaningPage } from './cleaning/CleaningPage'
import { DevicePage } from './device/DevicePage'
import { NetworkPage } from './network/NetworkPage'
import { RegisterPage } from './register/RegisterPage'
import { SystemPage } from './system/SystemPage'
import { UpdatePage } from './update/UpdatePage'
import { VacuumPage } from './vacuum/VacuumPage'
import { IdleTempPage, NightPage, TempCalPage, TrayPage } from './simplePages'

export type SettingsPage = {
  title: string
  subtitle: string
  /** Body rendered inside SettingsLayout; null until the screen is implemented. */
  component: ComponentType | null
  /** Taller header variant (refs 015/016: tab row at y 178–252 instead of 169–240). */
  tall?: boolean
}

/** Registry mapping /settings/:tab to page copy (from the reference screens) and its body component. */
export const SETTINGS_PAGES: Record<string, SettingsPage> = {
  contenthub: { title: '콘텐츠허브', subtitle: '제품 콘텐츠(스케줄)를 검색하고 장비로 다운로드합니다.', component: ContentHubPage, tall: true },
  system: { title: '시스템 환경설정', subtitle: '장비의 기본 환경과 스케줄 데이터를 관리합니다.', component: SystemPage, tall: true },
  camera: { title: '카메라', subtitle: '챔버 내부 영상과 카메라 연결 상태를 확인합니다.', component: CameraPage },
  network: { title: '네트워크 설정', subtitle: 'Wi-Fi를 관리하고 주변 무선 네트워크에 연결합니다.', component: NetworkPage },
  tempcal: { title: '온도보정', subtitle: '기준 온도와 측정 온도의 차이를 보정합니다.', component: TempCalPage },
  safemode: { title: '세이프모드', subtitle: '작업이 없을 때 머플을 내려 안전하게 대기합니다.', component: SafeModePage },
  tray: { title: '트레이', subtitle: '트레이를 손으로 올릴 수 있는 온도 기준을 정합니다.', component: TrayPage },
  cleaning: { title: '가마청소', subtitle: '고온 청소 사이클로 챔버 내부의 잔류물을 제거합니다.', component: CleaningPage },
  idletemp: { title: '유휴온도', subtitle: '작업 대기 중 유지할 챔버 온도를 설정합니다.', component: IdleTempPage },
  vacuum: { title: '진공 테스트', subtitle: '펌프와 챔버의 진공 유지 상태를 점검합니다.', component: VacuumPage },
  night: { title: '나이트모드', subtitle: '작업 종료 후 안전하게 유지할 온도를 설정합니다.', component: NightPage },
  device: { title: '장치 정보', subtitle: '퍼니스의 하드웨어 및 네트워크 정보를 확인합니다.', component: DevicePage },
  register: { title: '제품 등록', subtitle: '이지덴툴 계정에 이 퍼니스를 연결해 원격으로 확인·제어합니다.', component: RegisterPage },
  update: { title: '소프트웨어 업데이트', subtitle: '현재 버전을 확인하고 안전하게 시스템을 업데이트합니다.', component: UpdatePage },
}
