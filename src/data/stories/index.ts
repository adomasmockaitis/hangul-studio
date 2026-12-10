import { LEVEL1_STORIES } from './level1'
import { LEVEL2_STORIES } from './level2'
import { LEVEL3_STORIES } from './level3'
import type { Story } from './types'

export * from './types'
export { validateStory } from './validate'
export { LEVEL1_STORIES } from './level1'
export { LEVEL2_STORIES } from './level2'
export { LEVEL3_STORIES } from './level3'

export const ALL_STORIES: Story[] = [
  ...LEVEL1_STORIES,
  ...LEVEL2_STORIES,
  ...LEVEL3_STORIES,
]
