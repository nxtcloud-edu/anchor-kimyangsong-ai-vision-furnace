type Props = { scheduleName: string; tempC: number; remaining: string }

/** Top card on home: 스케줄 / 현재 온도 / 남은 시간 (ref 020/021). */
export function HomeHeader({ scheduleName, tempC, remaining }: Props) {
  return (
    <section className="home-header">
      <div className="home-header__cell home-header__sched">
        <span className="home-header__label">스케줄</span>
        <span className="home-header__value home-header__name">{scheduleName || '—'}</span>
      </div>
      <div className="home-header__cell home-header__temp">
        <span className="home-header__label">현재 온도</span>
        <span className="home-header__value home-header__deg">
          {Math.round(tempC)}
          <small>°C</small>
        </span>
      </div>
      <div className="home-header__cell home-header__remain">
        <span className="home-header__label">남은 시간</span>
        <span className="home-header__value">{remaining}</span>
      </div>
    </section>
  )
}
