import { expect, test } from 'vitest'
import { stageScale } from './stageScale'

test('stageScale fits 1920x1080', () =>
  expect(stageScale(1920, 1080)).toEqual({ scale: 1.35, offsetX: 96, offsetY: 0 }))

test('stageScale fits narrow window', () =>
  expect(stageScale(1280, 1000)).toEqual({ scale: 1, offsetX: 0, offsetY: 100 }))
