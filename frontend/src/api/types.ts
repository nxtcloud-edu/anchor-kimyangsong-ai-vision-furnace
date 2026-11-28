import type { components } from './schema'

type S = components['schemas']

export type FurnaceState = S['FurnaceState']
export type VisionEvent = S['VisionEvent']
export type Mode = VisionEvent['mode']
export type Schedule = S['Schedule']
export type WsMessage = S['HelloMsg'] | S['FurnaceMsg'] | S['VisionMsg'] | S['AlarmMsg']
export type Stage = S['Stage']
export type StartResponse = S['StartResponse']
