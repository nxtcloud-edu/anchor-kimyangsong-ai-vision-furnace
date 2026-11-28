import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { errorMessage } from '../../../api/errors'
import { systemApi } from '../../../api/system'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { toast } from '../../../components/toastStore'
import './RegisterPage.css'

const QR_VALUE = 'easydental://register?sn=AVX-2026-0001&model=AIVEX&fw=2.36&hw=1.2&os=bookworm'

/** 제품 등록 (ref 008): QR link plus a simulated EasyDental account form. */
export function RegisterPage() {
  const [form, setForm] = useState({ email: '', password: '', alias: '', location: '' })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = async () => {
    if (!form.email.trim() || !form.password || !form.alias.trim()) {
      toast('아이디, 비밀번호, 기기 별칭을 입력하세요', 'warn')
      return
    }
    setBusy(true)
    try {
      await systemApi.register({ ...form, email: form.email.trim(), alias: form.alias.trim(), location: form.location.trim() })
      setForm((f) => ({ ...f, password: '' }))
      toast('제품을 등록했습니다', 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card variant="panel" className="reg">
      <Card className="reg__qr">
        <div className="reg__code">
          <QRCodeSVG value={QR_VALUE} size={178} marginSize={0} level="Q" />
        </div>
        <h2 className="reg__title">이지덴틀 연결</h2>
        <p className="reg__desc">이지덴틀 앱에서 위 QR 코드를 찍으면 아이디 입력 없이 등록됩니다. 또는 아래에 이지덴틀 계정으로 로그인해 등록할 수 있습니다.</p>
      </Card>
      <Card className="reg__form">
        <label>
          <span>이지덴틀 아이디 (이메일)</span>
          <input type="email" placeholder="user@example.com" value={form.email} onChange={set('email')} />
        </label>
        <label>
          <span>비밀번호</span>
          <input type="password" aria-label="비밀번호" value={form.password} onChange={set('password')} />
        </label>
        <label>
          <span>기기 별칭</span>
          <input placeholder="예 : AIVEX #01" value={form.alias} onChange={set('alias')} />
        </label>
        <label>
          <span>설치 위치 (선택)</span>
          <input placeholder="예 : 제1기공실" value={form.location} onChange={set('location')} />
        </label>
        <p className="reg__note">비밀번호는 등록 확인에만 쓰이고 장비에 저장되지 않습니다.</p>
        <Button variant="primary" size="lg" className="reg__btn" disabled={busy} onClick={() => void submit()}>
          제품 등록
        </Button>
      </Card>
    </Card>
  )
}
