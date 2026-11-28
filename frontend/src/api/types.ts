import type { components } from './schema'

type S = components['schemas']

export type FurnaceState = S['FurnaceState']
export type VisionEvent = S['VisionEvent']
export type Mode = VisionEvent['mode']
export type Schedule = S['Schedule']
export type WsMessage = S['HelloMsg'] | S['FurnaceMsg'] | S['VisionMsg'] | S['AlarmMsg'] | S['ScenarioMsg']
export type Stage = S['Stage']
export type StartResponse = S['StartResponse']

// Vision (camera screen)
export type ModelInfo = S['ModelInfo']
export type DetectedObject = S['DetectedObject']
export type DetectionResult = S['DetectionResult']
export type QualityResult = S['QualityResult']
export type StackHeightResult = S['StackHeightResult']
export type DetectionSummary = S['DetectionSummary']
export type QualityVerdict = S['QualityVerdict']
export type StackJudgement = S['StackJudgement']
export type StackStatus = StackJudgement['status']
export type SeatOffset = S['SeatOffset']
export type StackCalib = S['StackCalib']
export type BBox = DetectedObject['bbox']
export type Crucible = S['Crucible']
export type ModelsInfo = S['ModelsInfo']

// Content hub
export type ContentPreset = S['ContentPreset']
export type ContentHubList = S['ContentHubList']
