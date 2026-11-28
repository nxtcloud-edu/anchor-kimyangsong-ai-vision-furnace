import type { ModelInfo } from '../../../api/types'
import { formatModel } from './visionFormat'

/** Small "모델 mock-detector 1 · 495 ms" footer under a mode panel (no ms before the first run). */
export function ModelLine({ model, ms }: { model?: ModelInfo; ms?: number }) {
  return (
    <p className="model-line">
      {model ? (
        <>
          <span>모델</span> <span>{ms === undefined ? `${model.name} ${model.version}` : formatModel(model, ms)}</span>
        </>
      ) : (
        ' '
      )}
    </p>
  )
}
