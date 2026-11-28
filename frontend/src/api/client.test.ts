import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, api } from './client'

afterEach(() => vi.unstubAllGlobals())

const reply = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

test('api.get returns parsed json from /api path', async () => {
  reply(200, { ok: true })
  await expect(api.get<{ ok: boolean }>('/health')).resolves.toEqual({ ok: true })
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/health')
})

test('api throws ApiError with server detail', async () => {
  reply(409, { detail: '실행 중인 스케줄은 수정하거나 삭제할 수 없습니다' })
  const err = await api.del('/schedules/1').catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect(err).toMatchObject({ status: 409, detail: '실행 중인 스케줄은 수정하거나 삭제할 수 없습니다' })
})

test('api maps 422 to range message', async () => {
  reply(422, { detail: [{ loc: ['body', 'idle_temp_c'], msg: 'too big' }] })
  await expect(api.patch('/settings', { idle_temp_c: 9999 })).rejects.toMatchObject({
    status: 422,
    detail: '입력 범위를 확인하세요',
  })
})
