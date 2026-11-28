import { api } from '../../api/client'
import { errorMessage } from '../../api/errors'
import { toast } from '../../components/toastStore'
import { NumberSettingPage } from './NumberSettingPage'
import { HalfMoonIcon, HeatBadgeIcon, IconBadge, PlusMinusIcon, TrayUpDownIcon } from './numberIcons'

export const IdleTempPage = () => (
  <NumberSettingPage
    icon={<IconBadge tone="amber"><HeatBadgeIcon /></IconBadge>}
    cardTitle="대기 온도 유지"
    cardDesc="연속 작업 시 예열 시간을 줄일 수 있도록 안정적인 유휴온도를 유지합니다."
    label="유휴 온도"
    settingKey="idle_temp_c"
    min={300}
    max={600}
    step={10}
    unit="°C"
    defaultValue={300}
    applyLabel="유휴온도 설정"
  />
)

async function startNight() {
  try {
    await api.post('/furnace/night/start')
    toast('나이트모드를 시작했습니다', 'success')
  } catch (e) {
    toast(errorMessage(e), 'error')
  }
}

export const NightPage = () => (
  <NumberSettingPage
    icon={<IconBadge tone="teal"><HalfMoonIcon /></IconBadge>}
    cardTitle="야간 온도 유지"
    cardDesc="장시간 대기 중 챔버의 습기를 줄이고 다음 작업을 준비합니다."
    label="유지 온도"
    settingKey="night_hold_c"
    min={100}
    max={300}
    step={10}
    unit="°C"
    applyLabel="설정값 적용"
    extraAction={{ label: '나이트모드 시작', onClick: startNight }}
  />
)

export const TrayPage = () => (
  <NumberSettingPage
    icon={<IconBadge tone="amber"><TrayUpDownIcon /></IconBadge>}
    cardTitle="트레이 올림 제한 온도"
    cardDesc="이 온도 이상에서는 트레이를 손으로 올릴 수 없습니다. 소성이 끝난 뒤에도 이 온도까지 식어야 트레이가 열립니다."
    label="제한 온도"
    settingKey="tray_limit_c"
    min={250}
    max={500}
    step={10}
    unit="°C"
    note=" · 기본값 400°C"
    defaultValue={400}
    applyLabel="제한 온도 설정"
  />
)

export const TempCalPage = () => (
  <NumberSettingPage
    icon={<IconBadge tone="amber"><PlusMinusIcon /></IconBadge>}
    cardTitle="온도 오프셋"
    cardDesc="검교정 장비로 확인한 실제 온도 차이만큼 보정값을 입력하세요."
    label="온도 보정값"
    settingKey="temp_offset_c"
    min={-100}
    max={100}
    step={1}
    unit="°C"
    note=" · 변경 전 기준 장비를 확인하세요."
    defaultValue={0}
    resetLabel="보정값 초기화"
    applyLabel="온도보정 적용"
  />
)
