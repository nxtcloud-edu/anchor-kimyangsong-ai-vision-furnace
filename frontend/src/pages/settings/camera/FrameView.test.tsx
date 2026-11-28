import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { FrameView } from './FrameView'

const view = (id: string, label: string) => (
  <FrameView frameId={id} width={1280} height={720}>
    <text>{label}</text>
  </FrameView>
)
const shownImg = () => screen.getByTestId('frame-img') as HTMLImageElement
const preloader = () => screen.queryByTestId('frame-preload')

test('keeps the previous frame + overlay until the new image has loaded', () => {
  const { rerender } = render(view('f1', 'overlay-1'))
  fireEvent.load(preloader()!)
  expect(shownImg().src).toContain('/api/vision/frames/f1.jpg')
  expect(screen.getByText('overlay-1')).toBeInTheDocument()
  expect(preloader()).toBeNull()

  rerender(view('f2', 'overlay-2'))
  expect(shownImg().src).toContain('/api/vision/frames/f1.jpg') // old pair still shown
  expect(screen.getByText('overlay-1')).toBeInTheDocument()
  expect(screen.queryByText('overlay-2')).toBeNull()

  fireEvent.load(preloader()!)
  expect(shownImg().src).toContain('/api/vision/frames/f2.jpg') // swapped together
  expect(screen.getByText('overlay-2')).toBeInTheDocument()
})

test('overlay changes on the same frame apply at once', () => {
  const { rerender } = render(view('f1', 'a'))
  fireEvent.load(preloader()!)
  rerender(view('f1', 'b'))
  expect(screen.getByText('b')).toBeInTheDocument()
})

test('a failed image load still swaps so the view never freezes', () => {
  const { rerender } = render(view('f1', 'a'))
  fireEvent.load(preloader()!)
  rerender(view('f2', 'b'))
  fireEvent.error(preloader()!)
  expect(screen.getByText('b')).toBeInTheDocument()
})
