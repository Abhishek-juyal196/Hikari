export const HIKARI_ASSET_BASE = import.meta.env.BASE_URL || './'
export const HIKARI_ICON = `${HIKARI_ASSET_BASE}icon.png`
export function getAssetUrl(filename: string): string {
  return `${HIKARI_ASSET_BASE}${filename}`
}
