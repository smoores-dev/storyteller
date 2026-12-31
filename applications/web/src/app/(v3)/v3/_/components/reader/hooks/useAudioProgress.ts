import { useAppSelector } from "@/store/appState"
import {
  selectCurrentAudioChapter,
  selectCurrentTime,
  selectDuration,
} from "@/store/slices/audioPlayerSlice"

export const useAudioProgress = () => {
  const currentTime = useAppSelector(selectCurrentTime)
  const trackDuration = useAppSelector(selectDuration)
  const chapter = useAppSelector(selectCurrentAudioChapter)

  const start = chapter?.start ?? 0
  const duration = (chapter?.end ?? trackDuration) - start
  const elapsed = Math.max(currentTime - start, 0)

  return {
    start,
    duration,
    elapsed,
    fraction: duration > 0 ? Math.min(elapsed / duration, 1) : 0,
  }
}
