import z from '@deepseek-ai/schemastery'

export const name = 'pa-example'
export const Config = z.object({ note: z.string().default('').volatile() })

export function apply(ctx) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
